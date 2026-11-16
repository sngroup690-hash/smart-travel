-- 018 — Agences partenaires et commission sur les billets d'avion (demande de Frank, 16/11/2026) :
-- « il faut ajouter les agences où on vend les billets, et nous on aura une commission sur l'achat de chaque billet
--   d'avion acheté ; les entreprises de vente de billets pourront venir s'enregistrer ».
--
-- Modèle retenu (le plus simple, le plus courant chez les plateformes de mise en relation) :
--   * l'agence s'inscrit sur /agences, Smart TRAVEL la valide dans /admin/agences ;
--   * le voyageur envoie sa demande de billet à une agence validée depuis Smart TRAVEL (/billet) : une référence
--     « ST-XXXXXX » est créée et le numéro WhatsApp de l'agence ne lui est donné qu'à ce moment-là ;
--   * l'agence vend et ENCAISSE le billet elle-même (Smart TRAVEL ne touche jamais l'argent du billet) puis note
--     « billet émis » et le prix dans son espace (/agences/espace) ;
--   * la commission due à Smart TRAVEL est calculée et figée à ce moment-là : prix × taux de l'agence
--     + montant fixe × nombre de passagers. Les taux viennent des réglages (jamais du code) et chaque agence
--     garde le sien, modifiable dans l'admin ;
--   * l'administrateur note « commission réglée » quand l'agence a versé.
-- Tout passe par des fonctions « security definer » : les tables ne se lisent pas directement.

-- ------------------------------------------------------------------ Réglages
insert into public.tv_reglages (cle, valeur, note) values
  ('agences_commission_pourcent', '3'::jsonb,
   'Commission de Smart TRAVEL sur chaque billet vendu par une agence partenaire, en % du prix du billet. Taux donné à chaque nouvelle agence (il reste modifiable agence par agence dans Admin → Agences). Valeur de départ à confirmer par Frank.'),
  -- 16/11/2026 : Frank confirme 3 %. La note du réglage a été mise à jour en base (« 3 % confirmé par Frank le 16/11/2026 »).
  ('agences_commission_fixe_fcfa', '0'::jsonb,
   'Montant fixe en FCFA ajouté à la commission pour chaque billet (par passager). 0 = aucun.'),
  ('agences_versement', to_jsonb('La commission due se règle chaque mois par Mobile Money à Smart TRAVEL. Le numéro de versement vous est donné sur WhatsApp à la validation de votre agence.'::text),
   'Ce que lit l''agence dans son espace pour verser la commission.')
on conflict (cle) do nothing;

-- ------------------------------------------------------------------ Tables
create table if not exists public.tv_agences (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  pays text not null,
  ville text not null,
  quartier text,
  responsable text not null,
  telephone text not null,
  email text not null,
  rccm text,
  licence text,
  iata boolean not null default false,
  compagnies text,
  destinations text[] not null default '{}',
  site text,
  message text,
  statut text not null default 'en_attente' check (statut in ('en_attente', 'validee', 'refusee', 'suspendue')),
  motif text,
  commission_pourcent numeric(5, 2) not null default 0 check (commission_pourcent between 0 and 50),
  commission_fixe_fcfa integer not null default 0 check (commission_fixe_fcfa between 0 and 1000000),
  user_id uuid references auth.users (id) on delete set null,
  cree_le timestamptz not null default now(),
  valide_le timestamptz,
  modifie_le timestamptz not null default now()
);
create unique index if not exists tv_agences_email_unique on public.tv_agences (lower(email));
create index if not exists tv_agences_statut on public.tv_agences (statut, pays, ville);
create index if not exists tv_agences_user on public.tv_agences (user_id);

create table if not exists public.tv_agences_demandes (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  agence_id uuid references public.tv_agences (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  nom text not null,
  telephone text not null,
  email text,
  depart_pays text,
  depart_ville text not null,
  destination text not null,
  ville_arrivee text,
  date_depart date,
  date_retour date,
  passagers integer not null default 1 check (passagers between 1 and 9),
  message text,
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'en_cours', 'billet_emis', 'annulee')),
  prix_fcfa integer check (prix_fcfa is null or prix_fcfa between 1 and 50000000),
  commission_pourcent numeric(5, 2),
  commission_fixe_fcfa integer,
  commission_fcfa integer,
  billet_emis_le timestamptz,
  commission_payee_le timestamptz,
  commission_note text,
  note_agence text,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create index if not exists tv_agences_demandes_agence on public.tv_agences_demandes (agence_id, cree_le desc);
