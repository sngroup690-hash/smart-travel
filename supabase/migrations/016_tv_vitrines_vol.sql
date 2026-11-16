-- SMART TRAVEL : la liste publique des destinations donne aussi le prix d'appel du billet depuis le Cameroun
-- (tv_vols, estimation relevée sur un comparateur, déjà publique dans tv_vitrine_publique).
-- Sert à la « simulation de départ » animée et au tableau des opportunités de la page d'accueil.
-- (Numéro 016 : la 015 est celle du tunnel.) Même fonction que dans 012_tv_vitrines.sql, avec deux champs en plus : volMin et volDevise.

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
    'prudence', jsonb_array_length(coalesce(v.contenu -> 'prudence', '[]'::jsonb)),
    'volMin', (select vo.prix_min from public.tv_vols vo where vo.pays = 'CM' and vo.destination = d.code),
    'volDevise', (select vo.devise from public.tv_vols vo where vo.pays = 'CM' and vo.destination = d.code)
  ) order by d.ordre, d.nom), '[]'::jsonb)
  from public.tv_destinations d
  left join public.tv_vitrines v on v.code = d.code
  where d.actif;
$$;

revoke all on function public.tv_vitrines_publiques() from public;
grant execute on function public.tv_vitrines_publiques() to anon, authenticated;

-- Les offres d'emploi « à la une » de la page d'accueil : 2 par pays au plus, d'abord celles des employeurs
-- qui recrutent aussi à l'étranger, puis les plus récentes. Titre, employeur, lieu et pays seulement :
-- le lien pour postuler reste dans l'espace personnel (et dans les pages des destinations, déjà publiques).
create or replace function public.tv_offres_a_la_une(p_limite integer default 12)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(y.offre order by y.n), '[]'::jsonb)
  from (
    select jsonb_build_object('destination', x.destination, 'titre', x.titre, 'employeur', x.employeur, 'lieu', x.lieu, 'visa', x.visa, 'publieeLe', x.publiee_le) as offre,
           row_number() over (order by x.rang, x.visa desc, x.publiee_le desc nulls last, x.destination) as n
    from (
      select o.destination, o.titre, o.employeur, o.lieu, o.visa, o.publiee_le,
             row_number() over (partition by o.destination order by o.visa desc, o.publiee_le desc nulls last, o.cree_le desc) as rang
      from public.tv_offres o
      join public.tv_destinations d on d.code = o.destination and d.actif
      where o.active and o.genre = 'emploi' and length(coalesce(o.titre, '')) between 4 and 140
    ) x
    where x.rang <= 2
    order by n
    limit least(greatest(coalesce(p_limite, 12), 1), 24)
  ) y;
$$;

revoke all on function public.tv_offres_a_la_une(integer) from public;
grant execute on function public.tv_offres_a_la_une(integer) to anon, authenticated;
