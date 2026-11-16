-- SMART TRAVEL : guides en lecture seule pendant l'essai, groupes WhatsApp d'entraide, parrainage. Décision de Frank du 16/11/2026 :
-- Numéro 013 dans le dossier (le 012 était déjà annoncé par la session emploi pour 012_tv_vitrines) ; appliquée en base sous le nom tv_012_guides_partage.
--   « pendant l'essai, le guide est ouvert mais en lecture seule, sans téléchargement ni capture : c'est réservé aux abonnés ;
--     un groupe WhatsApp d'entraide pour chaque destination, réservé à ceux qui ont payé 1 500 FCFA ;
--     si quelqu'un partage et que 50 personnes rejoignent, il débloque automatiquement la formule à 1 500 FCFA. »
-- Ce que la base tient :
--   * « payé » = tv_abonnements.complet_le dans le futur (formule Complet payée ou offerte par le parrainage) ; l'essai ne suffit pas ;
--   * le lien de chaque groupe est un réglage (Admin → Réglages), rendu seulement aux personnes qui ont payé et à l'administrateur ;
--   * un filleul compte s'il vient de créer son profil (7 jours au plus), avec un numéro WhatsApp différent de celui du parrain
--     et de ceux des autres filleuls du même parrain ; à chaque tranche de parrainage_seuil filleuls (50), le parrain reçoit
--     parrainage_jours (30) jours de formule Complet, comptés comme un paiement (même règle que tv_activer_paiement).
-- Aucune capture d'écran ne peut être interdite par un site sur un téléphone : l'écran le dit, met un filigrane au nom de la
-- personne et retire le téléchargement, la copie et l'impression pendant l'essai.

