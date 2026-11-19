-- 033 — Offres d'emploi : filtre par ville (demande de Frank, 19/11/2026 : « faire des filtres de recherche par ville »).
-- tv_offres_pays reçoit p_ville (forme simplifiée : minuscules sans accents) et renvoie la liste des villes du pays
-- avec leur nombre d'offres. Les villes sont tirées du lieu des offres : aucune liste écrite à la main à tenir à jour.

-- Minuscules, sans accents, ponctuation remplacée par des espaces : « Yaoundé -Tsinga » → « yaounde tsinga ».
create or replace function public.tv_norm(t text)
returns text language sql immutable parallel safe set search_path = '' as $f$
  select btrim(regexp_replace(lower(translate(coalesce(t, ''),
    'àáâäãåèéêëìíîïòóôöõùúûüçñÀÁÂÄÃÅÈÉÊËÌÍÎÏÒÓÔÖÕÙÚÛÜÇÑ',
    'aaaaaaeeeeiiiiooooouuuucnaaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9]+', ' ', 'g'));
$f$;
grant execute on function public.tv_norm(text) to anon, authenticated;

drop function if exists public.tv_offres_pays(text, text, integer);
create or replace function public.tv_offres_pays(p_pays text default null, p_mot text default '', p_limite integer default 60, p_ville text default '')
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
  ville text := left(public.tv_norm(coalesce(p_ville, '')), 60);
  villes jsonb;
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
           and source in ('fne-cameroun','emploi-cm','emploi-ci','africarrieres','cameroon-desks','goafrica','freelancer','codeur','telegram-fne-bafia','entreprise-directe')
         group by destination) d;

  select count(*), coalesce(jsonb_agg(x.ligne order by x.rang) filter (where x.rang <= lim), '[]'::jsonb) into total, liste
  from (
    select jsonb_build_object('id', o.id, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url, 'image', o.image,
             'source', o.source, 'publieeLe', o.publiee_le, 'dateLimite', o.date_limite, 'pays', o.destination,
             'pourMoi', (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') > 0 or (pr.domaine <> '' and o.domaine = pr.domaine),
             'nouvelle', o.cree_le > now() - interval '3 days') as ligne,
           row_number() over (
             order by (o.source = 'entreprise-directe') desc,
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') desc,
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.mots like '%' || m || '%') desc,
                      (coalesce(pr.domaine, '') <> '' and o.domaine = pr.domaine) desc,
                      (o.date_limite is not null) desc, o.publiee_le desc nulls last, o.cree_le desc) as rang
    from public.tv_offres o
    where o.destination = pays and o.active and o.genre = 'emploi'
      and (o.date_limite is null or o.date_limite >= current_date)
      and (ville = '' or public.tv_norm(o.lieu) like '%' || ville || '%')
      and (mot = '' or o.mots like '%' || mot || '%' or o.titre_n like '%' || mot || '%')
  ) x;

  -- Les villes du pays : premier morceau du lieu (« Douala », « Yaoundé - Tsinga » → Yaoundé) vu au moins 2 fois ;
  -- chaque ville compte toutes les offres dont le lieu la cite (« Douala & Yaoundé » compte dans les deux).
  if pays <> 'REMOTE' then
    with base as (
      select o.lieu, public.tv_norm(o.lieu) ln from public.tv_offres o
      where o.destination = pays and o.active and o.genre = 'emploi' and (o.date_limite is null or o.date_limite >= current_date) and coalesce(o.lieu, '') <> ''
    ), seg as (
      select btrim(regexp_replace(split_part(regexp_replace(lieu, ',|\(|\.|&|/|\||;|\s-|-\s', '§', 'g'), '§', 1), '\s+', ' ', 'g')) s from base
    ), cand as (
      select public.tv_norm(s) k, mode() within group (order by s) lab from seg
      where length(s) between 3 and 40 group by 1 having count(*) >= 2
    )
    select coalesce(jsonb_agg(jsonb_build_object('cle', v.k, 'nom', v.lab, 'n', v.n) order by v.n desc, v.lab), '[]'::jsonb) into villes from (
      select c.k, case when c.lab = upper(c.lab) then initcap(lower(c.lab)) else c.lab end lab, (select count(*) from base where ln like '%' || c.k || '%') n
      from cand c
      where c.k <> '' and c.k not in ('cameroun', 'cameroon', 'international', 'cdi', 'cdd', 'stage', 'a distance', 'remote', 'anywhere', 'worldwide', 'teletravail', 'national',
                        'toutes les villes', 'cote d ivoire', 'senegal', 'gabon', 'togo', 'benin', 'congo', 'rdc', 'rd congo', 'mali', 'guinee', 'niger', 'tchad', 'madagascar',
                        'maroc', 'rwanda', 'burkina faso', 'centrafrique')
        -- un quartier (« Akwa, Douala ») n'est pas une ville : on l'écarte quand toutes ses offres citent aussi une ville plus grande
        and exists (select 1 from base b where b.ln like '%' || c.k || '%' and not exists (
              select 1 from cand c2 where c2.k <> c.k and b.ln like '%' || c2.k || '%'
                and (select count(*) from base where ln like '%' || c2.k || '%') > (select count(*) from base where ln like '%' || c.k || '%')))
      order by 3 desc limit 20
    ) v;
  end if;

  return jsonb_build_object('villes', coalesce(villes, '[]'::jsonb), 'ville', ville, 'pays', pays, 'complet', complet, 'total', coalesce(total, 0), 'offres', liste, 'paysDispo', dispo,
    'metier', coalesce(e.metier, ''));
end;
$$;
revoke all on function public.tv_offres_pays(text, text, integer, text) from public, anon;
grant execute on function public.tv_offres_pays(text, text, integer, text) to authenticated;
