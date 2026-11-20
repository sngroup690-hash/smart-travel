-- SMART TRAVEL (Frank, 20/11/2026) : « voir tous les paiements échoués pour les relancer, tous les paiements
-- réussis pour leur écrire aussi : une vraie partie tableau de bord dans l'admin ».
-- Page /admin/paiements : une ligne par paiement (tv_paiements), avec la personne, la formule, le montant, le moyen,
-- l'état lisible et la raison probable d'un échec. Lecture seule : rien n'est modifié ni envoyé.
--
-- États affichés (calculés, la table garde ses 3 statuts) :
--   reussi     : payé et activé ;
--   echoue     : refusé par l'opérateur, ou demande qui n'a pas pu partir ;
--   abandonne  : resté « en cours » sans nouvelle depuis plus de 15 minutes (le téléphone ne l'a jamais validé) ;
--   en_attente : lancé il y a moins de 15 minutes, le client est peut-être en train de valider.
-- « a_relancer » = échoués + abandonnés de personnes qui n'ont PAS payé ensuite.

create or replace function public.tv_admin_paiements(
  p_etat text default '',
  p_recherche text default '',
  p_du date default null,
  p_au date default null,
  p_operateur text default '',
  p_limite integer default 50,
  p_decalage integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := lower(btrim(coalesce(p_recherche, '')));
  qn text := regexp_replace(coalesce(p_recherche, ''), '[^0-9]', '', 'g');
  lim integer := least(greatest(coalesce(p_limite, 50), 1), 500);
  dec integer := greatest(coalesce(p_decalage, 0), 0);
  aujourdhui date := (now() at time zone 'Africa/Douala')::date;
  debut_semaine date := date_trunc('week', (now() at time zone 'Africa/Douala'))::date;
  debut_mois date := date_trunc('month', (now() at time zone 'Africa/Douala'))::date;
  res jsonb;
begin
  perform public.tv_admin_exiger();

  with base as (
    select p.id, p.utilisateur_id, p.formule_code, p.montant_fcfa, p.jours, p.niveau, p.operateur,
           btrim(coalesce(p.telephone, '')) as telephone_paiement,
           p.transaction_id, p.cree_le, p.maj_le, p.statut,
           (p.cree_le at time zone 'Africa/Douala')::date as jour,
           case
             when p.statut = 'reussi' then 'reussi'
             when p.statut = 'echoue' then 'echoue'
             when p.maj_le < now() - interval '15 minutes' then 'abandonne'
             else 'en_attente'
           end as etat,
           coalesce(f.nom, p.formule_code) as formule,
           coalesce(pr.nom, u.raw_user_meta_data ->> 'nom', '') as nom,
           u.email::text as email,
           btrim(coalesce(pr.telephone, '')) as telephone,
           btrim(coalesce(sb.telephone, u.raw_user_meta_data ->> 'telephone', '')) as telephone_compte,
           pr.pays_depart, pr.destination, pr.projet
      from public.tv_paiements p
      left join public.tv_formules f on f.code = p.formule_code
      left join auth.users u on u.id = p.utilisateur_id
      left join public.tv_profils pr on pr.user_id = p.utilisateur_id
      left join public.profils sb on sb.id = p.utilisateur_id
  ), enrichi as (
    select b.*,
           case
             when b.etat = 'echoue' and b.operateur = 'carte' and b.transaction_id is null then 'Le paiement par carte n''a pas pu démarrer.'
             when b.etat = 'echoue' and b.transaction_id is null then 'La demande n''est pas partie chez l''opérateur (numéro refusé, service de paiement indisponible).'
             when b.etat = 'echoue' then 'Refusé ou annulé sur le téléphone (solde insuffisant, code non saisi ou délai dépassé).'
             when b.etat = 'abandonne' and b.transaction_id is null then 'La demande n''a jamais été envoyée à l''opérateur.'
             when b.etat = 'abandonne' then 'Demande envoyée au téléphone, jamais validée.'
             else ''
           end as motif,
           exists (
             select 1 from public.tv_paiements r
              where r.utilisateur_id = b.utilisateur_id and r.statut = 'reussi' and r.cree_le > b.cree_le
           ) as paye_ensuite
      from base b
  ), filtre_commun as (
    select e.* from enrichi e
     where (p_du is null or e.jour >= p_du)
       and (p_au is null or e.jour <= p_au)
       and (coalesce(p_operateur, '') = '' or e.operateur = p_operateur)
       and (q = ''
            or position(q in lower(e.nom)) > 0
            or position(q in lower(coalesce(e.email, ''))) > 0
            or position(q in lower(e.formule)) > 0
            or position(q in lower(coalesce(e.transaction_id, ''))) > 0
            or (length(qn) >= 3 and position(qn in regexp_replace(e.telephone_paiement || ' ' || e.telephone || ' ' || e.telephone_compte, '[^0-9]', '', 'g')) > 0))
  ), filtre as (
    select c.* from filtre_commun c
     where coalesce(p_etat, '') = ''
        or c.etat = p_etat
        or (p_etat = 'a_relancer' and c.etat in ('echoue', 'abandonne') and not c.paye_ensuite)
  ), page as (
    select f.* from filtre f order by f.cree_le desc, f.id limit lim offset dec
  )
  select jsonb_build_object(
    'total', (select count(*) from filtre),
    'limite', lim,
    'decalage', dec,
    -- Nombre de lignes par onglet, avec les mêmes recherche, dates et moyen.
    'onglets', (
      select jsonb_build_object(
        'tous', count(*),
        'reussi', count(*) filter (where c.etat = 'reussi'),
        'echoue', count(*) filter (where c.etat = 'echoue'),
        'abandonne', count(*) filter (where c.etat = 'abandonne'),
        'en_attente', count(*) filter (where c.etat = 'en_attente'),
        'a_relancer', count(*) filter (where c.etat in ('echoue', 'abandonne') and not c.paye_ensuite),
        'montant_reussi', coalesce(sum(c.montant_fcfa) filter (where c.etat = 'reussi'), 0)
      ) from filtre_commun c
    ),
    -- Totaux du jour, de la semaine (depuis lundi) et du mois, heure de Douala, sans tenir compte des filtres.
    'periodes', (
      select jsonb_object_agg(x.periode, x.chiffres)
        from (
          select per.periode, jsonb_build_object(
                   'montant', coalesce(sum(e.montant_fcfa) filter (where e.etat = 'reussi'), 0),
                   'reussis', count(*) filter (where e.etat = 'reussi'),
                   'echoues', count(*) filter (where e.etat = 'echoue'),
                   'abandonnes', count(*) filter (where e.etat = 'abandonne'),
                   'clients', count(distinct e.utilisateur_id) filter (where e.etat = 'reussi')
                 ) as chiffres
            from (values ('jour', aujourdhui), ('semaine', debut_semaine), ('mois', debut_mois)) as per(periode, debut)
            left join enrichi e on e.jour >= per.debut
           group by per.periode
        ) x
    ),
    'operateurs', coalesce((select jsonb_agg(distinct e.operateur order by e.operateur) from enrichi e where e.operateur <> ''), '[]'::jsonb),
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', g.id,
          'user_id', g.utilisateur_id,
          'nom', g.nom,
          'email', g.email,
          'telephone_paiement', g.telephone_paiement,
          'telephone', g.telephone,
          'telephone_compte', g.telephone_compte,
          'pays_depart', g.pays_depart,
          'destination', g.destination,
          'projet', g.projet,
          'formule_code', g.formule_code,
          'formule', g.formule,
          'niveau', g.niveau,
          'jours', g.jours,
          'montant_fcfa', g.montant_fcfa,
          'operateur', g.operateur,
          'transaction_id', g.transaction_id,
          'etat', g.etat,
          'motif', g.motif,
          'paye_ensuite', g.paye_ensuite,
          'cree_le', g.cree_le,
          'maj_le', g.maj_le,
          'derniere_relance', (select max(rl.cree_le) from public.tv_relances rl where rl.user_id = g.utilisateur_id)
        ) order by g.cree_le desc, g.id)
      from page g
    ), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;

