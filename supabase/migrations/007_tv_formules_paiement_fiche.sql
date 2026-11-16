-- SMART TRAVEL : formules, paiement Mobile Money, fiche client et arrivée dans le Smart CRM (16/11/2026).
-- Décision de Frank : trois niveaux. « Gratuit » ; « Essentiel » à 1 000 FCFA par mois (feuille de route complète,
-- démarches locales, conseiller IA) ; « Complet » à 1 500 FCFA par mois (tout : en plus l'emploi, le CV et les langues).
-- L'essai de 7 jours donne tout. Le prix est dans la base (tv_formules.prix_fcfa) et se change sans toucher au code.
-- Va avec la migration 199_crm_smart_travel.sql du dépôt smart-book (source « Smart TRAVEL » du Smart CRM).

-- ---------------------------------------------------------------- 1. Formules
-- Les deux prix provisoires en euros (7,50 € et 18 €) n'ont jamais été validés ni vendus : aucun paiement, aucun abonnement.
delete from public.tv_formules f
 where f.code in ('mensuel', 'trimestriel')
   and not exists (select 1 from public.tv_paiements p where p.formule_code = f.code)
   and not exists (select 1 from public.tv_abonnements a where a.formule_code = f.code);

-- Un seul prix, en FCFA (le relais encaisse en FCFA). L'ancienne colonne en euros disparaît : deux prix pour une même
-- formule finiraient par se contredire.
alter table public.tv_formules drop column if exists prix_eur;
alter table public.tv_formules
  add column if not exists prix_fcfa integer not null check (prix_fcfa between 100 and 1000000),
  -- 1 = Essentiel (dossier et conseiller), 2 = Complet (tout).
  add column if not exists niveau smallint not null default 1 check (niveau in (1, 2));

insert into public.tv_formules (code, nom, prix_fcfa, jours, niveau, description, ordre) values
  ('essentiel', 'Essentiel', 1000, 30, 1, 'Votre dossier de départ, étape par étape, avec le conseiller IA.', 1),
  ('complet', 'Complet', 1500, 30, 2, 'Tout Smart TRAVEL : le dossier, l''emploi, le CV, les langues et le guide complet de chaque destination.', 2)
on conflict (code) do update
  set nom = excluded.nom, prix_fcfa = excluded.prix_fcfa, jours = excluded.jours, niveau = excluded.niveau,
      description = excluded.description, ordre = excluded.ordre, actif = true;

-- ---------------------------------------------------------------- 2. Abonnement à deux niveaux
-- expire_le  : fin de tout accès payant (au moins Essentiel).
-- complet_le : fin de la formule Complet. Toujours avant ou égale à expire_le.
alter table public.tv_abonnements add column if not exists complet_le timestamptz;

-- Le paiement garde le niveau acheté : l'activation ne dépend pas d'un changement de formule fait entre-temps.
alter table public.tv_paiements drop column if exists montant_eur;
alter table public.tv_paiements add column if not exists niveau smallint not null default 1 check (niveau in (1, 2));

-- Activation d'un paiement réussi : une seule fois, même si deux confirmations arrivent ensemble.
-- Chaque paiement ajoute ses jours, rien n'est perdu :
--   * Essentiel : la fin de l'accès recule de 30 jours ;
--   * Complet   : la fin de l'accès recule de 30 jours ET la formule Complet court 30 jours de plus, tout de suite.
-- Passer d'Essentiel à Complet : Complet commence aussitôt, les jours Essentiel déjà payés reprennent après.
-- Payer pendant l'essai : les jours payés commencent à la fin de l'essai (l'essai, qui ouvre déjà tout, n'est pas perdu).
create or replace function public.tv_activer_paiement(p_paiement uuid, p_transaction text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.tv_paiements;
  a public.tv_abonnements;
  debut timestamptz;
begin
  update public.tv_paiements
     set statut = 'reussi', transaction_id = coalesce(p_transaction, transaction_id), maj_le = now()
   where id = p_paiement and statut <> 'reussi'
  returning * into p;
  if not found then
    return jsonb_build_object('deja', true);
  end if;
  -- Point de départ des jours payés : maintenant, ou la fin de l'essai s'il court encore.
  select greatest(now(), coalesce((select pr.essai_fin from public.tv_profils pr where pr.user_id = p.utilisateur_id), now())) into debut;
  insert into public.tv_abonnements as x (user_id, expire_le, complet_le, formule_code, maj_le)
  values (p.utilisateur_id, debut + make_interval(days => p.jours),
          case when p.niveau >= 2 then debut + make_interval(days => p.jours) end, p.formule_code, now())
  on conflict (user_id) do update
     set expire_le = greatest(x.expire_le, debut) + make_interval(days => p.jours),
         complet_le = case when p.niveau >= 2 then greatest(coalesce(x.complet_le, debut), debut) + make_interval(days => p.jours)
                           else x.complet_le end,
         formule_code = excluded.formule_code,
         maj_le = now()
  returning * into a;
  -- La fiche du Smart CRM passe à « abonné » ; une panne du CRM n'empêche jamais l'activation.
  begin
    perform public.tv_crm_fiche(p.utilisateur_id);
  exception when others then
    raise warning 'tv_activer_paiement : fiche CRM non mise à jour (%)', sqlerrm;
  end;
  return jsonb_build_object('deja', false, 'utilisateur', p.utilisateur_id, 'formule', p.formule_code, 'niveau', p.niveau,
                            'montant', p.montant_fcfa, 'telephone', p.telephone, 'fin', a.expire_le, 'complet_fin', a.complet_le);
end;
$$;

-- ---------------------------------------------------------------- 3. Accès
-- tv_acces_de (ACTIF pour toute formule payante, ESSAI, sinon EXPIRE) ne change pas.
-- Droit à tout (emploi, CV, langues) : formule Complet en cours, ou essai en cours.
create or replace function public.tv_complet_de(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.tv_abonnements a where a.user_id = p_uid and a.complet_le > now())
      or exists (select 1 from public.tv_profils p where p.user_id = p_uid and p.essai_fin > now());
$$;

-- Où en est la personne connectée : sert à l'écran Abonnement. niveau : 0 = aucune formule, 1 = Essentiel, 2 = Complet.
create or replace function public.tv_mon_abonnement()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'acces', public.tv_acces_de(u.id),
    'complet', public.tv_complet_de(u.id),
    'niveau', case when a.complet_le > now() then 2 when a.expire_le > now() then 1 else 0 end,
    'essai_fin', p.essai_fin,
    'expire_le', a.expire_le,
    'complet_le', a.complet_le)
  from (select (select auth.uid()) as id) u
  left join public.tv_profils p on p.user_id = u.id
  left join public.tv_abonnements a on a.user_id = u.id
  where u.id is not null;
$$;

-- Ce qui est vendu et ce qui reste gratuit, pour l'écran Abonnement : les formules et les réglages utiles, sans rien d'autre.
create or replace function public.tv_offre()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'formules', coalesce((
      select jsonb_agg(jsonb_build_object('code', f.code, 'nom', f.nom, 'prix_fcfa', f.prix_fcfa, 'jours', f.jours,
                                          'niveau', f.niveau, 'description', f.description) order by f.ordre, f.prix_fcfa)
        from public.tv_formules f where f.actif), '[]'::jsonb),
    'reglages', coalesce((
      select jsonb_object_agg(r.cle, r.valeur) from public.tv_reglages r
       where r.cle in ('jours_essai', 'etapes_gratuites', 'conseiller_jour', 'conseiller_jour_expire', 'emploi_offres_expire',
                       'langues_entrainement_jour', 'langues_examens_expire')), '{}'::jsonb));