insert into public.tv_reglages (cle, valeur, note) values
  ('parrainage_seuil', '50', 'Parrainage : nombre de nouveaux inscrits (numéros WhatsApp différents) qui offrent la formule Complet au parrain.'),
  ('parrainage_jours', '30', 'Parrainage : jours de formule Complet offerts à chaque tranche atteinte.'),
  ('groupe_whatsapp_de', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Allemagne (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_ca', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Canada (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_fr', '""', 'Lien d''invitation du groupe WhatsApp d''entraide France (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_be', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Belgique (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_lu', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Luxembourg (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_it', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Italie (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_gb', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Royaume-Uni (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_au', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Australie (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_tr', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Turquie (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».'),
  ('groupe_whatsapp_cn', '""', 'Lien d''invitation du groupe WhatsApp d''entraide Chine (https://chat.whatsapp.com/…). Donné seulement aux personnes qui ont payé la formule Complet. Dans le groupe, activer « Approuver les nouveaux membres ».')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------- Parrainage
create table if not exists public.tv_parrains (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z2-9]{7}$'),
  cree_le timestamptz not null default now()
);

-- Le numéro du filleul est gardé pour compter une seule fois chaque personne ; le parrain ne le voit jamais.
create table if not exists public.tv_filleuls (
  filleul_id uuid primary key references auth.users (id) on delete cascade,
  parrain_id uuid not null references auth.users (id) on delete cascade,
  telephone text not null,
  cree_le timestamptz not null default now(),
  unique (parrain_id, telephone),
  check (filleul_id <> parrain_id)
);
create index if not exists tv_filleuls_parrain on public.tv_filleuls (parrain_id);

-- Chaque tranche atteinte n'est récompensée qu'une fois.
create table if not exists public.tv_parrainage_paliers (
  parrain_id uuid not null references auth.users (id) on delete cascade,
  palier integer not null check (palier >= 1),
  jours integer not null check (jours between 1 and 3650),
  accorde_le timestamptz not null default now(),
  primary key (parrain_id, palier)
);

alter table public.tv_parrains enable row level security;
alter table public.tv_filleuls enable row level security;
alter table public.tv_parrainage_paliers enable row level security;
revoke all on public.tv_parrains, public.tv_filleuls, public.tv_parrainage_paliers from anon, authenticated;
grant select on public.tv_parrains, public.tv_filleuls, public.tv_parrainage_paliers to authenticated;
drop policy if exists tv_parrains_lire on public.tv_parrains;
create policy tv_parrains_lire on public.tv_parrains for select to authenticated using (user_id = (select auth.uid()) or (select public.tv_est_admin()));
drop policy if exists tv_filleuls_admin on public.tv_filleuls;
create policy tv_filleuls_admin on public.tv_filleuls for select to authenticated using ((select public.tv_est_admin()));
drop policy if exists tv_parrainage_paliers_lire on public.tv_parrainage_paliers;
create policy tv_parrainage_paliers_lire on public.tv_parrainage_paliers for select to authenticated using (parrain_id = (select auth.uid()) or (select public.tv_est_admin()));

-- Vrai quand la personne a payé (ou reçu) la formule Complet et qu'elle court encore. L'essai ne compte pas.
create or replace function public.tv_complet_paye_de(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.tv_abonnements a where a.user_id = p_uid and a.complet_le > now());
$$;

-- Offre des jours de formule Complet, exactement comme un paiement de niveau 2 (voir tv_activer_paiement, migration 007).
create or replace function public.tv_parrainage_offrir(p_uid uuid, p_jours integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  debut timestamptz;
begin
  select greatest(now(), coalesce((select pr.essai_fin from public.tv_profils pr where pr.user_id = p_uid), now())) into debut;
  insert into public.tv_abonnements as x (user_id, expire_le, complet_le, formule_code, maj_le)
  values (p_uid, debut + make_interval(days => p_jours), debut + make_interval(days => p_jours), 'complet', now())
  on conflict (user_id) do update
     set expire_le = greatest(x.expire_le, debut) + make_interval(days => p_jours),
         complet_le = greatest(coalesce(x.complet_le, debut), debut) + make_interval(days => p_jours),
         formule_code = 'complet',
         maj_le = now();
end;
$$;

-- Le parrainage de la personne connectée : son code (créé la première fois), ses filleuls comptés, ses récompenses.
create or replace function public.tv_parrainage()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  v_code text;
  v_seuil integer := greatest(1, public.tv_lg_reglage('parrainage_seuil', 50));
  v_jours integer := greatest(1, public.tv_lg_reglage('parrainage_jours', 30));
  v_valides integer;
  v_paliers integer;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  essai integer := 0;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select code into v_code from public.tv_parrains where user_id = u;
  while v_code is null and essai < 20 loop
    essai := essai + 1;
    v_code := (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1), '') from generate_series(1, 7));
    begin
      insert into public.tv_parrains (user_id, code) values (u, v_code);
    exception when unique_violation then
      -- Code déjà pris par quelqu'un d'autre (ou ligne créée entre-temps) : on relit puis on retente.
      select code into v_code from public.tv_parrains where user_id = u;
    end;
  end loop;
  select count(*) into v_valides from public.tv_filleuls where parrain_id = u;
  select count(*) into v_paliers from public.tv_parrainage_paliers where parrain_id = u;
  return jsonb_build_object(
    'code', v_code,
    'valides', v_valides,
    'seuil', v_seuil,
    'jours', v_jours,
    'paliers', v_paliers,
    'prochain', v_seuil * (floor(v_valides::numeric / v_seuil)::integer + 1),
    'completPaye', public.tv_complet_paye_de(u),
    'completFin', (select a.complet_le from public.tv_abonnements a where a.user_id = u),
    'recompenses', coalesce((select jsonb_agg(jsonb_build_object('palier', p.palier, 'jours', p.jours, 'le', p.accorde_le) order by p.palier)
                               from public.tv_parrainage_paliers p where p.parrain_id = u), '[]'::jsonb)
  );
end;
$$;

-- Rattache la personne connectée (nouvel inscrit) au parrain du code. Rend { lie, raison }.
-- Raisons : code (inconnu), soi (son propre code), deja (déjà rattaché), profil (profil ou numéro pas encore là : réessayer),
--           ancien (compte de plus de 7 jours), numero (numéro déjà compté pour ce parrain, ou celui du parrain).
create or replace function public.tv_parrainage_lier(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  v_parrain uuid;
  pr public.tv_profils;
  v_tel_parrain text;
  v_seuil integer := greatest(1, public.tv_lg_reglage('parrainage_seuil', 50));
  v_jours integer := greatest(1, public.tv_lg_reglage('parrainage_jours', 30));
  v_valides integer;
  v_palier integer;
  v_offerts integer := 0;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select user_id into v_parrain from public.tv_parrains where code = upper(btrim(coalesce(p_code, '')));
  if v_parrain is null then
    return jsonb_build_object('lie', false, 'raison', 'code');
  end if;
  if v_parrain = u then
    return jsonb_build_object('lie', false, 'raison', 'soi');
  end if;
  if exists (select 1 from public.tv_filleuls where filleul_id = u) then
    return jsonb_build_object('lie', false, 'raison', 'deja');
  end if;
  select * into pr from public.tv_profils where user_id = u;
  if pr.user_id is null or coalesce(pr.telephone, '') !~ '^\+[1-9][0-9]{7,14}$' then
    return jsonb_build_object('lie', false, 'raison', 'profil');
  end if;
  if pr.cree_le < now() - interval '7 days' then
    return jsonb_build_object('lie', false, 'raison', 'ancien');
  end if;
  select telephone into v_tel_parrain from public.tv_profils where user_id = v_parrain;
  if v_tel_parrain is not distinct from pr.telephone then
    return jsonb_build_object('lie', false, 'raison', 'numero');
  end if;

  -- Une seule opération à la fois par parrain : deux inscriptions simultanées ne donnent pas deux fois la même tranche.
  perform 1 from public.tv_parrains where user_id = v_parrain for update;
  insert into public.tv_filleuls (filleul_id, parrain_id, telephone) values (u, v_parrain, pr.telephone)
  on conflict do nothing;
  if not found then
    return jsonb_build_object('lie', false, 'raison', 'numero');
  end if;

  select count(*) into v_valides from public.tv_filleuls where parrain_id = v_parrain;
  for v_palier in 1 .. floor(v_valides::numeric / v_seuil)::integer loop
    insert into public.tv_parrainage_paliers (parrain_id, palier, jours) values (v_parrain, v_palier, v_jours)
    on conflict do nothing;
    if found then
      perform public.tv_parrainage_offrir(v_parrain, v_jours);
      v_offerts := v_offerts + 1;
    end if;
  end loop;
  return jsonb_build_object('lie', true, 'raison', '', 'paliersOfferts', v_offerts);
end;
$$;

-- ---------------------------------------------------------------- Le guide : lecture seule pendant l'essai, groupe WhatsApp
create or replace function public.tv_guide(p_destination text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  d public.tv_destinations;
  v_depart text;
  v_ouvert boolean;
  v_admin boolean := public.tv_est_admin();
  v_paye boolean;
  v_lien text;
  v_parcours jsonb;
  v_etapes integer;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into d from public.tv_destinations where code = upper(coalesce(p_destination, '')) and actif;
  if d.code is null then
    raise exception 'Ce guide n''existe pas.' using errcode = '22023';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  v_depart := coalesce(pr.pays_depart, 'CM');
  v_ouvert := coalesce(public.tv_complet_de(u), false) or v_admin;
  v_paye := public.tv_complet_paye_de(u) or v_admin;
  select nullif(btrim(g.valeur #>> '{}'), '') into v_lien from public.tv_reglages g where g.cle = 'groupe_whatsapp_' || lower(d.code);

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'projet', p.projet,
             'nomVisa', p.nom_visa,
             'resume', p.resume,
             'departExact', p.depart = v_depart,
             'nbEtapes', (select count(*) from public.tv_etapes e where e.procedure_id = p.id)
           ) || case when v_ouvert then jsonb_build_object(
             'conditions', p.conditions,
             'preuveFonds', p.preuve_fonds,
             'fraisVisa', p.frais_visa,
             'autresFrais', p.autres_frais,
             'delai', p.delai,
             'testLangue', p.test_langue,
             'motifsRefus', p.motifs_refus,
             'conseils', p.conseils,
             'arnaques', p.arnaques,
             'sources', p.sources,
             'verifieLe', p.verifie_le,
             'etapes', coalesce((
               select jsonb_agg(jsonb_build_object('ordre', e.ordre, 'titre', e.titre, 'description', e.description,
                                                   'documents', e.documents, 'ou', e.ou, 'cout', e.cout) order by e.ordre)
                 from public.tv_etapes e where e.procedure_id = p.id), '[]'::jsonb)
           ) else '{}'::jsonb end
           order by array_position(array['ETUDES', 'TRAVAIL', 'LANGUE', 'TOURISME'], p.projet)), '[]'::jsonb),
         coalesce(sum((select count(*) from public.tv_etapes e where e.procedure_id = p.id)), 0)
    into v_parcours, v_etapes
    from (select distinct on (x.projet) x.*
            from public.tv_procedures x
           where x.destination = d.code and x.publie and x.depart in (v_depart, 'CM')
           order by x.projet, (x.depart = v_depart) desc) p;

  return jsonb_build_object(
    'ouvert', v_ouvert,
    -- Télécharger (PDF), copier et imprimer : seulement après paiement. Pendant l'essai, le guide se lit sur l'écran.
    'telechargement', v_paye,
    'acces', public.tv_acces_de(u),
    'formule', (select jsonb_build_object('code', f.code, 'nom', f.nom, 'prix', f.prix_fcfa, 'jours', f.jours)
                  from public.tv_formules f where f.code = 'complet' and f.actif),
    'groupe', jsonb_build_object('ouvert', v_paye, 'existe', v_lien is not null, 'lien', case when v_paye then v_lien end,
                                 'reglage', case when v_admin then 'groupe_whatsapp_' || lower(d.code) end),
    'parrainageSeuil', greatest(1, public.tv_lg_reglage('parrainage_seuil', 50)),
    'destination', jsonb_build_object('code', d.code, 'nom', d.nom, 'devise', d.devise, 'verifieLe', d.verifie_le),
    'depart', v_depart,
    'maDestination', pr.destination is not distinct from d.code,
    'monProjet', case when pr.destination is not distinct from d.code then pr.projet else null end,
    'parcours', v_parcours,
    'vol', (select jsonb_build_object('depuis', v.depuis, 'min', v.prix_min, 'max', v.prix_max, 'devise', v.devise,
                                      'note', v.note, 'source', v.source, 'compagnies', v.compagnies)
              from public.tv_vols v where v.destination = d.code and v.pays in (v_depart, 'CM')
             order by (v.pays = v_depart) desc limit 1),
    'installation', case when v_ouvert then coalesce(d.installation, '[]'::jsonb) else '[]'::jsonb end,
    'cv', case when v_ouvert then d.cv else null end,
    'portails', case when v_ouvert then coalesce(d.portails, '[]'::jsonb) else '[]'::jsonb end,
    'incertains', case when v_ouvert then coalesce(d.points_incertains, '[]'::jsonb) else '[]'::jsonb end,
    'savoir', case when v_ouvert then coalesce((
                select jsonb_agg(jsonb_build_object('type', s.type, 'texte', s.texte, 'livre', s.livre, 'projets', to_jsonb(s.projets))
                                 order by s.type, s.livre, s.ordre)
                  from public.tv_savoir s where s.destination = d.code and s.publie), '[]'::jsonb)
              else '[]'::jsonb end,
    'sommaire', jsonb_build_object(
      'parcours', jsonb_array_length(v_parcours),
      'etapes', v_etapes,
      'installation', jsonb_array_length(coalesce(d.installation, '[]'::jsonb)),
      'portails', jsonb_array_length(coalesce(d.portails, '[]'::jsonb)),
      'incertains', jsonb_array_length(coalesce(d.points_incertains, '[]'::jsonb)),
      'conseils', (select count(*) from public.tv_savoir s where s.destination = d.code and s.publie and s.type = 'conseil'),
      'erreurs', (select count(*) from public.tv_savoir s where s.destination = d.code and s.publie and s.type in ('erreur', 'arnaque'))
    )
  );
end;
$$;

-- ---------------------------------------------------------------- Droits
revoke all on function public.tv_complet_paye_de(uuid) from public, anon, authenticated;
revoke all on function public.tv_parrainage_offrir(uuid, integer) from public, anon, authenticated;
revoke all on function public.tv_parrainage() from public, anon;
grant execute on function public.tv_parrainage() to authenticated;
revoke all on function public.tv_parrainage_lier(text) from public, anon;
grant execute on function public.tv_parrainage_lier(text) to authenticated;
revoke all on function public.tv_guide(text) from public, anon;
grant execute on function public.tv_guide(text) to authenticated;
