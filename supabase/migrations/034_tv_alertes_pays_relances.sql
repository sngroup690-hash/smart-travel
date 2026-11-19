-- Smart TRAVEL, 19/11/2026 (Frank) :
--   1. Alerte des nouvelles offres du métier de la personne DANS SON PAYS (onglet « Dans mon pays »), avec le lien
--      direct vers la meilleure offre. Les alertes du pays visé (tv_emploi_avis) restent telles quelles.
--   2. Rappel de candidature : « vous avez postulé chez X il y a 7 jours, voici le message de relance prêt ».
-- Lu seulement par le relais (clé de service) ; jamais par le navigateur.

alter table public.tv_emploi add column if not exists dernier_avis_pays timestamptz;
alter table public.tv_candidatures add column if not exists rappel_le date;

create or replace function public.tv_emploi_avis_pays(p_heures integer default 24)
returns table (user_id uuid, metier text, pays text, nombre integer, exemple text, offre_id uuid, par_email boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with trouvees as (
    select e.user_id, e.metier, pr.pays_depart as pays, e.par_email, o.id, o.titre, o.cree_le,
           (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') as force
    from public.tv_emploi e
    join public.tv_profils pr on pr.user_id = e.user_id
    join public.tv_offres o on o.destination = pr.pays_depart and o.active and o.genre = 'emploi'
         and (o.date_limite is null or o.date_limite >= current_date)
         and o.cree_le > coalesce(e.dernier_avis_pays, now() - interval '2 days')
    where e.alertes
      and (e.dernier_avis_pays is null or e.dernier_avis_pays < now() - make_interval(hours => greatest(coalesce(p_heures, 24), 1)))
      and (
        exists (select 1 from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%')
        or (pr.domaine <> '' and o.domaine = pr.domaine)
      )
      and not exists (select 1 from public.tv_offres_suivi s where s.user_id = e.user_id and s.offre_id = o.id)
  )
  select t.user_id, t.metier, t.pays, count(*)::integer,
         (array_agg(t.titre order by t.force desc, t.cree_le desc))[1],
         (array_agg(t.id order by t.force desc, t.cree_le desc))[1],
         bool_or(t.par_email)
  from trouvees t
  group by t.user_id, t.metier, t.pays;
$$;

create or replace function public.tv_candidatures_a_relancer(p_jours integer default 7)
returns table (id uuid, user_id uuid, titre text, employeur text, envoyee_le date)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.user_id, c.titre, c.employeur, c.envoyee_le
  from public.tv_candidatures c
  join public.tv_emploi e on e.user_id = c.user_id and e.alertes
  where c.statut = 'envoyee'
    and c.envoyee_le is not null
    and c.envoyee_le <= current_date - greatest(coalesce(p_jours, 7), 1)
    and c.rappel_le is null
  order by c.envoyee_le
  limit 500;
$$;

revoke all on function public.tv_emploi_avis_pays(integer) from public, anon, authenticated;
revoke all on function public.tv_candidatures_a_relancer(integer) from public, anon, authenticated;
grant execute on function public.tv_emploi_avis_pays(integer) to service_role;
grant execute on function public.tv_candidatures_a_relancer(integer) to service_role;
