-- Dans mon pays / En attendant (19/11/2026, demande de Frank) :
--   * les offres qui correspondent au métier de la personne (mots de sa recherche, ou son domaine) passent en premier ;
--   * aucune offre ne renvoie vers un groupe ou une chaîne : c'est Smart TRAVEL qui rassemble les offres.

update public.tv_offres
   set url = 'https://travel.smartbookcm.com/emploi?onglet=pays',
       resume = regexp_replace(resume, '\s*·\s*Affiche relayée par le groupe Telegram FNE BAFIA[^·]*$', '')
 where source = 'telegram-fne-bafia' and (url like 'https://t.me/%' or resume like '%groupe Telegram%');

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
    select jsonb_build_object('id', o.id, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url,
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