$$;

-- ---------------------------------------------------------------- 4. Fiche client : nom et numéro WhatsApp obligatoires
-- À la création du profil, et à chaque fois que l'un des deux change. Un ancien profil sans numéro reste lisible :
-- le site lui demande le numéro avant de continuer.
create or replace function public.tv_profils_fiche()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.nom := btrim(regexp_replace(coalesce(new.nom, ''), '\s+', ' ', 'g'));
  new.telephone := regexp_replace(coalesce(new.telephone, ''), '[^0-9+]', '', 'g');
  if tg_op = 'INSERT' or new.nom is distinct from old.nom or new.telephone is distinct from old.telephone then
    if char_length(new.nom) < 2 then
      raise exception 'Indiquez votre nom.' using errcode = '23514';
    end if;
    if new.telephone !~ '^\+[1-9][0-9]{7,14}$' then
      raise exception 'Indiquez votre numéro WhatsApp avec l''indicatif du pays (exemple : +237 6 77 12 34 56).' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tv_profils_fiche on public.tv_profils;
create trigger tv_profils_fiche before insert or update on public.tv_profils
  for each row execute function public.tv_profils_fiche();

-- ---------------------------------------------------------------- 5. Arrivée dans le Smart CRM
-- Chaque inscrit devient un contact du Smart CRM (source « Smart TRAVEL ») avec nom, numéro, e-mail, pays de départ,
-- destination et projet, et une tâche de relance à J+4. Aucun message n'est envoyé d'ici : c'est une tâche pour l'équipe.
-- Après un paiement, la fiche passe à « abonné » avec la date de fin (le CRM pose alors ses rappels de renouvellement).
create or replace function public.tv_crm_fiche(p_uid uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  pr public.tv_profils;
  ab public.tv_abonnements;
  em text;
  paye_le timestamptz;
  dossier uuid;
  contact_id uuid;
  projet text;
  depart text;
  arrivee text;
  resume text;
  fiche text;
begin
  select * into pr from public.tv_profils where user_id = p_uid;
  if not found then return null; end if;
  select lower(u.email) into em from auth.users u where u.id = p_uid;
  if em is null then return null; end if;
  -- Les administrateurs ne sont pas des prospects (même règle que crm_synchroniser).
  if exists (select 1 from public.profils x where x.id = p_uid and x.role = 'admin') then return null; end if;

  select * into ab from public.tv_abonnements where user_id = p_uid;
  select min(maj_le) into paye_le from public.tv_paiements where utilisateur_id = p_uid and statut = 'reussi';

  dossier := public.crm_enregistrer(em, nullif(pr.nom, ''), nullif(pr.telephone, ''),
    case when paye_le is null then 'prospect' else 'abonne' end, 'Smart TRAVEL',
    coalesce(paye_le, pr.cree_le), case when paye_le is null then null else ab.expire_le end);
  if dossier is null then return null; end if;

  select k.id into contact_id from public.sg_crm_contacts k where k.client = dossier or lower(k.email) = em order by k.cree_le limit 1;
  if contact_id is null then return dossier; end if;

  projet := case pr.projet when 'ETUDES' then 'Études' when 'TRAVAIL' then 'Travail' when 'LANGUE' then 'Séjour linguistique' else 'Tourisme ou affaires' end;
  depart := case pr.pays_depart
    when 'CM' then 'Cameroun' when 'CI' then 'Côte d''Ivoire' when 'SN' then 'Sénégal' when 'CD' then 'RD Congo' when 'BJ' then 'Bénin'
    when 'TG' then 'Togo' when 'ML' then 'Mali' when 'BF' then 'Burkina Faso' when 'GN' then 'Guinée' when 'GA' then 'Gabon'
    when 'CG' then 'Congo' when 'TD' then 'Tchad' when 'NE' then 'Niger' when 'CF' then 'Centrafrique' else pr.pays_depart end;
  depart := concat_ws(', ', nullif(pr.ville_depart, ''), depart);
  select coalesce((select d.nom from public.tv_destinations d where d.code = pr.destination), pr.destination) into arrivee;
  resume := format('Smart TRAVEL : %s, %s → %s', projet, depart, arrivee);
  fiche := format('Fiche Smart TRAVEL. Projet : %s. Départ : %s. Destination : %s. Diplôme : %s%s. Langues : %s. Passeport : %s. WhatsApp : %s.',
    projet, depart, arrivee,
    case pr.diplome when 'AUCUN' then 'aucun' when 'BEPC' then 'BEPC' when 'BAC' then 'baccalauréat' when 'CERTIFICAT_PRO' then 'certificat professionnel'
                    when 'LICENCE' then 'licence' when 'MASTER' then 'master' else 'doctorat' end,
    case when pr.domaine <> '' then ' (' || pr.domaine || ')' else '' end,
    coalesce(nullif((select string_agg(l, ', ') from jsonb_array_elements_text(pr.langues) l), ''), 'non renseignées'),
    case when pr.passeport then 'oui' else 'pas encore' end,
    coalesce(nullif(pr.telephone, ''), 'non renseigné'));

  -- Le contact porte le projet ; le nom tiré de l'e-mail est remplacé par le vrai nom.
  update public.sg_crm_contacts k set
    nom = case when char_length(pr.nom) >= 2 and k.nom = split_part(em, '@', 1) then left(pr.nom, 160) else k.nom end,
    ville = coalesce(nullif(k.ville, ''), nullif(pr.ville_depart, '')),
    interet = case when coalesce(k.interet, '') = '' or k.interet like 'Smart TRAVEL : %' then left(resume, 300) else k.interet end,
    maj_le = now()
  where k.id = contact_id;

  -- La fiche complète, notée une fois (et de nouveau seulement si elle change).
  if not exists (select 1 from public.sg_crm_activites a where a.contact = contact_id and a.texte = left(fiche, 4000)) then
    insert into public.sg_crm_activites (contact, type, texte) values (contact_id, 'note', left(fiche, 4000));
  end if;

  if paye_le is null then
    -- Relance à J+4, soit trois jours avant la fin de l'essai. Posée une seule fois ; son texte suit la fiche tant qu'elle n'est pas faite.
    if pr.cree_le > now() - interval '30 days' then
      insert into public.sg_crm_taches (contact, type, echeance, note, auto_cle, responsable, cree_par)
      values (contact_id, 'relance', (greatest((pr.cree_le + interval '4 days')::date, current_date))::timestamptz + interval '9 hours', 'Smart TRAVEL', 'travel_j4', null, null)
      on conflict do nothing;
    end if;
    update public.sg_crm_taches t set note = left(format(
        'Accompagner : inscrit sur Smart TRAVEL le %s, essai gratuit jusqu''au %s. %s. WhatsApp : %s. Lui demander où il en est dans son dossier et ce qui le bloque, l''aider, puis rappeler la fin de l''essai et les formules Essentiel et Complet.',
        to_char(pr.cree_le, 'DD/MM/YYYY'), to_char(pr.essai_fin, 'DD/MM/YYYY'), resume, coalesce(nullif(pr.telephone, ''), 'non renseigné')), 500)
     where t.contact = contact_id and t.auto_cle = 'travel_j4' and t.faite_le is null;
  else
    -- Abonné : la relance de l'essai n'a plus lieu d'être.
    delete from public.sg_crm_taches t where t.contact = contact_id and t.auto_cle = 'travel_j4' and t.faite_le is null;
  end if;

  return dossier;
end;
$$;

-- Après la création du profil, ou quand la fiche change : le Smart CRM suit. Une panne du CRM ne bloque jamais le profil.
create or replace function public.tv_profils_crm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or (new.nom, new.telephone, new.projet, new.pays_depart, new.ville_depart, new.destination, new.diplome, new.domaine, new.langues, new.passeport)
        is distinct from
        (old.nom, old.telephone, old.projet, old.pays_depart, old.ville_depart, old.destination, old.diplome, old.domaine, old.langues, old.passeport) then
    begin
      perform public.tv_crm_fiche(new.user_id);
    exception when others then
      raise warning 'tv_profils_crm : fiche CRM non mise à jour (%)', sqlerrm;
    end;
  end if;
  return null;
end;
$$;

drop trigger if exists tv_profils_crm on public.tv_profils;
create trigger tv_profils_crm after insert or update on public.tv_profils
  for each row execute function public.tv_profils_crm();

-- ---------------------------------------------------------------- 6. Droits
revoke all on function public.tv_activer_paiement(uuid, text) from public, anon, authenticated;
grant execute on function public.tv_activer_paiement(uuid, text) to service_role;
revoke all on function public.tv_complet_de(uuid) from public, anon, authenticated;
grant execute on function public.tv_complet_de(uuid) to service_role;
revoke all on function public.tv_mon_abonnement() from public, anon;
grant execute on function public.tv_mon_abonnement() to authenticated;
revoke all on function public.tv_offre() from public;
grant execute on function public.tv_offre() to anon, authenticated;
revoke all on function public.tv_profils_fiche() from public, anon, authenticated;
revoke all on function public.tv_profils_crm() from public, anon, authenticated;
revoke all on function public.tv_crm_fiche(uuid) from public, anon, authenticated;
grant execute on function public.tv_crm_fiche(uuid) to service_role;
