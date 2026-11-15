-- SMART TRAVEL : le « savoir » du conseiller IA (conseils pratiques, erreurs fréquentes, arnaques tirés des livres de Frank).
-- Ces phrases ne sont PAS une source officielle. Règle tenue par la base elle-même : aucune phrase ne porte de chiffre.
-- Les montants, délais et conditions restent dans tv_procedures, tv_etapes, tv_demarches et tv_vols, avec leur source.
-- Lecture : le relais seulement (clé de service) et l'administrateur. Jamais le navigateur.

create table if not exists public.tv_savoir (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('conseil', 'erreur', 'arnaque')),
  -- vide = valable pour toutes les destinations
  destination text check (destination ~ '^[A-Z]{2}$'),
  -- vide = valable pour tous les projets
  projets text[] not null default '{}' check (projets <@ array['ETUDES', 'TRAVAIL', 'LANGUE', 'TOURISME']),
  texte text not null check (char_length(texte) between 20 and 400 and texte !~ '[0-9]'),
  livre text not null default '' check (char_length(livre) <= 160),
  ordre integer not null default 0,
  publie boolean not null default true
);
create index if not exists tv_savoir_destination on public.tv_savoir (destination);

alter table public.tv_savoir enable row level security;
revoke all on public.tv_savoir from anon, authenticated;
grant select, insert, update, delete on public.tv_savoir to authenticated;
drop policy if exists tv_savoir_admin on public.tv_savoir;
create policy tv_savoir_admin on public.tv_savoir for all to authenticated
  using ((select public.tv_est_admin())) with check ((select public.tv_est_admin()));

-- Versement du savoir trié par scripts/savoir.mjs. Remplace tout : la liste importée est la liste complète.
-- Même garde que tv_importer : service (relais), administrateur ou accès direct à la base. Aucune clé, aucun accès public.
create or replace function public.tv_savoir_importer(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x jsonb;
  n integer := 0;
begin
  if not (
    coalesce((select auth.role()), '') = 'service_role'
    or public.tv_est_admin()
    or session_user in ('postgres', 'supabase_admin')
  ) then
    raise exception 'Import interdit.' using errcode = '42501';
  end if;
  if coalesce(jsonb_typeof(p -> 'savoir'), '') <> 'array' or jsonb_array_length(p -> 'savoir') = 0 then
    raise exception 'Aucune phrase à importer.' using errcode = '22023';
  end if;

  delete from public.tv_savoir where true;
  for x in select * from jsonb_array_elements(p -> 'savoir') loop
    insert into public.tv_savoir (type, destination, projets, texte, livre, ordre)
    values (x ->> 'type', nullif(x ->> 'destination', ''),
            coalesce((select array_agg(v) from jsonb_array_elements_text(coalesce(x -> 'projets', '[]'::jsonb)) v), '{}'),
            x ->> 'texte', coalesce(x ->> 'livre', ''), coalesce((x ->> 'ordre')::integer, 0));
    n := n + 1;
  end loop;
  return jsonb_build_object('savoir', n);
end;
$$;

revoke all on function public.tv_savoir_importer(jsonb) from public, anon;
grant execute on function public.tv_savoir_importer(jsonb) to authenticated, service_role;

-- Nombre de questions au conseiller par jour : réglable ici, sans toucher au code (le relais relit ces réglages).
insert into public.tv_reglages (cle, valeur, note) values
  ('conseiller_jour', '15', 'Questions au conseiller par jour, pendant l''essai ou avec un abonnement.'),
  ('conseiller_jour_expire', '2', 'Questions au conseiller par jour quand l''essai est fini, sans abonnement.')
on conflict (cle) do nothing;
