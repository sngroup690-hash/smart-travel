-- SMART TRAVEL : socle. Toutes les tables portent le préfixe tv_.
-- Principes :
--   * les montants officiels (preuve de fonds, visa…) sont en base, avec leur source et leur date ;
--   * l'essai de 7 jours et le verrouillage des étapes sont décidés ICI, jamais dans le navigateur ;
--   * chaque personne ne lit et n'écrit que son profil et son avancement.

-- ---------------------------------------------------------------- Réglages
create table if not exists public.tv_reglages (
  cle text primary key check (cle ~ '^[a-z0-9_]{2,40}$'),
  valeur jsonb not null,
  note text not null default ''
);

insert into public.tv_reglages (cle, valeur, note) values
  ('jours_essai', '7', 'Durée de l''essai gratuit, en jours.'),
  ('etapes_gratuites', '2', 'Nombre d''étapes qui restent ouvertes après la fin de l''essai.')
on conflict (cle) do nothing;

-- Qui est administrateur : les mêmes comptes que Smart Book.
create or replace function public.tv_est_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profils p where p.id = (select auth.uid()) and p.role = 'admin');
$$;

-- ---------------------------------------------------------------- Contenu
create table if not exists public.tv_destinations (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  nom text not null,
  devise text not null check (devise ~ '^[A-Z]{3}$'),
  ordre integer not null default 0,
  actif boolean not null default true,
  cv jsonb not null default '{}'::jsonb,
  portails jsonb not null default '[]'::jsonb,
  installation jsonb not null default '[]'::jsonb,
  points_incertains jsonb not null default '[]'::jsonb,
  verifie_le date
);

create table if not exists public.tv_procedures (
  id uuid primary key default gen_random_uuid(),
  depart text not null default 'CM' check (depart ~ '^[A-Z]{2}$'),
  destination text not null references public.tv_destinations (code) on update cascade,
  projet text not null check (projet in ('ETUDES', 'TRAVAIL', 'LANGUE', 'TOURISME')),
  nom_visa text not null default '',
  resume text not null default '',
  conditions jsonb not null default '[]'::jsonb,
  preuve_fonds jsonb,
  frais_visa jsonb,
  autres_frais jsonb not null default '[]'::jsonb,
  delai jsonb,
  test_langue text not null default '',
  motifs_refus jsonb not null default '[]'::jsonb,
  conseils jsonb not null default '[]'::jsonb,
  arnaques jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  verifie_le date,
  publie boolean not null default true,
  maj_le timestamptz not null default now(),
  unique (depart, destination, projet)
);

create table if not exists public.tv_etapes (
  id uuid primary key default gen_random_uuid(),
  procedure_id uuid not null references public.tv_procedures (id) on delete cascade,
  ordre integer not null check (ordre between 1 and 40),
  titre text not null,
  description text not null default '',
  documents jsonb not null default '[]'::jsonb,
  ou text not null default '',
  cout jsonb,
  unique (procedure_id, ordre)
);

-- Annuaire local : ambassades, centres de visas, passeports, traducteurs, médecins…
create table if not exists public.tv_points (
  id uuid primary key default gen_random_uuid(),
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  ville text not null default '',
  categorie text not null,
  nom text not null,
  adresse text not null default '',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  telephone text not null default '',
  site text not null default '',
  horaires text not null default '',
  note text not null default '',
  pays_concernes text[] not null default '{}',
  source text not null default '',
  publie boolean not null default true
);
create index if not exists tv_points_pays on public.tv_points (pays, categorie);

-- Les papiers à réunir au pays de départ (passeport, casier, légalisations…).
create table if not exists public.tv_demarches (
  id uuid primary key default gen_random_uuid(),
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  code text not null,
  ordre integer not null default 0,
  titre text not null,
  description text not null default '',
  cout jsonb,
  delai text not null default '',
  pieces jsonb not null default '[]'::jsonb,
  ou text not null default '',
  en_ligne text not null default '',
  pieges jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  publie boolean not null default true,
  unique (pays, code)
);

-- Estimation du billet d'avion (aller simple), dans la monnaie du pays de départ.
create table if not exists public.tv_vols (
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  destination text not null references public.tv_destinations (code) on update cascade on delete cascade,
  depuis text not null default '',
  prix_min numeric check (prix_min >= 0),
  prix_max numeric check (prix_max >= 0),
  devise text not null check (devise ~ '^[A-Z]{3}$'),
  compagnies jsonb not null default '[]'::jsonb,
  note text not null default '',
  source text not null default '',
  primary key (pays, destination)
);