create index if not exists tv_agences_demandes_tel on public.tv_agences_demandes (telephone, cree_le desc);
create index if not exists tv_agences_demandes_date on public.tv_agences_demandes (cree_le desc);

alter table public.tv_agences enable row level security;
alter table public.tv_agences_demandes enable row level security;
revoke all on table public.tv_agences from anon, authenticated;
revoke all on table public.tv_agences_demandes from anon, authenticated;

-- ------------------------------------------------------------------ Petites aides
create or replace function public.tv_agences_reglage_nombre(p_cle text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select case when jsonb_typeof(g.valeur) = 'number' then (g.valeur #>> '{}')::numeric end from public.tv_reglages g where g.cle = p_cle), 0);
$$;
revoke all on function public.tv_agences_reglage_nombre(text) from public, anon, authenticated;

create or replace function public.tv_agences_texte(p jsonb, p_cle text, p_max integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(btrim(regexp_replace(coalesce(p ->> p_cle, ''), '\s+', ' ', 'g')), p_max), '');
$$;
revoke all on function public.tv_agences_texte(jsonb, text, integer) from public, anon, authenticated;

/** Commission d'une vente : prix × taux + fixe × passagers, arrondie au franc. */
create or replace function public.tv_agences_commission(p_prix integer, p_pourcent numeric, p_fixe integer, p_passagers integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (round(coalesce(p_prix, 0) * coalesce(p_pourcent, 0) / 100.0) + coalesce(p_fixe, 0) * greatest(coalesce(p_passagers, 1), 1))::integer;
$$;
grant execute on function public.tv_agences_commission(integer, numeric, integer, integer) to anon, authenticated;

-- ------------------------------------------------------------------ Public : conditions et agences validées
create or replace function public.tv_agences_conditions()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'commission_pourcent', public.tv_agences_reglage_nombre('agences_commission_pourcent'),
    'commission_fixe_fcfa', public.tv_agences_reglage_nombre('agences_commission_fixe_fcfa'),
    'versement', (select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'agences_versement'),
    'agences', (select count(*) from public.tv_agences a where a.statut = 'validee')
  );
$$;
revoke all on function public.tv_agences_conditions() from public;
grant execute on function public.tv_agences_conditions() to anon, authenticated;

-- Le numéro et l'e-mail de l'agence ne sont PAS donnés ici : le voyageur les reçoit en envoyant sa demande,
-- pour que chaque billet passé par Smart TRAVEL porte une référence.
create or replace function public.tv_agences_publiques()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'nom', a.nom, 'pays', a.pays, 'ville', a.ville, 'quartier', a.quartier,
    'iata', a.iata, 'compagnies', a.compagnies, 'destinations', to_jsonb(a.destinations)
  ) order by a.pays, a.ville, a.nom), '[]'::jsonb)
  from public.tv_agences a
  where a.statut = 'validee';
$$;
revoke all on function public.tv_agences_publiques() from public;
grant execute on function public.tv_agences_publiques() to anon, authenticated;

