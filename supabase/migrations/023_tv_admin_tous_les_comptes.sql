-- SMART TRAVEL (Frank, 17/11/2026 au soir) : « des gens sont dans le groupe mais l'admin ne montre que 4 inscrits ».
-- Cause : l'admin comptait une personne seulement quand elle avait rempli le questionnaire (ligne de tv_profils).
-- Le tunnel crée le compte (nom, e-mail, numéro WhatsApp) AVANT le questionnaire : au 17/11, 47 comptes Smart TRAVEL
-- en 5 jours, dont 4 avec questionnaire. Maintenant un inscrit = un compte Smart TRAVEL (créé par le site, ou avec fiche).

-- 1. Les comptes Smart TRAVEL : questionnaire rempli, ou compte créé par le site (source « smarttravel »).
create or replace function public.tv_comptes_travel()
returns table (user_id uuid, cree_le timestamptz, telephone text, questionnaire boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id,
         coalesce(p.cree_le, u.created_at),
         coalesce(nullif(btrim(p.telephone), ''), btrim(coalesce(u.raw_user_meta_data ->> 'telephone', '')), ''),
         p.user_id is not null
    from auth.users u
    left join public.tv_profils p on p.user_id = u.id
   where p.user_id is not null or u.raw_user_meta_data ->> 'source' = 'smarttravel';
$$;
revoke all on function public.tv_comptes_travel() from public, anon, authenticated;

-- 2. Vue d'ensemble : les blocs « inscrits » et « par jour » lisent tous les comptes (+ combien ont rempli le questionnaire).
do $$
declare
  d text := pg_get_functiondef('public.tv_admin_vue()'::regprocedure);
  n text;
begin
  n := replace(d,
    $a$'sans_telephone', count(*) filter (where btrim(pr.telephone) = '' and btrim(coalesce(sb.telephone, '')) = '')
    ) into m
    from public.tv_profils pr left join public.profils sb on sb.id = pr.user_id;$a$,
    $b$'sans_telephone', count(*) filter (where btrim(pr.telephone) = '' and btrim(coalesce(sb.telephone, '')) = ''),
      'questionnaire', count(*) filter (where pr.questionnaire)
    ) into m
    from public.tv_comptes_travel() pr left join public.profils sb on sb.id = pr.user_id;$b$);
  n := replace(n,
    $a$from public.tv_profils pr where pr.cree_le >= now() - interval '32 days' group by 1$a$,
    $b$from public.tv_comptes_travel() pr where pr.cree_le >= now() - interval '32 days' group by 1$b$);
  if n = d or position('tv_comptes_travel()' in n) = 0 then
    raise exception 'tv_admin_vue : texte attendu introuvable, rien changé';
  end if;
  execute n;
end $$;

-- 3. Fiche d'une personne : un compte sans questionnaire s'ouvre aussi (profil = nom et numéro du compte).
do $$
declare
  d text := pg_get_functiondef('public.tv_admin_client(uuid)'::regprocedure);
  n text;
begin
  n := replace(d,
    $a$  if not found then
    raise exception 'Personne introuvable.' using errcode = 'P0002';
  end if;

  r := jsonb_build_object('id', pr.user_id, 'profil', to_jsonb(pr), 'acces', public.tv_acces_de(pr.user_id));$a$,
    $b$  if not found then
    if not exists (select 1 from public.tv_comptes_travel() c where c.user_id = p_user) then
      raise exception 'Personne introuvable.' using errcode = 'P0002';
    end if;
    select (to_jsonb(pr) - 'user_id') || jsonb_build_object('user_id', u.id, 'nom', coalesce(u.raw_user_meta_data ->> 'nom', ''),
             'telephone', coalesce(u.raw_user_meta_data ->> 'telephone', ''), 'cree_le', u.created_at, 'questionnaire', false)
      into m from auth.users u where u.id = p_user;
    r := jsonb_build_object('id', p_user, 'profil', m, 'acces', public.tv_acces_de(p_user));
  else
    r := jsonb_build_object('id', pr.user_id, 'profil', to_jsonb(pr) || jsonb_build_object('questionnaire', true), 'acces', public.tv_acces_de(pr.user_id));
  end if;$b$);
  if n = d then
    raise exception 'tv_admin_client : texte attendu introuvable, rien changé';
  end if;
  execute n;