revoke all on function public.tv_admin_paiements(text, text, date, date, text, integer, integer) from public, anon;
grant execute on function public.tv_admin_paiements(text, text, date, date, text, integer, integer) to authenticated;

-- Messages WhatsApp prêts (modifiables dans Admin → Réglages, groupe « Messages de relance WhatsApp »).
insert into public.tv_reglages (cle, valeur, note) values
  ('relance_paiement_echoue', to_jsonb('Bonjour {prenom}, c''est Frank Simo de Smart TRAVEL. J''ai vu que votre paiement de {montant} pour la formule {formule} n''est pas passé. Ça arrive souvent (solde, code de validation, réseau). Vous pouvez réessayer ici en une minute : https://travel.smartbookcm.com/abonnement. Si quelque chose bloque, dites-le-moi ici, je vous aide.'::text),
   'Message ouvert par « Relancer » sur un paiement échoué ou abandonné (Admin → Paiements). Mots remplacés : {prenom}, {formule}, {montant}, {destination}.'),
  ('relance_paiement_reussi', to_jsonb('Bonjour {prenom}, c''est Frank Simo de Smart TRAVEL. Merci, votre paiement de {montant} pour la formule {formule} est bien reçu. Tout est ouvert dans votre espace : https://travel.smartbookcm.com/parcours. Si vous avez une question sur votre projet pour {destination}, écrivez-moi ici.'::text),
   'Message ouvert par « Écrire » sur un paiement réussi (Admin → Paiements). Mots remplacés : {prenom}, {formule}, {montant}, {destination}.')
on conflict (cle) do nothing;