-- ------------------------------------------------------------------ Inscription d'une agence (compte connecté)
-- L'agence ouvre d'abord son compte (nom + e-mail, ou code reçu par e-mail si le compte existe déjà) :
-- la fiche est rattachée à CE compte, et l'espace agence ne s'ouvre qu'à lui (jamais sur la seule adresse e-mail).
create or replace function public.tv_agence_inscrire(p jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_nom text := public.tv_agences_texte(p, 'nom', 120);
  v_pays text := upper(coalesce(public.tv_agences_texte(p, 'pays', 2), ''));
  v_ville text := public.tv_agences_texte(p, 'ville', 80);
  v_quartier text := public.tv_agences_texte(p, 'quartier', 160);
  v_responsable text := public.tv_agences_texte(p, 'responsable', 80);
  v_tel text := regexp_replace(coalesce(p ->> 'telephone', ''), '[^0-9+]', '', 'g');
  v_email text;
  v_rccm text := public.tv_agences_texte(p, 'rccm', 60);
  v_licence text := public.tv_agences_texte(p, 'licence', 60);
  v_compagnies text := public.tv_agences_texte(p, 'compagnies', 300);
  v_site text := public.tv_agences_texte(p, 'site', 200);
  v_message text := public.tv_agences_texte(p, 'message', 1000);
  v_iata boolean := coalesce((p ->> 'iata')::boolean, false);
  v_destinations text[];
  v_a public.tv_agences;
begin
  if v_uid is null then
    raise exception 'Ouvrez d''abord le compte de votre agence (nom et e-mail).' using errcode = '28000';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  if coalesce((p ->> 'accepte')::boolean, false) is not true then
    raise exception 'Acceptez les conditions du partenariat pour envoyer votre inscription.' using errcode = '22023';
  end if;
  if v_nom is null or char_length(v_nom) < 2 then
    raise exception 'Écrivez le nom de votre agence.' using errcode = '22023';
  end if;
  if v_pays !~ '^[A-Z]{2}$' then
    raise exception 'Choisissez le pays de votre agence.' using errcode = '22023';
  end if;
  if v_ville is null or char_length(v_ville) < 2 then
    raise exception 'Écrivez la ville de votre agence.' using errcode = '22023';
  end if;
  if v_responsable is null or char_length(regexp_replace(v_responsable, '[^[:alpha:]]', '', 'g')) < 2 then
    raise exception 'Écrivez le nom du responsable.' using errcode = '22023';
  end if;
  if v_tel !~ '^\+[0-9]{10,15}$' then
    raise exception 'Écrivez un numéro WhatsApp avec l''indicatif du pays (exemple : +237 6 77 12 34 56).' using errcode = '22023';
  end if;
  if coalesce(v_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Ce compte n''a pas d''adresse e-mail valide.' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct upper(x)) filter (where upper(x) ~ '^[A-Z]{2}$'), '{}')
    into v_destinations
    from (select jsonb_array_elements_text(case when jsonb_typeof(p -> 'destinations') = 'array' then p -> 'destinations' else '[]'::jsonb end) as x limit 40) t;

  -- Garde-fou contre les envois en masse.
  if (select count(*) from public.tv_agences a where a.modifie_le > now() - interval '1 hour') >= 40 then
    raise exception 'Trop d''inscriptions en ce moment. Réessayez dans une heure.' using errcode = '54000';
  end if;

  select * into v_a from public.tv_agences a where a.user_id = v_uid or lower(a.email) = v_email
   order by (a.user_id = v_uid) desc nulls last limit 1 for update;
  if found then
    if v_a.statut = 'validee' then
      raise exception 'Cette agence est déjà partenaire : ouvrez votre espace agence avec cette adresse e-mail.' using errcode = '23505';
    elsif v_a.statut = 'suspendue' then
      raise exception 'Le partenariat de cette agence est suspendu. Écrivez à Smart TRAVEL sur WhatsApp.' using errcode = '23505';
    end if;
    update public.tv_agences set
      nom = v_nom, pays = v_pays, ville = v_ville, quartier = v_quartier, responsable = v_responsable,
      telephone = v_tel, rccm = v_rccm, licence = v_licence, iata = v_iata, compagnies = v_compagnies,
      destinations = v_destinations, site = v_site, message = v_message, email = v_email, user_id = v_uid,
      statut = 'en_attente', motif = null, modifie_le = now()
    where id = v_a.id
    returning * into v_a;
  else
    insert into public.tv_agences (nom, pays, ville, quartier, responsable, telephone, email, rccm, licence, iata,
                                   compagnies, destinations, site, message, commission_pourcent, commission_fixe_fcfa, user_id)
    values (v_nom, v_pays, v_ville, v_quartier, v_responsable, v_tel, v_email, v_rccm, v_licence, v_iata,
            v_compagnies, v_destinations, v_site, v_message,
            least(greatest(public.tv_agences_reglage_nombre('agences_commission_pourcent'), 0), 50),
            least(greatest(public.tv_agences_reglage_nombre('agences_commission_fixe_fcfa'), 0), 1000000)::integer,
            v_uid)
    returning * into v_a;
  end if;
  return jsonb_build_object('id', v_a.id, 'nom', v_a.nom, 'statut', v_a.statut, 'email', v_a.email);
end;
$$;
revoke all on function public.tv_agence_inscrire(jsonb) from public, anon;
grant execute on function public.tv_agence_inscrire(jsonb) to authenticated;

-- ------------------------------------------------------------------ Public : demande de billet d'un voyageur
create or replace function public.tv_billet_demander(p jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_agence_txt text := coalesce(p ->> 'agence', '');
  v_agence public.tv_agences;
  v_nom text := public.tv_agences_texte(p, 'nom', 80);
  v_tel text := regexp_replace(coalesce(p ->> 'telephone', ''), '[^0-9+]', '', 'g');
  v_email text := lower(public.tv_agences_texte(p, 'email', 160));
  v_depart_pays text := upper(public.tv_agences_texte(p, 'depart_pays', 2));
  v_depart_ville text := public.tv_agences_texte(p, 'depart_ville', 80);
  v_destination text := public.tv_agences_texte(p, 'destination', 80);
  v_ville_arrivee text := public.tv_agences_texte(p, 'ville_arrivee', 80);
  v_aller date;
  v_retour date;
  v_passagers integer;
  v_message text := public.tv_agences_texte(p, 'message', 1000);
  v_ref text;
  v_d public.tv_agences_demandes;
begin
  if v_nom is null or char_length(regexp_replace(v_nom, '[^[:alpha:]]', '', 'g')) < 2 then
    raise exception 'Écrivez votre nom.' using errcode = '22023';
  end if;
  if v_tel !~ '^\+[0-9]{10,15}$' then
    raise exception 'Écrivez votre numéro WhatsApp avec l''indicatif du pays (exemple : +237 6 77 12 34 56).' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Adresse e-mail incorrecte : corrigez-la ou laissez la case vide.' using errcode = '22023';
  end if;
  if v_depart_pays is not null and v_depart_pays !~ '^[A-Z]{2}$' then
    v_depart_pays := null;
  end if;
  if v_depart_ville is null or char_length(v_depart_ville) < 2 then
    raise exception 'Écrivez la ville d''où vous partez.' using errcode = '22023';
  end if;
  if v_destination is null or char_length(v_destination) < 2 then
    raise exception 'Choisissez votre destination.' using errcode = '22023';
  end if;
  begin
    v_aller := nullif(p ->> 'date_depart', '')::date;
    v_retour := nullif(p ->> 'date_retour', '')::date;
  exception when others then
    raise exception 'Date incorrecte.' using errcode = '22023';
  end;
  if v_aller is not null and (v_aller < current_date or v_aller > current_date + 400) then
    raise exception 'La date de départ doit être entre aujourd''hui et les 13 prochains mois.' using errcode = '22023';
  end if;
  if v_retour is not null and (v_aller is null or v_retour < v_aller) then
    raise exception 'La date de retour doit venir après la date de départ.' using errcode = '22023';
  end if;
  v_passagers := coalesce(nullif(p ->> 'passagers', '')::integer, 1);
  if v_passagers < 1 or v_passagers > 9 then
    raise exception 'De 1 à 9 passagers par demande.' using errcode = '22023';
  end if;

  if v_agence_txt <> '' then
    if v_agence_txt !~ '^[0-9a-f-]{36}$' then
      raise exception 'Agence inconnue.' using errcode = '22023';
    end if;
    select * into v_agence from public.tv_agences a where a.id = v_agence_txt::uuid and a.statut = 'validee';
    if not found then
      raise exception 'Cette agence n''est plus disponible. Choisissez-en une autre.' using errcode = 'P0002';
    end if;
  end if;

  -- Garde-fous contre les envois en masse.
  if (select count(*) from public.tv_agences_demandes d where d.telephone = v_tel and d.cree_le > now() - interval '24 hours') >= 5 then
    raise exception 'Vous avez déjà envoyé plusieurs demandes aujourd''hui. L''agence vous répond sur WhatsApp.' using errcode = '54000';
  end if;
  if (select count(*) from public.tv_agences_demandes d where d.cree_le > now() - interval '1 hour') >= 300 then
    raise exception 'Trop de demandes en ce moment. Réessayez dans une heure.' using errcode = '54000';
  end if;

  loop
    v_ref := 'ST-' || (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::integer, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.tv_agences_demandes d where d.reference = v_ref);
  end loop;

  insert into public.tv_agences_demandes (reference, agence_id, user_id, nom, telephone, email, depart_pays, depart_ville,
                                          destination, ville_arrivee, date_depart, date_retour, passagers, message)
  values (v_ref, v_agence.id, auth.uid(), v_nom, v_tel, v_email, v_depart_pays, v_depart_ville,
          v_destination, v_ville_arrivee, v_aller, v_retour, v_passagers, v_message)
  returning * into v_d;

  return jsonb_build_object(
    'reference', v_d.reference,
    'agence', case when v_agence.id is null then null else jsonb_build_object('nom', v_agence.nom, 'ville', v_agence.ville, 'telephone', v_agence.telephone) end
  );
end;
$$;
revoke all on function public.tv_billet_demander(jsonb) from public;
grant execute on function public.tv_billet_demander(jsonb) to anon, authenticated;

-- ------------------------------------------------------------------ Espace agence (compte connecté, même e-mail)
create or replace function public.tv_agence_de_moi()
returns public.tv_agences
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
begin
  -- Seul le compte qui a fait l'inscription ouvre l'espace (l'adresse e-mail seule ne suffit pas :
  -- un compte peut être créé sans preuve sur l'entrée rapide).
  if auth.uid() is null then
    return null;
  end if;
  select * into v_a from public.tv_agences a where a.user_id = auth.uid() limit 1;
  return v_a;
end;
$$;
revoke all on function public.tv_agence_de_moi() from public, anon, authenticated;

create or replace function public.tv_agence_mon_espace()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Connectez-vous pour ouvrir votre espace agence.' using errcode = '28000';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid();
  v_a := public.tv_agence_de_moi();
  if v_a.id is null then
    return jsonb_build_object('email', v_email, 'agence', null);
  end if;
  return jsonb_build_object(
    'email', v_email,
    'agence', jsonb_build_object(
      'id', v_a.id, 'nom', v_a.nom, 'pays', v_a.pays, 'ville', v_a.ville, 'quartier', v_a.quartier,
      'responsable', v_a.responsable, 'telephone', v_a.telephone, 'email', v_a.email, 'statut', v_a.statut,
      'motif', v_a.motif, 'commission_pourcent', v_a.commission_pourcent, 'commission_fixe_fcfa', v_a.commission_fixe_fcfa,
      'cree_le', v_a.cree_le, 'valide_le', v_a.valide_le, 'iata', v_a.iata, 'compagnies', v_a.compagnies,
      'destinations', to_jsonb(v_a.destinations)
    ),
    'versement', (select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'agences_versement'),
    'demandes', coalesce((
      select jsonb_agg(to_jsonb(d) - 'agence_id' - 'user_id' - 'commission_note' order by d.cree_le desc)
      from (select * from public.tv_agences_demandes x where x.agence_id = v_a.id order by x.cree_le desc limit 300) d
    ), '[]'::jsonb),
    'totaux', (
      select jsonb_build_object(
        'demandes', count(*),
        'nouvelles', count(*) filter (where d.statut = 'nouvelle'),
        'billets', count(*) filter (where d.statut = 'billet_emis'),
        'ventes_fcfa', coalesce(sum(d.prix_fcfa) filter (where d.statut = 'billet_emis'), 0),
        'commission_due', coalesce(sum(d.commission_fcfa) filter (where d.statut = 'billet_emis' and d.commission_payee_le is null), 0),
        'commission_payee', coalesce(sum(d.commission_fcfa) filter (where d.statut = 'billet_emis' and d.commission_payee_le is not null), 0)
      )
      from public.tv_agences_demandes d where d.agence_id = v_a.id
    )
  );
end;
$$;
revoke all on function public.tv_agence_mon_espace() from public, anon;
grant execute on function public.tv_agence_mon_espace() to authenticated;

create or replace function public.tv_agence_demande_maj(p_id uuid, p_statut text, p_prix integer default null, p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
  v_d public.tv_agences_demandes;
begin
  if auth.uid() is null then
    raise exception 'Connectez-vous pour ouvrir votre espace agence.' using errcode = '28000';
  end if;
  v_a := public.tv_agence_de_moi();
  if v_a.id is null then
    raise exception 'Aucune agence n''est inscrite avec cette adresse e-mail.' using errcode = '42501';
  end if;
  if v_a.statut <> 'validee' then
    raise exception 'Votre agence doit être validée par Smart TRAVEL pour traiter des demandes.' using errcode = '42501';
  end if;
  select * into v_d from public.tv_agences_demandes d where d.id = p_id and d.agence_id = v_a.id for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if v_d.commission_payee_le is not null then
    raise exception 'La commission de cette vente est déjà réglée : écrivez à Smart TRAVEL pour la corriger.' using errcode = '42501';
  end if;
  if p_statut not in ('nouvelle', 'en_cours', 'billet_emis', 'annulee') then
    raise exception 'État inconnu.' using errcode = '22023';
  end if;
  if p_statut = 'billet_emis' then
    if p_prix is null or p_prix < 1 or p_prix > 50000000 then
      raise exception 'Écrivez le prix total payé pour le billet, en FCFA.' using errcode = '22023';
    end if;
    update public.tv_agences_demandes set
      statut = 'billet_emis', prix_fcfa = p_prix,
      commission_pourcent = v_a.commission_pourcent, commission_fixe_fcfa = v_a.commission_fixe_fcfa,
      commission_fcfa = public.tv_agences_commission(p_prix, v_a.commission_pourcent, v_a.commission_fixe_fcfa, v_d.passagers),
      billet_emis_le = coalesce(v_d.billet_emis_le, now()),
      note_agence = coalesce(nullif(left(btrim(coalesce(p_note, '')), 500), ''), v_d.note_agence),
      modifie_le = now()
    where id = v_d.id returning * into v_d;
  else
    update public.tv_agences_demandes set
      statut = p_statut, prix_fcfa = null, commission_pourcent = null, commission_fixe_fcfa = null, commission_fcfa = null,
      billet_emis_le = null,
      note_agence = coalesce(nullif(left(btrim(coalesce(p_note, '')), 500), ''), v_d.note_agence),
      modifie_le = now()
    where id = v_d.id returning * into v_d;
  end if;
  return to_jsonb(v_d) - 'agence_id' - 'user_id' - 'commission_note';
end;
$$;
revoke all on function public.tv_agence_demande_maj(uuid, text, integer, text) from public, anon;
grant execute on function public.tv_agence_demande_maj(uuid, text, integer, text) to authenticated;

-- ------------------------------------------------------------------ Administration
create or replace function public.tv_admin_agences()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return jsonb_build_object(
    'agences', coalesce((
      select jsonb_agg(to_jsonb(a) - 'user_id' || jsonb_build_object(
        'demandes', (select count(*) from public.tv_agences_demandes d where d.agence_id = a.id),
        'billets', (select count(*) from public.tv_agences_demandes d where d.agence_id = a.id and d.statut = 'billet_emis'),
        'ventes_fcfa', (select coalesce(sum(d.prix_fcfa), 0) from public.tv_agences_demandes d where d.agence_id = a.id and d.statut = 'billet_emis'),
        'commission_due', (select coalesce(sum(d.commission_fcfa), 0) from public.tv_agences_demandes d where d.agence_id = a.id and d.statut = 'billet_emis' and d.commission_payee_le is null),
        'commission_payee', (select coalesce(sum(d.commission_fcfa), 0) from public.tv_agences_demandes d where d.agence_id = a.id and d.statut = 'billet_emis' and d.commission_payee_le is not null)
      ) order by case a.statut when 'en_attente' then 0 when 'validee' then 1 when 'suspendue' then 2 else 3 end, a.cree_le desc)
      from public.tv_agences a
    ), '[]'::jsonb),
    'demandes', coalesce((
      select jsonb_agg(to_jsonb(d) - 'user_id' || jsonb_build_object('agence_nom', a.nom) order by d.cree_le desc)
      from (select * from public.tv_agences_demandes x order by x.cree_le desc limit 500) d
      left join public.tv_agences a on a.id = d.agence_id
    ), '[]'::jsonb),
    'totaux', (
      select jsonb_build_object(
        'demandes', count(*),
        'sans_agence', count(*) filter (where d.agence_id is null and d.statut <> 'annulee'),
        'billets', count(*) filter (where d.statut = 'billet_emis'),
        'ventes_fcfa', coalesce(sum(d.prix_fcfa) filter (where d.statut = 'billet_emis'), 0),
        'commission_due', coalesce(sum(d.commission_fcfa) filter (where d.statut = 'billet_emis' and d.commission_payee_le is null), 0),
        'commission_payee', coalesce(sum(d.commission_fcfa) filter (where d.statut = 'billet_emis' and d.commission_payee_le is not null), 0)
      )
      from public.tv_agences_demandes d
    ),
    'reglages', coalesce((
      select jsonb_agg(jsonb_build_object('cle', g.cle, 'valeur', g.valeur, 'note', g.note) order by g.cle)
      from public.tv_reglages g where g.cle like 'agences\_%'
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.tv_admin_agences() from public, anon;
grant execute on function public.tv_admin_agences() to authenticated;

create or replace function public.tv_admin_agence_statut(p_id uuid, p_statut text, p_motif text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
begin
  perform public.tv_admin_exiger();
  if p_statut not in ('en_attente', 'validee', 'refusee', 'suspendue') then
    raise exception 'État inconnu.' using errcode = '22023';
  end if;
  update public.tv_agences set
    statut = p_statut,
    motif = case when p_statut in ('refusee', 'suspendue') then nullif(left(btrim(coalesce(p_motif, '')), 500), '') else null end,
    valide_le = case when p_statut = 'validee' then coalesce(valide_le, now()) else valide_le end,
    modifie_le = now()
  where id = p_id returning * into v_a;
  if not found then
    raise exception 'Agence introuvable.' using errcode = 'P0002';
  end if;
  return to_jsonb(v_a) - 'user_id';
end;
$$;
revoke all on function public.tv_admin_agence_statut(uuid, text, text) from public, anon;
grant execute on function public.tv_admin_agence_statut(uuid, text, text) to authenticated;

create or replace function public.tv_admin_agence_commission(p_id uuid, p_pourcent numeric, p_fixe integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
begin
  perform public.tv_admin_exiger();
  if p_pourcent is null or p_pourcent < 0 or p_pourcent > 50 then
    raise exception 'Le taux doit être compris entre 0 et 50 %%.' using errcode = '22023';
  end if;
  if p_fixe is null or p_fixe < 0 or p_fixe > 1000000 then
    raise exception 'Le montant fixe doit être compris entre 0 et 1 000 000 FCFA.' using errcode = '22023';
  end if;
  update public.tv_agences set commission_pourcent = round(p_pourcent, 2), commission_fixe_fcfa = p_fixe, modifie_le = now()
  where id = p_id returning * into v_a;
  if not found then
    raise exception 'Agence introuvable.' using errcode = 'P0002';
  end if;
  return to_jsonb(v_a) - 'user_id';
end;
$$;
revoke all on function public.tv_admin_agence_commission(uuid, numeric, integer) from public, anon;
grant execute on function public.tv_admin_agence_commission(uuid, numeric, integer) to authenticated;

create or replace function public.tv_admin_demande_attribuer(p_id uuid, p_agence uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_d public.tv_agences_demandes;
begin
  perform public.tv_admin_exiger();
  if p_agence is not null and not exists (select 1 from public.tv_agences a where a.id = p_agence and a.statut = 'validee') then
    raise exception 'Choisissez une agence validée.' using errcode = '22023';
  end if;
  select * into v_d from public.tv_agences_demandes d where d.id = p_id for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if v_d.statut = 'billet_emis' then
    raise exception 'Le billet est déjà émis : la vente reste à l''agence qui l''a faite.' using errcode = '42501';
  end if;
  update public.tv_agences_demandes set agence_id = p_agence, statut = 'nouvelle', modifie_le = now()
  where id = p_id returning * into v_d;
  return to_jsonb(v_d) - 'user_id';
end;
$$;
revoke all on function public.tv_admin_demande_attribuer(uuid, uuid) from public, anon;
grant execute on function public.tv_admin_demande_attribuer(uuid, uuid) to authenticated;

create or replace function public.tv_admin_commission_payee(p_id uuid, p_payee boolean, p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_d public.tv_agences_demandes;
begin
  perform public.tv_admin_exiger();
  select * into v_d from public.tv_agences_demandes d where d.id = p_id for update;
  if not found then
    raise exception 'Demande introuvable.' using errcode = 'P0002';
  end if;
  if v_d.statut <> 'billet_emis' then
    raise exception 'Seul un billet émis porte une commission.' using errcode = '22023';
  end if;
  update public.tv_agences_demandes set
    commission_payee_le = case when p_payee then coalesce(commission_payee_le, now()) else null end,
    commission_note = case when p_payee then coalesce(nullif(left(btrim(coalesce(p_note, '')), 300), ''), commission_note) else null end,
    modifie_le = now()
  where id = p_id returning * into v_d;
  return to_jsonb(v_d) - 'user_id';
end;
$$;
revoke all on function public.tv_admin_commission_payee(uuid, boolean, text) from public, anon;
grant execute on function public.tv_admin_commission_payee(uuid, boolean, text) to authenticated;
