-- Une page par offre (/emploi/offre/<id>, demande de Frank du 19/11/2026) : l'affiche ou le visuel de l'annonce,
-- tout le texte, l'employeur, le lieu, le pays, la date limite, comment postuler et la source.

alter table public.tv_offres add column if not exists image text check (image is null or (image ~ '^https://[^[:space:]]+$' and char_length(image) <= 600));

-- Le détail d'une offre, pour une personne connectée.
create or replace function public.tv_offre_detail(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select auth.uid()) is null then null else (
    select jsonb_build_object('id', o.id, 'genre', o.genre, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume,
             'url', o.url, 'image', o.image, 'langue', o.langue, 'source', o.source, 'pays', o.destination, 'publieeLe', o.publiee_le,
             'dateLimite', o.date_limite, 'active', o.active and (o.date_limite is null or o.date_limite >= current_date), 'visa', o.visa)
    from public.tv_offres o where o.id = p_id) end;
$$;
revoke all on function public.tv_offre_detail(uuid) from public, anon;
grant execute on function public.tv_offre_detail(uuid) to authenticated;

-- Le relais range aussi le visuel quand la source en donne un.
create or replace function public.tv_offres_ranger(p jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if coalesce((select auth.role()), '') <> 'service_role' and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'Interdit.' using errcode = '42501';
  end if;
  insert into public.tv_offres as t (source, ref, destination, genre, titre, employeur, lieu, resume, url, image, langue, domaine, titre_n, mots, cles, visa, publiee_le, date_limite, vue_le, active)
  select x.source, x.ref, x.destination, coalesce(x.genre, 'emploi'), x.titre, coalesce(x.employeur, ''), coalesce(x.lieu, ''), coalesce(x.resume, ''),
         x.url, case when x.image ~ '^https://[^[:space:]]+$' and char_length(x.image) <= 600 then x.image end,
         coalesce(x.langue, ''), coalesce(x.domaine, ''), coalesce(x.titre_n, ''), coalesce(x.mots, ''), coalesce(x.cles, '{}'),
         coalesce(x.visa, false), x.publiee_le, x.date_limite, now(), true
  from jsonb_to_recordset(p) as x(source text, ref text, destination text, genre text, titre text, employeur text, lieu text, resume text, url text, image text,
                                  langue text, domaine text, titre_n text, mots text, cles text[], visa boolean, publiee_le date, date_limite date)
  where x.destination ~ '^([A-Z]{2}|REMOTE)$'
  on conflict (source, ref) do update
     set titre = excluded.titre, employeur = excluded.employeur, lieu = excluded.lieu, resume = excluded.resume, url = excluded.url,
         image = coalesce(excluded.image, t.image),
         langue = excluded.langue, domaine = excluded.domaine, titre_n = excluded.titre_n, mots = excluded.mots,
         cles = (select coalesce(array_agg(c), '{}') from (select distinct c from unnest(t.cles || excluded.cles) c limit 40) d),
         visa = t.visa or excluded.visa, publiee_le = coalesce(excluded.publiee_le, t.publiee_le), date_limite = coalesce(excluded.date_limite, t.date_limite),
         vue_le = now(), active = true;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.tv_offres_ranger(jsonb) from public, anon, authenticated;
grant execute on function public.tv_offres_ranger(jsonb) to service_role;

-- Les affiches relevées le 19/11 dans le groupe de l'agence FNE de Bafia, servies par le site.
update public.tv_offres set image = 'https://travel.smartbookcm.com/offres/affiches/' || ref || case when ref = 'tg-110' then '.png' else '.jpg' end
 where source = 'telegram-fne-bafia' and image is null;

-- La liste montre aussi le visuel de chaque offre.
create or replace function public.tv_offres_pays(p_pays text default null, p_mot text default '', p_limite integer default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  e public.tv_emploi;
  pays text;
  complet boolean;
  visibles integer;
  lim integer := least(greatest(coalesce(p_limite, 60), 1), 150);
  mot text := left(lower(coalesce(p_mot, '')), 60);
  total integer;
  liste jsonb;
  dispo jsonb;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  select * into e from public.tv_emploi where user_id = u;
  pays := upper(coalesce(nullif(p_pays, ''), pr.pays_depart, 'CM'));
  if pays !~ '^([A-Z]{2}|REMOTE)$' then pays := 'CM'; end if;
  complet := public.tv_complet_de(u);
  if not complet then
    select (valeur #>> '{}')::integer into visibles from public.tv_reglages where cle = 'emploi_offres_expire';
    lim := least(lim, coalesce(visibles, 3));
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('code', d.destination, 'n', d.n) order by d.n desc), '[]'::jsonb) into dispo
  from (select destination, count(*) n from public.tv_offres
         where active and genre = 'emploi' and (date_limite is null or date_limite >= current_date)
           and source in ('fne-cameroun','emploi-cm','emploi-ci','africarrieres','cameroon-desks','goafrica','freelancer','codeur','telegram-fne-bafia')
         group by destination) d;

  select count(*), coalesce(jsonb_agg(x.ligne order by x.rang) filter (where x.rang <= lim), '[]'::jsonb) into total, liste
  from (
    select jsonb_build_object('id', o.id, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url, 'image', o.image,
             'source', o.source, 'publieeLe', o.publiee_le, 'dateLimite', o.date_limite, 'pays', o.destination,
             'pourMoi', (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') > 0 or (pr.domaine <> '' and o.domaine = pr.domaine),
             'nouvelle', o.cree_le > now() - interval '3 days') as ligne,
           row_number() over (
             order by (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') desc,
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.mots like '%' || m || '%') desc,
                      (coalesce(pr.domaine, '') <> '' and o.domaine = pr.domaine) desc,
                      (o.date_limite is not null) desc, o.publiee_le desc nulls last, o.cree_le desc) as rang
    from public.tv_offres o
    where o.destination = pays and o.active and o.genre = 'emploi'
      and (o.date_limite is null or o.date_limite >= current_date)
      and (mot = '' or o.mots like '%' || mot || '%' or o.titre_n like '%' || mot || '%')
  ) x;

  return jsonb_build_object('pays', pays, 'complet', complet, 'total', coalesce(total, 0), 'offres', liste, 'paysDispo', dispo,
    'metier', coalesce(e.metier, ''));
end;
$$;
revoke all on function public.tv_offres_pays(text, text, integer) from public, anon;
grant execute on function public.tv_offres_pays(text, text, integer) to authenticated;