-- ---------------------------------------------------------------- Personnes
create table if not exists public.tv_profils (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nom text not null default '' check (char_length(nom) <= 80),
  telephone text not null default '' check (char_length(telephone) <= 24),
  projet text not null check (projet in ('ETUDES', 'TRAVAIL', 'LANGUE', 'TOURISME')),
  pays_depart text not null check (pays_depart ~ '^[A-Z]{2}$'),
  ville_depart text not null default '' check (char_length(ville_depart) <= 60),
  destination text not null check (destination ~ '^[A-Z]{2}$'),
  diplome text not null default 'AUCUN' check (diplome in ('AUCUN', 'BEPC', 'BAC', 'CERTIFICAT_PRO', 'LICENCE', 'MASTER', 'DOCTORAT')),
  domaine text not null default '' check (char_length(domaine) <= 60),
  experience_ans integer check (experience_ans between 0 and 60),
  langues jsonb not null default '[]'::jsonb check (jsonb_typeof(langues) = 'array' and pg_column_size(langues) < 600),
  passeport boolean not null default false,
  passeport_expire date,
  situation text not null default 'CELIBATAIRE' check (situation in ('CELIBATAIRE', 'MARIE', 'AUTRE')),
  enfants integer not null default 0 check (enfants between 0 and 20),
  capital numeric check (capital >= 0 and capital < 1e13),
  devise text check (devise ~ '^[A-Z]{3}$'),
  capital_eur numeric check (capital_eur >= 0 and capital_eur < 1e11),
  essai_fin timestamptz not null default (now() + interval '7 days'),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- La fin de l'essai est fixée par la base à la création, et ne bouge plus.
create or replace function public.tv_profils_avant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jours integer;
begin
  if tg_op = 'INSERT' then
    select (valeur #>> '{}')::integer into jours from public.tv_reglages where cle = 'jours_essai';
    new.essai_fin := now() + make_interval(days => coalesce(jours, 7));
    new.cree_le := now();
  else
    new.essai_fin := old.essai_fin;
    new.cree_le := old.cree_le;
    new.user_id := old.user_id;
  end if;
  new.maj_le := now();
  return new;
end;
$$;

drop trigger if exists tv_profils_avant on public.tv_profils;
create trigger tv_profils_avant before insert or update on public.tv_profils
  for each row execute function public.tv_profils_avant();

create table if not exists public.tv_progression (
  user_id uuid not null references auth.users (id) on delete cascade,
  etape_id uuid not null references public.tv_etapes (id) on delete cascade,
  fait_le timestamptz not null default now(),
  primary key (user_id, etape_id)
);

-- ---------------------------------------------------------------- Abonnement
create table if not exists public.tv_formules (
  code text primary key check (code ~ '^[a-z0-9_-]{2,30}$'),
  nom text not null,
  prix_eur numeric(8, 2) not null check (prix_eur > 0),
  jours integer not null check (jours between 1 and 400),
  description text not null default '',
  ordre integer not null default 0,
  actif boolean not null default true
);

-- Prix de départ, à valider : ils se changent ici, sans toucher au code.
insert into public.tv_formules (code, nom, prix_eur, jours, description, ordre) values
  ('mensuel', 'Abonnement 1 mois', 7.50, 30, 'Toutes les étapes de la feuille de route, les conseils du terrain, la carte complète et les alertes.', 1),
  ('trimestriel', 'Abonnement 3 mois', 18.00, 90, 'Le temps d''un dossier complet, 20 % moins cher que trois mois séparés.', 2)
on conflict (code) do nothing;

create table if not exists public.tv_abonnements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  expire_le timestamptz not null,
  formule_code text not null,
  maj_le timestamptz not null default now()
);

create table if not exists public.tv_paiements (
  id uuid primary key default gen_random_uuid(),
  utilisateur_id uuid not null references auth.users (id) on delete cascade,
  formule_code text not null,
  montant_eur numeric(8, 2) not null check (montant_eur > 0),
  montant_fcfa integer not null check (montant_fcfa > 0),
  jours integer not null,
  operateur text not null,
  telephone text,
  jeton_hash text not null,
  statut text not null default 'en_cours' check (statut in ('en_cours', 'reussi', 'echoue')),
  transaction_id text,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists tv_paiements_utilisateur on public.tv_paiements (utilisateur_id, cree_le desc);

-- Activation d'un paiement réussi : une seule fois, même si deux confirmations arrivent ensemble.
create or replace function public.tv_activer_paiement(p_paiement uuid, p_transaction text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.tv_paiements;
  fin timestamptz;
begin
  update public.tv_paiements
     set statut = 'reussi', transaction_id = coalesce(p_transaction, transaction_id), maj_le = now()
   where id = p_paiement and statut <> 'reussi'
  returning * into p;
  if not found then
    return jsonb_build_object('deja', true);
  end if;
  insert into public.tv_abonnements as a (user_id, expire_le, formule_code, maj_le)
  values (p.utilisateur_id, now() + make_interval(days => p.jours), p.formule_code, now())
  on conflict (user_id) do update
     set expire_le = greatest(a.expire_le, now()) + make_interval(days => p.jours),
         formule_code = excluded.formule_code,
         maj_le = now()
  returning a.expire_le into fin;
  return jsonb_build_object('deja', false, 'utilisateur', p.utilisateur_id, 'formule', p.formule_code,
                            'montant', p.montant_fcfa, 'telephone', p.telephone, 'fin', fin);
end;
$$;

-- ---------------------------------------------------------------- Accès
-- ACTIF = abonné, ESSAI = dans les 7 jours, EXPIRE = essai fini sans abonnement.
create or replace function public.tv_acces_de(p_uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $
  select case
    when exists (select 1 from public.tv_abonnements a where a.user_id = p_uid and a.expire_le > now()) then 'ACTIF'
    when exists (select 1 from public.tv_profils p where p.user_id = p_uid and p.essai_fin > now()) then 'ESSAI'
    else 'EXPIRE'
  end;
$;

-- Pour la personne connectée seulement : on ne peut pas demander l'accès de quelqu'un d'autre.
create or replace function public.tv_acces()
returns text
language sql
stable
security definer
set search_path = ''
as $
  select public.tv_acces_de((select auth.uid()));
$;

-- Aperçu public d'un parcours : les chiffres officiels et le titre des étapes. Sert au calculateur d'arrivée.
create or replace function public.tv_apercu(p_depart text, p_destination text, p_projet text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'depart', p.depart,
    'departExact', p.depart = p_depart,
    'destination', p.destination,
    'projet', p.projet,
    'nomVisa', p.nom_visa,
    'resume', p.resume,
    'preuveFonds', p.preuve_fonds,
    'fraisVisa', p.frais_visa,
    'autresFrais', p.autres_frais,
    'delai', p.delai,
    'testLangue', p.test_langue,
    'verifieLe', p.verifie_le,
    'vol', (select jsonb_build_object('min', v.prix_min, 'max', v.prix_max, 'devise', v.devise, 'depuis', v.depuis, 'note', v.note, 'source', v.source)
              from public.tv_vols v where v.pays = p_depart and v.destination = p.destination),
    'etapes', coalesce((select jsonb_agg(jsonb_build_object('ordre', e.ordre, 'titre', e.titre) order by e.ordre)
                          from public.tv_etapes e where e.procedure_id = p.id), '[]'::jsonb)
  )
  from public.tv_procedures p
  join public.tv_destinations d on d.code = p.destination and d.actif
  where p.destination = p_destination and p.projet = p_projet and p.publie and p.depart in (p_depart, 'CM')
  order by (p.depart = p_depart) desc
  limit 1;
$$;

-- La feuille de route de la personne connectée. Les étapes réservées reviennent sans leur contenu.
create or replace function public.tv_feuille()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  p public.tv_procedures;
  a text;
  gratuites integer;
  fin_abo timestamptz;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  if not found then
    return jsonb_build_object('profil', false);
  end if;
  a := public.tv_acces_de(u);
  select (valeur #>> '{}')::integer into gratuites from public.tv_reglages where cle = 'etapes_gratuites';
  gratuites := coalesce(gratuites, 2);
  select expire_le into fin_abo from public.tv_abonnements where user_id = u;
  select x.* into p
    from public.tv_procedures x
   where x.destination = pr.destination and x.projet = pr.projet and x.publie and x.depart in (pr.pays_depart, 'CM')
   order by (x.depart = pr.pays_depart) desc
   limit 1;

  return jsonb_build_object(
    'profil', true,
    'acces', a,
    'essaiFin', pr.essai_fin,
    'abonnementFin', fin_abo,
    'etapesGratuites', gratuites,
    'procedure', case when p.id is null then null else jsonb_build_object(
      'id', p.id,
      'nomVisa', p.nom_visa,
      'resume', p.resume,
      'conditions', p.conditions,
      'testLangue', p.test_langue,
      'arnaques', p.arnaques,
      'motifsRefus', case when a = 'EXPIRE' then '[]'::jsonb else p.motifs_refus end,
      'conseils', case when a = 'EXPIRE' then '[]'::jsonb else p.conseils end,
      'sources', p.sources,
      'verifieLe', p.verifie_le,
      'departExact', p.depart = pr.pays_depart
    ) end,
    'etapes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'ordre', e.ordre,
        'titre', e.titre,
        'reservee', (a = 'EXPIRE' and e.ordre > gratuites),
        'description', case when a = 'EXPIRE' and e.ordre > gratuites then null else e.description end,
        'documents', case when a = 'EXPIRE' and e.ordre > gratuites then '[]'::jsonb else e.documents end,
        'ou', case when a = 'EXPIRE' and e.ordre > gratuites then null else e.ou end,
        'cout', e.cout,
        'faite', exists (select 1 from public.tv_progression g where g.user_id = u and g.etape_id = e.id)
      ) order by e.ordre)
      from public.tv_etapes e where e.procedure_id = p.id), '[]'::jsonb)
  );
end;
$$;

-- Valider (ou rouvrir) une étape. Dans l'ordre seulement, et jamais une étape réservée.
create or replace function public.tv_valider_etape(p_etape uuid, p_fait boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  e public.tv_etapes;
  p public.tv_procedures;
  gratuites integer;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  select * into e from public.tv_etapes where id = p_etape;
  if pr.user_id is null or e.id is null then
    raise exception 'Étape introuvable.' using errcode = 'P0002';
  end if;
  select * into p from public.tv_procedures where id = e.procedure_id;
  if p.destination <> pr.destination or p.projet <> pr.projet then
    raise exception 'Cette étape ne fait pas partie de votre parcours.' using errcode = '42501';
  end if;

  if p_fait then
    select (valeur #>> '{}')::integer into gratuites from public.tv_reglages where cle = 'etapes_gratuites';
    if public.tv_acces_de(u) = 'EXPIRE' and e.ordre > coalesce(gratuites, 2) then
      raise exception 'Étape réservée aux abonnés.' using errcode = '42501';
    end if;
    if exists (
      select 1 from public.tv_etapes x
       where x.procedure_id = e.procedure_id and x.ordre < e.ordre
         and not exists (select 1 from public.tv_progression g where g.user_id = u and g.etape_id = x.id)
    ) then
      raise exception 'Validez d''abord les étapes précédentes.' using errcode = '42501';
    end if;
    insert into public.tv_progression (user_id, etape_id) values (u, e.id) on conflict do nothing;
  else
    -- Rouvrir une étape rouvre aussi les suivantes : l'ordre reste respecté.
    delete from public.tv_progression g
     using public.tv_etapes x
     where g.user_id = u and g.etape_id = x.id and x.procedure_id = e.procedure_id and x.ordre >= e.ordre;
  end if;
  return public.tv_feuille();
end;
$$;

-- ---------------------------------------------------------------- Droits
alter table public.tv_reglages enable row level security;
alter table public.tv_destinations enable row level security;
alter table public.tv_procedures enable row level security;
alter table public.tv_etapes enable row level security;
alter table public.tv_points enable row level security;
alter table public.tv_demarches enable row level security;
alter table public.tv_vols enable row level security;
alter table public.tv_profils enable row level security;
alter table public.tv_progression enable row level security;
alter table public.tv_formules enable row level security;
alter table public.tv_abonnements enable row level security;
alter table public.tv_paiements enable row level security;

revoke all on public.tv_reglages, public.tv_destinations, public.tv_procedures, public.tv_etapes, public.tv_points,
  public.tv_demarches, public.tv_vols, public.tv_profils, public.tv_progression, public.tv_formules,
  public.tv_abonnements, public.tv_paiements from anon, authenticated;

-- Contenu public : destinations, annuaire, démarches locales, vols, formules.
grant select on public.tv_destinations, public.tv_points, public.tv_demarches, public.tv_vols, public.tv_formules to anon, authenticated;

drop policy if exists tv_destinations_lire on public.tv_destinations;
create policy tv_destinations_lire on public.tv_destinations for select to anon, authenticated using (actif or (select public.tv_est_admin()));
drop policy if exists tv_points_lire on public.tv_points;
create policy tv_points_lire on public.tv_points for select to anon, authenticated using (publie or (select public.tv_est_admin()));
drop policy if exists tv_demarches_lire on public.tv_demarches;
create policy tv_demarches_lire on public.tv_demarches for select to anon, authenticated using (publie or (select public.tv_est_admin()));
drop policy if exists tv_vols_lire on public.tv_vols;
create policy tv_vols_lire on public.tv_vols for select to anon, authenticated using (true);
drop policy if exists tv_formules_lire on public.tv_formules;
create policy tv_formules_lire on public.tv_formules for select to anon, authenticated using (actif or (select public.tv_est_admin()));

-- Parcours et étapes : jamais lus directement (ils passent par tv_apercu et tv_feuille), sauf par l'administrateur.
grant select, insert, update, delete on public.tv_reglages, public.tv_destinations, public.tv_procedures, public.tv_etapes,
  public.tv_points, public.tv_demarches, public.tv_vols, public.tv_formules to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['tv_reglages', 'tv_destinations', 'tv_procedures', 'tv_etapes', 'tv_points', 'tv_demarches', 'tv_vols', 'tv_formules'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.tv_est_admin())) with check ((select public.tv_est_admin()))', t || '_admin', t);
  end loop;
end $$;

-- Profil : chacun le sien. La date de fin d'essai n'est jamais écrite par le navigateur.
grant select on public.tv_profils to authenticated;
grant insert (user_id, nom, telephone, projet, pays_depart, ville_depart, destination, diplome, domaine, experience_ans, langues,
              passeport, passeport_expire, situation, enfants, capital, devise, capital_eur) on public.tv_profils to authenticated;
grant update (nom, telephone, projet, pays_depart, ville_depart, destination, diplome, domaine, experience_ans, langues,
              passeport, passeport_expire, situation, enfants, capital, devise, capital_eur) on public.tv_profils to authenticated;

drop policy if exists tv_profils_lire on public.tv_profils;
create policy tv_profils_lire on public.tv_profils for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists tv_profils_creer on public.tv_profils;
create policy tv_profils_creer on public.tv_profils for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists tv_profils_modifier on public.tv_profils;
create policy tv_profils_modifier on public.tv_profils for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Avancement et abonnement : lecture seule ; les écritures passent par les fonctions.
grant select on public.tv_progression, public.tv_abonnements to authenticated;
drop policy if exists tv_progression_lire on public.tv_progression;
create policy tv_progression_lire on public.tv_progression for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists tv_abonnements_lire on public.tv_abonnements;
create policy tv_abonnements_lire on public.tv_abonnements for select to authenticated using (user_id = (select auth.uid()));

-- Fonctions
revoke all on function public.tv_est_admin() from public;
grant execute on function public.tv_est_admin() to anon, authenticated;
revoke all on function public.tv_profils_avant() from public, anon, authenticated;
revoke all on function public.tv_activer_paiement(uuid, text) from public, anon, authenticated;
grant execute on function public.tv_activer_paiement(uuid, text) to service_role;
revoke all on function public.tv_acces_de(uuid) from public, anon, authenticated;
grant execute on function public.tv_acces_de(uuid) to service_role;
revoke all on function public.tv_acces() from public, anon;
grant execute on function public.tv_acces() to authenticated;
revoke all on function public.tv_apercu(text, text, text) from public;
grant execute on function public.tv_apercu(text, text, text) to anon, authenticated;
revoke all on function public.tv_feuille() from public, anon;
grant execute on function public.tv_feuille() to authenticated;
revoke all on function public.tv_valider_etape(uuid, boolean) from public, anon;
grant execute on function public.tv_valider_etape(uuid, boolean) to authenticated;
