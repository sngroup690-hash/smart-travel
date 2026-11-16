-- SMART TRAVEL : un guide par destination, réservé à la formule Complet (1 500 FCFA). Décision de Frank du 16/11/2026.
-- Le guide rassemble ce que la base sait du pays, dans l'ordre d'un départ :
--   l'essentiel (les quatre parcours, le billet d'avion), avant le départ (visa, conditions, budget, délais, étapes),
--   à l'arrivée (installation), travailler (CV, sites d'emploi), erreurs et arnaques, conseils tirés des livres de Frank,
--   ce qui reste à vérifier, et toutes les sources avec leur date.
-- Règle : tout le guide pour qui a l'accès complet (public.tv_complet_de : formule Complet, ou essai en cours, comme
-- le reste du site) et pour l'administrateur. Sinon : le chapitre « L'essentiel » (déjà public dans le calculateur)
-- et le sommaire chiffré, pour donner envie.
-- Les colonnes installation et points_incertains de tv_destinations ne se lisent plus directement : seulement par le
-- guide, le relais (clé de service) et les fonctions de la base. Le site ne lisait que code, nom, devise, cv, portails.

-- La liste des guides : chaque destination, avec de quoi remplir sa carte.
create or replace function public.tv_guides()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  v_depart text;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  v_depart := coalesce(pr.pays_depart, 'CM');
  return jsonb_build_object(
    'ouvert', coalesce(public.tv_complet_de(u), false) or public.tv_est_admin(),
    'acces', public.tv_acces_de(u),
    'maDestination', pr.destination,
    'formule', (select jsonb_build_object('code', f.code, 'nom', f.nom, 'prix', f.prix_fcfa, 'jours', f.jours)
                  from public.tv_formules f where f.code = 'complet' and f.actif),
    'destinations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'code', d.code,
               'nom', d.nom,
               'verifieLe', d.verifie_le,
               'parcours', (select count(distinct p.projet) from public.tv_procedures p
                             where p.destination = d.code and p.publie and p.depart in (v_depart, 'CM')),
               'etapes', (select count(*) from public.tv_etapes e
                           join (select distinct on (x.projet) x.id from public.tv_procedures x
                                  where x.destination = d.code and x.publie and x.depart in (v_depart, 'CM')
                                  order by x.projet, (x.depart = v_depart) desc) p on p.id = e.procedure_id),
               'conseils', (select count(*) from public.tv_savoir s where s.destination = d.code and s.publie)
             ) order by (d.code is not distinct from pr.destination) desc, d.ordre, d.nom)
        from public.tv_destinations d
       where d.actif), '[]'::jsonb)
  );
end;
$$;

-- Le guide d'une destination. Fermé : seulement l'essentiel et le sommaire chiffré.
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
  v_ouvert := coalesce(public.tv_complet_de(u), false) or public.tv_est_admin();

  -- Un parcours par projet : celui du pays de départ de la personne s'il existe, sinon celui du Cameroun.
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
    'acces', public.tv_acces_de(u),
    'formule', (select jsonb_build_object('code', f.code, 'nom', f.nom, 'prix', f.prix_fcfa, 'jours', f.jours)
                  from public.tv_formules f where f.code = 'complet' and f.actif),
    'destination', jsonb_build_object('code', d.code, 'nom', d.nom, 'devise', d.devise, 'verifieLe', d.verifie_le),
    'depart', v_depart,
    'maDestination', pr.destination is not distinct from d.code,
    'monProjet', case when pr.destination is not distinct from d.code then pr.projet else null end,
    'parcours', v_parcours,
    -- Le billet d'avion est déjà public (calculateur) : il reste visible.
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
    -- Le sommaire chiffré se voit toujours : il dit ce que contient le guide.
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

revoke all on function public.tv_guides() from public, anon;
grant execute on function public.tv_guides() to authenticated;
revoke all on function public.tv_guide(text) from public, anon;
grant execute on function public.tv_guide(text) to authenticated;

-- Installation et points incertains : réservés au guide. Les autres colonnes restent lisibles comme avant.
revoke select on public.tv_destinations from anon, authenticated;
grant select (code, nom, devise, ordre, actif, cv, portails, verifie_le) on public.tv_destinations to anon, authenticated;
