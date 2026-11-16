-- SMART TRAVEL : les démarches locales et l'annuaire des lieux sont réservés à la formule Essentiel
-- (décision de Frank du 16/11/2026, après la mise en place des formules : voir 007).
-- Ouverts pendant l'essai et avec une formule payante (Essentiel ou Complet). Essai terminé sans formule : seuls les
-- titres des démarches et le nombre de lieux restent visibles (fonction tv_demarches_titres), comme pour les étapes
-- réservées de la feuille de route. La barrière est ici, dans la base : le navigateur ne peut pas la contourner.
-- Le relais (conseiller IA) lit ces tables avec la clé de service : il applique la même règle de son côté.

drop policy if exists tv_demarches_lire on public.tv_demarches;
create policy tv_demarches_lire on public.tv_demarches for select to authenticated
  using ((publie and (select public.tv_acces()) <> 'EXPIRE') or (select public.tv_est_admin()));

drop policy if exists tv_points_lire on public.tv_points;
create policy tv_points_lire on public.tv_points for select to authenticated
  using ((publie and (select public.tv_acces()) <> 'EXPIRE') or (select public.tv_est_admin()));

-- Aucun écran sans compte ne lit ces deux tables (le calculateur d'arrivée passe par tv_apercu).
revoke select on public.tv_demarches, public.tv_points from anon;

-- Ce que tout le monde connecté peut voir : le titre de chaque démarche et le nombre de lieux de l'annuaire.
create or replace function public.tv_demarches_titres(p_pays text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ouvert', (select public.tv_acces()) <> 'EXPIRE',
    'demarches', coalesce((select jsonb_agg(jsonb_build_object('code', d.code, 'titre', d.titre) order by d.ordre)
                             from public.tv_demarches d where d.pays = upper(p_pays) and d.publie), '[]'::jsonb),
    'lieux', (select count(*) from public.tv_points p where p.pays = upper(p_pays) and p.publie));
$$;

revoke all on function public.tv_demarches_titres(text) from public, anon;
grant execute on function public.tv_demarches_titres(text) to authenticated;
