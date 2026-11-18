-- Offres télétravail (destination = 'REMOTE') : visibles par tous, quel que soit leur pays d'arrivée.
-- Sources : Himalayas, Remotive, Jobicy (API publiques sans clé).

-- Modifier tv_offres_pour_moi : ajouter les offres REMOTE à côté de celles du pays choisi.
create or replace function public.tv_offres_pour_moi(p_limite integer default 40, p_genre text default 'emploi')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  e public.tv_emploi;
  complet boolean;
  visibles integer;
  lim integer := least(greatest(coalesce(p_limite, 40), 1), 80);
  g text := case when p_genre = 'formation' then 'formation' else 'emploi' end;
  total integer;
  liste jsonb;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  if not found then
    return jsonb_build_object('profil', false);
  end if;
  select * into e from public.tv_emploi where user_id = u;
  complet := public.tv_complet_de(u);
  if not complet then
    select (valeur #>> '{}')::integer into visibles from public.tv_reglages where cle = 'emploi_offres_expire';
    lim := least(lim, coalesce(visibles, 3));
  end if;

  select count(*), coalesce(jsonb_agg(x.ligne order by x.rang) filter (where x.rang <= lim), '[]'::jsonb)
    into total, liste
  from (
    select jsonb_build_object(
             'id', o.id, 'genre', o.genre, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url,
             'langue', o.langue, 'visa', o.visa, 'source', o.source, 'publieeLe', o.publiee_le,
             'nouvelle', o.cree_le > now() - interval '3 days',
             'gardee', coalesce(s.etat, '') = 'gardee',
             'candidature', (select c.id from public.tv_candidatures c where c.user_id = u and c.offre_id = o.id limit 1)
           ) as ligne,
           row_number() over (
             order by (coalesce(s.etat, '') = 'gardee') desc,
                      (o.destination = pr.destination) desc,
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') desc,
                      o.visa desc, o.publiee_le desc nulls last, o.cree_le desc
           ) as rang
    from public.tv_offres o
    left join public.tv_offres_suivi s on s.offre_id = o.id and s.user_id = u
    where (o.destination = pr.destination or o.destination = 'REMOTE') and o.active and o.genre = g
      and coalesce(s.etat, '') <> 'ecartee'
      and (
        exists (select 1 from unnest(coalesce(e.mots_n, '{}')) m where o.mots like '%' || m || '%' or m = any(o.cles))
        or (coalesce(cardinality(e.mots_n), 0) = 0 and pr.domaine <> '' and o.domaine = pr.domaine)
        or o.destination = 'REMOTE'
      )
  ) x;

  return jsonb_build_object(
    'profil', true, 'complet', complet, 'destination', pr.destination, 'domaine', pr.domaine,
    'metier', coalesce(e.metier, ''), 'sansDiplome', coalesce(e.sans_diplome, false),
    'motsCles', coalesce(to_jsonb(e.mots_cles), '[]'::jsonb),
    'alertes', coalesce(e.alertes, true), 'parEmail', coalesce(e.par_email, false),
    'total', coalesce(total, 0), 'offres', liste
  );
end;
$$;
