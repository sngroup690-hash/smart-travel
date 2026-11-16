-- SMART TRAVEL : la vitrine de chaque destination (pages publiques /destinations et /destinations/<code>).
-- Ce qui donne envie, sans rien inventer : accroche, atouts, opportunités (travail, études, bourses, après les études),
-- métiers recherchés d'après les listes officielles, prudence (portes fermées), photos libres de droits avec leur auteur.
-- Chaque chiffre de la vitrine porte sa source officielle (contrôlé par scripts/vitrine.mjs avant l'import).
-- Les fonctions publiques ajoutent ce qui est déjà vérifié en base : chiffres clés des parcours (les mêmes que tv_apercu,
-- déjà publics) et le nombre d'offres d'emploi réelles collectées par le relais.

create table if not exists public.tv_vitrines (
  code text primary key references public.tv_destinations (code) on update cascade on delete cascade,
  contenu jsonb not null check (jsonb_typeof(contenu) = 'object' and pg_column_size(contenu) < 120000),
  verifie_le date,
  maj_le timestamptz not null default now()
);

alter table public.tv_vitrines enable row level security;
revoke all on public.tv_vitrines from anon, authenticated;
grant select, update on public.tv_vitrines to authenticated;
drop policy if exists tv_vitrines_admin on public.tv_vitrines;
create policy tv_vitrines_admin on public.tv_vitrines for all to authenticated
  using ((select public.tv_est_admin())) with check ((select public.tv_est_admin()));

-- Versement des vitrines préparées par scripts/vitrine.mjs. Une vitrine n'est rangée que si la destination existe.
create or replace function public.tv_vitrine_importer(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x jsonb;
  n integer := 0;
  ignores integer := 0;
begin
  if not (
    coalesce((select auth.role()), '') = 'service_role'
    or public.tv_est_admin()
    or session_user in ('postgres', 'supabase_admin')
  ) then
    raise exception 'Import interdit.' using errcode = '42501';
  end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'vitrines', '[]'::jsonb)) loop
    if not exists (select 1 from public.tv_destinations d where d.code = x ->> 'code') then
      ignores := ignores + 1;
      continue;
    end if;
    insert into public.tv_vitrines (code, contenu, verifie_le, maj_le)
    values (x ->> 'code', x -> 'contenu', nullif(x -> 'contenu' ->> 'verifie_le', '')::date, now())
    on conflict (code) do update set contenu = excluded.contenu, verifie_le = excluded.verifie_le, maj_le = now();
    n := n + 1;
  end loop;
  return jsonb_build_object('vitrines', n, 'ignorees', ignores);
end;
$$;
revoke all on function public.tv_vitrine_importer(jsonb) from public, anon;
grant execute on function public.tv_vitrine_importer(jsonb) to authenticated, service_role;

-- Toutes les destinations ouvertes, pour la page /destinations et la page d'accueil.
create or replace function public.tv_vitrines_publiques()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', d.code,
    'nom', d.nom,
    'ordre', d.ordre,
    'villePhare', v.contenu ->> 'ville_phare',
    'accroche', v.contenu ->> 'accroche',
    'alerte', coalesce(v.contenu ->> 'alerte', '') <> '',
    'photo', v.contenu -> 'photos' -> 0,
    'projets', coalesce((select jsonb_agg(p.projet order by array_position(array['ETUDES', 'TRAVAIL', 'LANGUE', 'TOURISME'], p.projet))
                           from public.tv_procedures p where p.destination = d.code and p.publie and p.depart = 'CM'), '[]'::jsonb),
    'offres', (select count(*) from public.tv_offres o where o.destination = d.code and o.active and o.genre = 'emploi'),
    'offresVisa', (select count(*) from public.tv_offres o where o.destination = d.code and o.active and o.visa),
    'formations', (select count(*) from public.tv_offres o where o.destination = d.code and o.active and o.genre = 'formation'),
    'bourses', jsonb_array_length(coalesce(v.contenu -> 'bourses', '[]'::jsonb)),
    'opportunites', jsonb_array_length(coalesce(v.contenu -> 'opportunites', '[]'::jsonb)),
    'prudence', jsonb_array_length(coalesce(v.contenu -> 'prudence', '[]'::jsonb))
  ) order by d.ordre, d.nom), '[]'::jsonb)
  from public.tv_destinations d
  left join public.tv_vitrines v on v.code = d.code
  where d.actif;
$$;

-- Une destination : sa vitrine, ses quatre parcours en bref (chiffres déjà publics par tv_apercu), ses offres d'emploi réelles.
create or replace function public.tv_vitrine_publique(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'code', d.code,
    'nom', d.nom,
    'devise', d.devise,
    'verifieLe', d.verifie_le,
    'vitrine', coalesce(v.contenu, '{}'::jsonb),
    'portails', d.portails,
    'parcours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'projet', p.projet,
        'nomVisa', p.nom_visa,
        'resume', p.resume,
        'preuveFonds', p.preuve_fonds,
        'fraisVisa', p.frais_visa,
        'delai', p.delai,
        'testLangue', p.test_langue,
        'etapes', (select count(*) from public.tv_etapes e where e.procedure_id = p.id),
        'verifieLe', p.verifie_le
      ) order by array_position(array['ETUDES', 'TRAVAIL', 'LANGUE', 'TOURISME'], p.projet))
      from public.tv_procedures p where p.destination = d.code and p.publie and p.depart = 'CM'), '[]'::jsonb),
    'offres', jsonb_build_object(
      'total', (select count(*) from public.tv_offres o where o.destination = d.code and o.active and o.genre = 'emploi'),
      'visa', (select count(*) from public.tv_offres o where o.destination = d.code and o.active and o.visa),
      'formations', (select count(*) from public.tv_offres o where o.destination = d.code and o.active and o.genre = 'formation'),
      'exemples', coalesce((
        select jsonb_agg(jsonb_build_object('titre', x.titre, 'employeur', x.employeur, 'lieu', x.lieu, 'url', x.url, 'source', x.source, 'visa', x.visa, 'publieeLe', x.publiee_le))
        from (select o.* from public.tv_offres o where o.destination = d.code and o.active and o.genre = 'emploi'
              order by o.visa desc, o.publiee_le desc nulls last, o.cree_le desc limit 4) x), '[]'::jsonb)
    ),
    'vol', (select jsonb_build_object('min', vo.prix_min, 'max', vo.prix_max, 'devise', vo.devise, 'depuis', vo.depuis, 'note', vo.note, 'source', vo.source)
              from public.tv_vols vo where vo.pays = 'CM' and vo.destination = d.code)
  )
  from public.tv_destinations d
  left join public.tv_vitrines v on v.code = d.code
  where d.code = upper(p_code) and d.actif;
$$;

revoke all on function public.tv_vitrines_publiques() from public;
grant execute on function public.tv_vitrines_publiques() to anon, authenticated;
revoke all on function public.tv_vitrine_publique(text) from public;
grant execute on function public.tv_vitrine_publique(text) to anon, authenticated;
