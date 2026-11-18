-- 026 — « Où aller sans visa ? » et « Voyager dans le pays » (demande de Frank, 18/11/2026).
--   * tv_visa_regles : pour chaque pays de départ et chaque pays d'arrivée, le régime d'entrée
--     (sans visa, visa à l'arrivée, e-visa, autorisation électronique, visa obligatoire), la durée, les frais,
--     la source et sa date. « officiel » = vérifié sur une source officielle ; sinon « à confirmer ».
--     « liste_regime » garde la valeur de la liste ouverte (Passport Index) pour repérer un changement chaque mois.
--   * tv_visa_contacts : ambassades, immigration / e-visa, offices du tourisme, agences.
--   * tv_transport_operateurs / tv_transport_lieux / tv_transport_lignes : bus, train, avion, bateau entre les villes.
--   * tv_maj_journal : chaque mise à jour (mensuelle ou à la main).
-- Lecture publique (rien de personnel). Écriture : administrateurs seulement, ou la fonction mensuelle avec son jeton.

create table if not exists public.tv_visa_regles (
  depart text not null check (depart ~ '^[A-Z]{2}$'),
  arrivee text not null check (arrivee ~ '^[A-Z]{2}$'),
  regime text not null check (regime in ('libre', 'arrivee', 'evisa', 'ave', 'obligatoire')),
  duree_jours integer check (duree_jours between 1 and 400),
  frais_texte text,
  papiers text,
  portail_url text check (portail_url is null or portail_url ~ '^https://'),
  note text,
  source_nom text not null,
  source_url text not null check (source_url ~ '^https://'),
  officiel boolean not null default false,
  verifie_le date not null default current_date,
  liste_regime text,
  a_reverifier boolean not null default false,
  primary key (depart, arrivee)
);

create table if not exists public.tv_visa_contacts (
  id uuid primary key default gen_random_uuid(),
  arrivee text not null check (arrivee ~ '^[A-Z]{2}$'),
  depart text check (depart is null or depart ~ '^[A-Z]{2}$'),
  type text not null check (type in ('ambassade', 'immigration', 'evisa', 'tourisme', 'agence')),
  nom text not null,
  ville text,
  adresse text,
  telephone text,
  whatsapp text,
  site text check (site is null or site ~ '^https?://'),
  frais_texte text,
  note text,
  source_url text not null check (source_url ~ '^https?://'),
  verifie_le date not null default current_date
);
create unique index if not exists tv_visa_contacts_unique on public.tv_visa_contacts (arrivee, coalesce(depart, ''), type, lower(nom));

create table if not exists public.tv_transport_operateurs (
  id uuid primary key default gen_random_uuid(),
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  nom text not null,
  mode text not null check (mode in ('bus', 'train', 'avion', 'bateau')),
  site text check (site is null or site ~ '^https?://'),
  telephone text,
  whatsapp text,
  note text,
  source_url text not null check (source_url ~ '^https?://'),
  verifie_le date not null default current_date,
  unique (pays, nom)
);

create table if not exists public.tv_transport_lieux (
  id uuid primary key default gen_random_uuid(),
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  operateur_id uuid references public.tv_transport_operateurs (id) on delete set null,
  type text not null check (type in ('gare', 'agence', 'aeroport', 'port')),
  ville text not null,
  nom text not null,
  adresse text,
  telephone text,
  source_url text not null check (source_url ~ '^https?://'),
  verifie_le date not null default current_date
);
create unique index if not exists tv_transport_lieux_unique on public.tv_transport_lieux (pays, lower(ville), lower(nom));

create table if not exists public.tv_transport_lignes (
  id uuid primary key default gen_random_uuid(),
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  operateur_id uuid references public.tv_transport_operateurs (id) on delete cascade,
  mode text not null check (mode in ('bus', 'train', 'avion', 'bateau')),
  compagnies text,
  de text not null,
  vers text not null,
  duree text,
  horaires text,
  tarif_min numeric check (tarif_min is null or tarif_min >= 0),
  tarif_max numeric check (tarif_max is null or tarif_max >= 0),
  devise text,
  tarif_texte text,
  tarif_date text,
  source_url text not null check (source_url ~ '^https?://'),
  verifie_le date not null default current_date
);
create unique index if not exists tv_transport_lignes_unique on public.tv_transport_lignes (pays, coalesce(operateur_id, '00000000-0000-0000-0000-000000000000'::uuid), mode, lower(de), lower(vers));

create table if not exists public.tv_maj_journal (
  id bigint generated always as identity primary key,
  quand timestamptz not null default now(),
  quoi text not null,
  detail jsonb not null default '{}'::jsonb
);

-- ------------------------------------------------------------------ Droits
alter table public.tv_visa_regles enable row level security;
alter table public.tv_visa_contacts enable row level security;
alter table public.tv_transport_operateurs enable row level security;
alter table public.tv_transport_lieux enable row level security;
alter table public.tv_transport_lignes enable row level security;
alter table public.tv_maj_journal enable row level security;

do $$
declare t text;
begin
  foreach t in array array['tv_visa_regles', 'tv_visa_contacts', 'tv_transport_operateurs', 'tv_transport_lieux', 'tv_transport_lignes'] loop
    execute format('drop policy if exists %I on public.%I', t || '_lecture', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_lecture', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.tv_est_admin()) with check (public.tv_est_admin())', t || '_admin', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

drop policy if exists tv_maj_journal_admin on public.tv_maj_journal;
create policy tv_maj_journal_admin on public.tv_maj_journal for select to authenticated using (public.tv_est_admin());
grant select on public.tv_maj_journal to authenticated;

-- ------------------------------------------------------------------ Admin : « Vérifié aujourd'hui »
create or replace function public.tv_admin_visa_verifie(p_depart text, p_arrivee text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tv_est_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.tv_visa_regles set verifie_le = current_date, a_reverifier = false
   where depart = upper(p_depart) and arrivee = upper(p_arrivee);
  insert into public.tv_maj_journal (quoi, detail) values ('verifie_a_la_main', jsonb_build_object('depart', upper(p_depart), 'arrivee', upper(p_arrivee)));
end;
$$;
revoke all on function public.tv_admin_visa_verifie(text, text) from public;
grant execute on function public.tv_admin_visa_verifie(text, text) to authenticated;

-- ------------------------------------------------------------------ Mise à jour mensuelle
-- La tâche mensuelle du site (Vercel) relit la liste ouverte et envoie, pour chaque pays de départ suivi,
-- la valeur de chaque destination. Ici on ne change JAMAIS une règle : on marque seulement « à revérifier »
-- ce qui a changé, et ce qui n'a pas été vérifié depuis 90 jours. Un humain relit la source officielle.
-- Le jeton est rangé dans tv_reglages (clé « maj_visas_jeton »), jamais dans le code.
create or replace function public.tv_visa_signaler(p_jeton text, p_lignes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  attendu text;
  changes integer := 0;
  vieux integer := 0;
begin
  select g.valeur #>> '{}' into attendu from public.tv_reglages g where g.cle = 'maj_visas_jeton';
  if attendu is null or length(attendu) < 24 or p_jeton is distinct from attendu then
    raise exception 'Jeton refusé';
  end if;

  with l as (
    select upper(x->>'depart') as depart, upper(x->>'arrivee') as arrivee, x->>'valeur' as valeur
      from jsonb_array_elements(coalesce(p_lignes, '[]'::jsonb)) x
  ), maj as (
    update public.tv_visa_regles r
       set a_reverifier = true,
           note = concat_ws(' ', nullif(r.note, ''), format('[%s : la liste ouverte indique désormais « %s » au lieu de « %s »]', to_char(current_date, 'DD/MM/YYYY'), l.valeur, r.liste_regime)),
           liste_regime = l.valeur
      from l
     where r.depart = l.depart and r.arrivee = l.arrivee and r.liste_regime is distinct from l.valeur and l.valeur is not null
    returning r.depart, r.arrivee
  )
  select count(*) into changes from maj;

  update public.tv_visa_regles set a_reverifier = true
   where not a_reverifier and verifie_le < current_date - 90;
  get diagnostics vieux = row_count;

  insert into public.tv_maj_journal (quoi, detail) values ('maj_mensuelle', jsonb_build_object('changements', changes, 'trop_vieux', vieux, 'lignes_recues', jsonb_array_length(coalesce(p_lignes, '[]'::jsonb))));
  return jsonb_build_object('changements', changes, 'trop_vieux', vieux);
end;
$$;
revoke all on function public.tv_visa_signaler(text, jsonb) from public;
grant execute on function public.tv_visa_signaler(text, jsonb) to anon, authenticated;