end $$;

-- 4. Liste des clients : tous les comptes Smart TRAVEL, questionnaire rempli ou non.
create or replace function public.tv_admin_clients(
  p_recherche text default '',
  p_depart text default '',
  p_destination text default '',
  p_projet text default '',
  p_acces text default '',
  p_sans_tel boolean default false,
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
  res jsonb;
begin
  perform public.tv_admin_exiger();

  with base as (
    select c.user_id,
           coalesce(pr.nom, u.raw_user_meta_data ->> 'nom', '') as nom,
           c.telephone,
           pr.pays_depart, coalesce(pr.ville_depart, '') as ville_depart, pr.destination, pr.projet, pr.essai_fin,
           c.cree_le, c.questionnaire,
           u.email::text as email,
           btrim(coalesce(sb.telephone, '')) as telephone_compte,
           public.tv_acces_de(c.user_id) as acces,
           ab.expire_le as abonnement_fin,
           fo.f ->> 'nom' as formule,
           (fo.f ->> 'niveau')::integer as niveau
      from public.tv_comptes_travel() c
      join auth.users u on u.id = c.user_id
      left join public.tv_profils pr on pr.user_id = c.user_id
      left join public.profils sb on sb.id = c.user_id
      left join public.tv_abonnements ab on ab.user_id = c.user_id
      left join lateral (select public.tv_admin_formule_de(c.user_id) as f) fo on true
  ), filtre as (
    select b.* from base b
     where (coalesce(p_depart, '') = '' or b.pays_depart = p_depart)
       and (coalesce(p_destination, '') = '' or b.destination = p_destination)
       and (coalesce(p_projet, '') = '' or b.projet = p_projet)
       and (coalesce(p_acces, '') = '' or b.acces = p_acces
            or (p_acces = 'ESSENTIEL' and b.acces = 'ACTIF' and b.niveau = 1)
            or (p_acces = 'COMPLET' and b.acces = 'ACTIF' and b.niveau = 2))
       and (not coalesce(p_sans_tel, false) or (btrim(b.telephone) = '' and b.telephone_compte = ''))
       and (q = ''
            or position(q in lower(b.nom)) > 0
            or position(q in lower(coalesce(b.email, ''))) > 0
            or position(q in lower(b.ville_depart)) > 0
            or (length(qn) >= 3 and position(qn in regexp_replace(b.telephone, '[^0-9]', '', 'g') || ' ' || regexp_replace(b.telephone_compte, '[^0-9]', '', 'g')) > 0))
  ), page as (
    select f.* from filtre f order by f.cree_le desc, f.user_id limit lim offset dec
  )
  select jsonb_build_object(
    'total', (select count(*) from filtre),
    'limite', lim,
    'decalage', dec,
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', p.user_id,
          'nom', p.nom,
          'email', p.email,
          'telephone', btrim(p.telephone),
          'telephone_compte', p.telephone_compte,
          'pays_depart', p.pays_depart,
          'ville_depart', p.ville_depart,
          'destination', p.destination,
          'projet', p.projet,
          'questionnaire', p.questionnaire,
          'acces', p.acces,
          'essai_fin', p.essai_fin,
          'abonnement_fin', p.abonnement_fin,
          'formule', p.formule,
          'niveau', p.niveau,
          'cree_le', p.cree_le,
          'etapes_faites', coalesce(av.faites, 0),
          'etapes_total', coalesce(av.total, 0),
          'derniere_relance', (select max(rl.cree_le) from public.tv_relances rl where rl.user_id = p.user_id)
        ) order by p.cree_le desc, p.user_id)
      from page p
      left join lateral (
        select x.id from public.tv_procedures x
         where x.destination = p.destination and x.projet = p.projet and x.publie and x.depart in (p.pays_depart, 'CM')
         order by (x.depart = p.pays_depart) desc limit 1
      ) proc on true
      left join lateral (
        select count(*) as total, count(g.etape_id) as faites
          from public.tv_etapes e
          left join public.tv_progression g on g.etape_id = e.id and g.user_id = p.user_id
         where e.procedure_id = proc.id
      ) av on true
    ), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;
