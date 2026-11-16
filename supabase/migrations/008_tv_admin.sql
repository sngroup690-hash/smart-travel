-- SMART TRAVEL : tableau de bord des administrateurs (page /admin du site).
-- Principes :
--   * tout passe par des fonctions tv_admin_* « security definer » qui commencent par vérifier tv_est_admin()
--     (les comptes administrateurs de Smart Book) ; aucune n'est ouverte au rôle anon ; les e-mails (auth.users)
--     ne sortent que par elles ;
--   * les tables des autres parties du site peuvent encore changer : chaque bloc de chiffres est lu à part
--     (un bloc cassé rend {"erreur": …} sans faire tomber les autres) et les lignes sortent par to_jsonb ;
--   * ce que l'administrateur retire ou corrige le reste : une offre retirée ne revient pas à la collecte suivante,
--     une phrase corrigée ou retirée le reste après un nouvel import des livres.

-- ---------------------------------------------------------------- Barrière commune
create or replace function public.tv_admin_exiger()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.tv_est_admin(), false) then
    raise exception 'Réservé aux administrateurs.' using errcode = '42501';
  end if;
end;
$$;

-- La formule en cours d'une personne (rien si elle n'a pas d'abonnement en cours). Avec les deux niveaux de la
-- migration 007 : « Complet » tant que complet_le n'est pas passé, sinon « Essentiel ». Sans niveau en base : la
-- dernière formule payée. Fonction interne : appelée par les fonctions ci-dessous, jamais par le navigateur.
create or replace function public.tv_admin_formule_de(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('cle', x.cle, 'niveau', x.niveau, 'code', coalesce(f.code, x.code), 'nom', coalesce(f.nom, x.code))
    from (
      select to_jsonb(ab) ->> 'formule_code' as code,
             case when not (to_jsonb(ab) ? 'complet_le') then null
                  when (to_jsonb(ab) ->> 'complet_le')::timestamptz > now() then 2
                  else 1 end as niveau,
             case when not (to_jsonb(ab) ? 'complet_le') then 'code:' || (to_jsonb(ab) ->> 'formule_code')
                  when (to_jsonb(ab) ->> 'complet_le')::timestamptz > now() then 'niveau:2'
                  else 'niveau:1' end as cle
        from public.tv_abonnements ab
       where ab.user_id = p_user and ab.expire_le > now()
    ) x
    left join lateral (
      select g.code, g.nom
        from public.tv_formules g
       where case when x.niveau is null then g.code = x.code else (to_jsonb(g) ->> 'niveau') = x.niveau::text end
       order by (to_jsonb(g) ->> 'ordre')::numeric nulls last, g.code
       limit 1
    ) f on true;
$$;

-- ---------------------------------------------------------------- Tables de l'administration
-- Relances faites par un administrateur (pour ne pas relancer deux fois la même personne le même jour).
create table if not exists public.tv_relances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  par uuid references auth.users (id) on delete set null,
  canal text not null default 'whatsapp' check (canal in ('whatsapp')),
  message text not null default '' check (char_length(message) <= 2000),
  cree_le timestamptz not null default now()
);
create index if not exists tv_relances_user on public.tv_relances (user_id, cree_le desc);
alter table public.tv_relances enable row level security;
revoke all on public.tv_relances from anon, authenticated;

-- Offres d'emploi retirées à la main : la collecte ne les remet pas en avant.
create table if not exists public.tv_offres_retirees (
  source text not null,
  ref text not null,
  titre text not null default '',
  par uuid references auth.users (id) on delete set null,
  retiree_le timestamptz not null default now(),
  primary key (source, ref)
);
alter table public.tv_offres_retirees enable row level security;
revoke all on public.tv_offres_retirees from anon, authenticated;

create or replace function public.tv_offres_retrait()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.active and exists (select 1 from public.tv_offres_retirees r where r.source = new.source and r.ref = new.ref) then
    new.active := false;
  end if;
  return new;
end;
$$;
revoke all on function public.tv_offres_retrait() from public, anon, authenticated;
drop trigger if exists tv_offres_retrait on public.tv_offres;
create trigger tv_offres_retrait before insert or update on public.tv_offres for each row execute function public.tv_offres_retrait();

-- Phrases des livres corrigées ou retirées à la main : un nouvel import (tv_savoir_importer vide puis remplit la table)
-- retrouve la phrase d'origine et lui rend sa correction.
create table if not exists public.tv_savoir_retouches (
  texte_origine text primary key,
  texte text,
  retire boolean not null default false,
  par uuid references auth.users (id) on delete set null,
  maj_le timestamptz not null default now()
);
alter table public.tv_savoir_retouches enable row level security;
revoke all on public.tv_savoir_retouches from anon, authenticated;

create or replace function public.tv_savoir_retouche()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.tv_savoir_retouches;
begin
  select * into r from public.tv_savoir_retouches x where x.texte_origine = new.texte;
  if found then
    if r.texte is not null then
      new.texte := r.texte;
    end if;
    if r.retire then
      new.publie := false;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.tv_savoir_retouche() from public, anon, authenticated;
drop trigger if exists tv_savoir_retouche on public.tv_savoir;
create trigger tv_savoir_retouche before insert on public.tv_savoir for each row execute function public.tv_savoir_retouche();

-- ---------------------------------------------------------------- Vue d'ensemble
create or replace function public.tv_admin_vue()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  fuseau constant text := 'Africa/Douala';
  aujourdhui date := (now() at time zone 'Africa/Douala')::date;
  debut_mois timestamptz := date_trunc('month', now() at time zone 'Africa/Douala') at time zone 'Africa/Douala';
  debut_mois_avant timestamptz := (date_trunc('month', now() at time zone 'Africa/Douala') - interval '1 month') at time zone 'Africa/Douala';
  r jsonb := '{}'::jsonb;
  m jsonb;
begin
  perform public.tv_admin_exiger();

  -- Inscrits (un inscrit = une personne qui a rempli son questionnaire : une ligne de tv_profils).
  begin
    select jsonb_build_object(
      'total', count(*),
      'aujourdhui', count(*) filter (where (pr.cree_le at time zone fuseau)::date = aujourdhui),
      'sept_jours', count(*) filter (where pr.cree_le >= now() - interval '7 days'),
      'trente_jours', count(*) filter (where pr.cree_le >= now() - interval '30 days'),
      'sans_telephone', count(*) filter (where btrim(pr.telephone) = '' and btrim(coalesce(sb.telephone, '')) = '')
    ) into m
    from public.tv_profils pr left join public.profils sb on sb.id = pr.user_id;
    r := r || jsonb_build_object('inscrits', m);
  exception when others then
    r := r || jsonb_build_object('inscrits', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select coalesce(jsonb_agg(jsonb_build_object('jour', j.jour, 'n', coalesce(c.n, 0)) order by j.jour), '[]'::jsonb) into m
    from (select g::date as jour from generate_series(aujourdhui - 29, aujourdhui, interval '1 day') g) j
    left join (
      select (pr.cree_le at time zone fuseau)::date as jour, count(*) as n
      from public.tv_profils pr where pr.cree_le >= now() - interval '32 days' group by 1
    ) c using (jour);
    r := r || jsonb_build_object('par_jour', m);
  exception when others then
    r := r || jsonb_build_object('par_jour', jsonb_build_object('erreur', sqlerrm));
  end;

  -- Accès : essai en cours, abonné, essai terminé.
  begin
    select jsonb_build_object(
      'essai', count(*) filter (where x.a = 'ESSAI'),
      'actif', count(*) filter (where x.a = 'ACTIF'),
      'expire', count(*) filter (where x.a = 'EXPIRE'),
      'essais_fin_proche', count(*) filter (where x.a = 'ESSAI' and x.essai_fin < now() + interval '2 days')
    ) into m
    from (select public.tv_acces_de(pr.user_id) as a, pr.essai_fin from public.tv_profils pr) x;
    r := r || jsonb_build_object('acces', m);
  exception when others then
    r := r || jsonb_build_object('acces', jsonb_build_object('erreur', sqlerrm));
  end;

  -- Abonnés par formule (toutes les formules, même sans abonné).
  begin
    select coalesce(jsonb_agg(jsonb_build_object(
        'code', coalesce(g.code, c.cle),
        'nom', coalesce(g.nom, c.cle, 'Formule inconnue'),
        'n', coalesce(c.n, 0)
      ) order by g.ordre nulls last, c.cle), '[]'::jsonb) into m
    from (
      select x.code, x.nom, x.ordre, x.cle from (
        select f.code, f.nom, (to_jsonb(f) ->> 'ordre')::numeric as ordre,
               coalesce('niveau:' || (to_jsonb(f) ->> 'niveau'), 'code:' || f.code) as cle,
               row_number() over (partition by coalesce('niveau:' || (to_jsonb(f) ->> 'niveau'), 'code:' || f.code)
                                  order by (to_jsonb(f) ->> 'ordre')::numeric nulls last, f.code) as rang
          from public.tv_formules f
      ) x where x.rang = 1
    ) g
    full join (
      select public.tv_admin_formule_de(ab.user_id) ->> 'cle' as cle, count(*) as n
      from public.tv_abonnements ab where ab.expire_le > now() group by 1
    ) c on c.cle = g.cle;
    r := r || jsonb_build_object('abonnes', m);
  exception when others then
    r := r || jsonb_build_object('abonnes', jsonb_build_object('erreur', sqlerrm));
  end;

  -- Revenus : paiements réussis seulement.
  begin
    select jsonb_build_object(
      'mois_fcfa', coalesce(sum(x.montant) filter (where x.reussi and x.quand >= debut_mois), 0),
      'mois_nombre', count(*) filter (where x.reussi and x.quand >= debut_mois),
      'mois_avant_fcfa', coalesce(sum(x.montant) filter (where x.reussi and x.quand >= debut_mois_avant and x.quand < debut_mois), 0),
      'mois_avant_nombre', count(*) filter (where x.reussi and x.quand >= debut_mois_avant and x.quand < debut_mois),
      'total_fcfa', coalesce(sum(x.montant) filter (where x.reussi), 0),
      'total_nombre', count(*) filter (where x.reussi),
      'mois_echecs', count(*) filter (where x.statut = 'echoue' and x.quand >= debut_mois),
      'mois_en_cours', count(*) filter (where x.statut = 'en_cours' and x.quand >= debut_mois)
    ) into m
    from (
      select coalesce((to_jsonb(p) ->> 'montant_fcfa')::numeric, 0) as montant,
             to_jsonb(p) ->> 'statut' as statut,
             (to_jsonb(p) ->> 'statut') = 'reussi' as reussi,
             coalesce((to_jsonb(p) ->> 'maj_le')::timestamptz, (to_jsonb(p) ->> 'cree_le')::timestamptz) as quand
      from public.tv_paiements p
    ) x;
    r := r || jsonb_build_object('revenus', m);
  exception when others then
    r := r || jsonb_build_object('revenus', jsonb_build_object('erreur', sqlerrm));
  end;

  -- Répartition par destination, par projet, par pays de départ.
  begin
    select jsonb_build_object(
      'destinations', (
        select coalesce(jsonb_agg(jsonb_build_object('code', x.code, 'nom', x.nom, 'n', x.n) order by x.n desc, x.code), '[]'::jsonb)
        from (
          select pr.destination as code, coalesce(d.nom, pr.destination) as nom, count(*) as n
          from public.tv_profils pr left join public.tv_destinations d on d.code = pr.destination group by 1, 2
        ) x),
      'projets', (
        select coalesce(jsonb_agg(jsonb_build_object('code', x.code, 'n', x.n) order by x.n desc, x.code), '[]'::jsonb)
        from (select pr.projet as code, count(*) as n from public.tv_profils pr group by 1) x),
      'departs', (
        select coalesce(jsonb_agg(jsonb_build_object('code', x.code, 'n', x.n) order by x.n desc, x.code), '[]'::jsonb)
        from (select pr.pays_depart as code, count(*) as n from public.tv_profils pr group by 1) x)
    ) into m;
    r := r || jsonb_build_object('repartition', m);
  exception when others then
    r := r || jsonb_build_object('repartition', jsonb_build_object('erreur', sqlerrm));
  end;

  -- Activité : étapes validées.
  begin
    select jsonb_build_object(
      'total', count(*),
      'sept_jours', count(*) filter (where g.fait_le >= now() - interval '7 days'),
      'personnes', count(distinct g.user_id)
    ) into m from public.tv_progression g;
    r := r || jsonb_build_object('etapes', m);
  exception when others then
    r := r || jsonb_build_object('etapes', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'total', count(*),
      'sept_jours', count(*) filter (where (to_jsonb(c) ->> 'cree_le')::timestamptz >= now() - interval '7 days'),
      'personnes', count(distinct c.user_id),
      'par_statut', coalesce((
        select jsonb_object_agg(x.statut, x.n)
        from (select coalesce(to_jsonb(c2) ->> 'statut', '') as statut, count(*) as n from public.tv_candidatures c2 group by 1) x), '{}'::jsonb)
    ) into m from public.tv_candidatures c;
    r := r || jsonb_build_object('candidatures', m);
  exception when others then
    r := r || jsonb_build_object('candidatures', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'remplis', count(*) filter (where coalesce(to_jsonb(c) -> 'donnees', '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb)),
      'total', count(*)
    ) into m from public.tv_cv c;
    r := r || jsonb_build_object('cv', m);
  exception when others then
    r := r || jsonb_build_object('cv', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'total', count(*),
      'termines', count(*) filter (where to_jsonb(l) ->> 'termine_le' is not null),
      'examens_blancs', count(*) filter (where to_jsonb(l) ->> 'mode' = 'EXAMEN'),
      'examens_blancs_termines', count(*) filter (where to_jsonb(l) ->> 'mode' = 'EXAMEN' and to_jsonb(l) ->> 'termine_le' is not null),
      'entrainements', count(*) filter (where to_jsonb(l) ->> 'mode' = 'ENTRAINEMENT'),
      'revisions', count(*) filter (where to_jsonb(l) ->> 'mode' = 'REVISION'),
      'personnes', count(distinct l.user_id),
      'sept_jours', count(*) filter (where (to_jsonb(l) ->> 'commence_le')::timestamptz >= now() - interval '7 days')
    ) into m from public.tv_lg_passages l;
    r := r || jsonb_build_object('langues', m);
  exception when others then
    r := r || jsonb_build_object('langues', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'total', count(*),
      'actives', count(*) filter (where (to_jsonb(o) ->> 'active')::boolean),
      'sept_jours', count(*) filter (where (to_jsonb(o) ->> 'cree_le')::timestamptz >= now() - interval '7 days'),
      'derniere_collecte', max((to_jsonb(o) ->> 'vue_le')::timestamptz),
      'retirees', (select count(*) from public.tv_offres_retirees),
      'par_destination', coalesce((
        select jsonb_agg(jsonb_build_object('code', x.code, 'nom', x.nom, 'n', x.n) order by x.n desc, x.code)
        from (
          select o2.destination as code, coalesce(d.nom, o2.destination) as nom, count(*) as n
          from public.tv_offres o2 left join public.tv_destinations d on d.code = o2.destination
          where (to_jsonb(o2) ->> 'active')::boolean group by 1, 2
        ) x), '[]'::jsonb)
    ) into m from public.tv_offres o;
    r := r || jsonb_build_object('offres', m);
  exception when others then
    r := r || jsonb_build_object('offres', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'sept_jours', count(*) filter (where rl.cree_le >= now() - interval '7 days'),
      'total', count(*)
    ) into m from public.tv_relances rl;
    r := r || jsonb_build_object('relances', m);
  exception when others then
    r := r || jsonb_build_object('relances', jsonb_build_object('erreur', sqlerrm));
  end;

  return r || jsonb_build_object('calcule_le', now());
end;
$$;

-- ---------------------------------------------------------------- Clients : liste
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
    select pr.user_id, pr.nom, pr.telephone, pr.pays_depart, pr.ville_depart, pr.destination, pr.projet, pr.essai_fin, pr.cree_le,
           u.email::text as email,
           btrim(coalesce(sb.telephone, '')) as telephone_compte,
           public.tv_acces_de(pr.user_id) as acces,
           ab.expire_le as abonnement_fin,
           fo.f ->> 'nom' as formule,
           (fo.f ->> 'niveau')::integer as niveau
      from public.tv_profils pr
      left join auth.users u on u.id = pr.user_id
      left join public.profils sb on sb.id = pr.user_id
      left join public.tv_abonnements ab on ab.user_id = pr.user_id
      left join lateral (select public.tv_admin_formule_de(pr.user_id) as f) fo on true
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

-- ---------------------------------------------------------------- Clients : fiche d'une personne
create or replace function public.tv_admin_client(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  pr public.tv_profils;
  proc public.tv_procedures;
  r jsonb;
  m jsonb;
begin
  perform public.tv_admin_exiger();
  select * into pr from public.tv_profils where user_id = p_user;
  if not found then
    raise exception 'Personne introuvable.' using errcode = 'P0002';
  end if;

  r := jsonb_build_object('id', pr.user_id, 'profil', to_jsonb(pr), 'acces', public.tv_acces_de(pr.user_id));

  begin
    select jsonb_build_object(
      'email', u.email::text,
      'compte_cree_le', u.created_at,
      'derniere_connexion', u.last_sign_in_at,
      'email_confirme', u.email_confirmed_at is not null
    ) into m from auth.users u where u.id = p_user;
    r := r || jsonb_build_object('compte', coalesce(m, '{}'::jsonb));
  exception when others then
    r := r || jsonb_build_object('compte', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object('nom', sb.nom, 'telephone', btrim(coalesce(sb.telephone, ''))) into m from public.profils sb where sb.id = p_user;
    r := r || jsonb_build_object('compte_smart', coalesce(m, '{}'::jsonb));
  exception when others then
    r := r || jsonb_build_object('compte_smart', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    r := r || jsonb_build_object('complet', public.tv_complet_de(p_user));
  exception when others then
    r := r || jsonb_build_object('complet', null);
  end;

  begin
    select to_jsonb(ab) || jsonb_build_object(
        'formule_nom', coalesce(public.tv_admin_formule_de(ab.user_id) ->> 'nom', (select f.nom from public.tv_formules f where f.code = to_jsonb(ab) ->> 'formule_code')),
        'niveau', (public.tv_admin_formule_de(ab.user_id) ->> 'niveau')::integer,
        'en_cours', ab.expire_le > now()
      ) into m
      from public.tv_abonnements ab where ab.user_id = p_user;
    r := r || jsonb_build_object('abonnement', m);
  exception when others then
    r := r || jsonb_build_object('abonnement', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select coalesce(jsonb_agg(x.ligne order by x.quand desc), '[]'::jsonb) into m
    from (
      select (to_jsonb(p) - 'jeton_hash') as ligne, (to_jsonb(p) ->> 'cree_le')::timestamptz as quand
      from public.tv_paiements p where p.utilisateur_id = p_user
      order by 2 desc limit 50
    ) x;
    r := r || jsonb_build_object('paiements', m);
  exception when others then
    r := r || jsonb_build_object('paiements', jsonb_build_object('erreur', sqlerrm));
  end;

  -- Feuille de route : le même choix de parcours que tv_feuille.
  begin
    select x.* into proc
      from public.tv_procedures x
     where x.destination = pr.destination and x.projet = pr.projet and x.publie and x.depart in (pr.pays_depart, 'CM')
     order by (x.depart = pr.pays_depart) desc
     limit 1;
    if proc.id is null then
      r := r || jsonb_build_object('feuille', jsonb_build_object('procedure', null, 'etapes', '[]'::jsonb));
    else
      select coalesce(jsonb_agg(jsonb_build_object(
          'id', e.id, 'ordre', e.ordre, 'titre', e.titre, 'faite', g.etape_id is not null, 'fait_le', g.fait_le
        ) order by e.ordre), '[]'::jsonb) into m
        from public.tv_etapes e
        left join public.tv_progression g on g.etape_id = e.id and g.user_id = p_user
       where e.procedure_id = proc.id;
      r := r || jsonb_build_object('feuille', jsonb_build_object(
        'procedure', jsonb_build_object('id', proc.id, 'nom_visa', proc.nom_visa, 'depart', proc.depart, 'depart_exact', proc.depart = pr.pays_depart, 'verifie_le', proc.verifie_le),
        'etapes', m));
    end if;
  exception when others then
    r := r || jsonb_build_object('feuille', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'recherche', (select to_jsonb(e) - 'user_id' from public.tv_emploi e where e.user_id = p_user),
      'candidatures', (select count(*) from public.tv_candidatures c where c.user_id = p_user),
      'dernieres', coalesce((
        select jsonb_agg(x.ligne order by x.quand desc)
        from (
          select jsonb_build_object('titre', to_jsonb(c) ->> 'titre', 'employeur', to_jsonb(c) ->> 'employeur', 'statut', to_jsonb(c) ->> 'statut', 'maj_le', to_jsonb(c) ->> 'maj_le') as ligne,
                 (to_jsonb(c) ->> 'maj_le')::timestamptz as quand
          from public.tv_candidatures c where c.user_id = p_user order by 2 desc limit 10
        ) x), '[]'::jsonb),
      'notifications', (select count(*) from public.tv_push n where n.user_id = p_user)
    ) into m;
    r := r || jsonb_build_object('emploi', m);
  exception when others then
    r := r || jsonb_build_object('emploi', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'rempli', coalesce(to_jsonb(c) -> 'donnees', '{}'::jsonb) not in ('{}'::jsonb, 'null'::jsonb),
      'maj_le', to_jsonb(c) ->> 'maj_le'
    ) into m from public.tv_cv c where c.user_id = p_user;
    r := r || jsonb_build_object('cv', m);
  exception when others then
    r := r || jsonb_build_object('cv', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select jsonb_build_object(
      'total', (select count(*) from public.tv_lg_passages l where l.user_id = p_user),
      'derniers', coalesce((
        select jsonb_agg(x.ligne order by x.quand desc)
        from (
          select jsonb_build_object(
                   'mode', to_jsonb(l) ->> 'mode', 'examen', to_jsonb(l) ->> 'examen', 'epreuve', to_jsonb(l) ->> 'epreuve',
                   'commence_le', to_jsonb(l) ->> 'commence_le', 'termine_le', to_jsonb(l) ->> 'termine_le',
                   'questions', coalesce(cardinality(l.questions), 0)) as ligne,
                 (to_jsonb(l) ->> 'commence_le')::timestamptz as quand
          from public.tv_lg_passages l where l.user_id = p_user order by 2 desc limit 8
        ) x), '[]'::jsonb)
    ) into m;
    r := r || jsonb_build_object('langues', m);
  exception when others then
    r := r || jsonb_build_object('langues', jsonb_build_object('erreur', sqlerrm));
  end;

  begin
    select coalesce(jsonb_agg(jsonb_build_object('cree_le', x.cree_le, 'message', x.message) order by x.cree_le desc), '[]'::jsonb) into m
    from (select rl.cree_le, rl.message from public.tv_relances rl where rl.user_id = p_user order by rl.cree_le desc limit 10) x;
    r := r || jsonb_build_object('relances', m);
  exception when others then
    r := r || jsonb_build_object('relances', jsonb_build_object('erreur', sqlerrm));
  end;

  return r;
end;
$$;

-- Note d'une relance (après l'ouverture de WhatsApp).
create or replace function public.tv_admin_relance_noter(p_user uuid, p_message text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.tv_relances;
begin
  perform public.tv_admin_exiger();
  if not exists (select 1 from public.tv_profils pr where pr.user_id = p_user) then
    raise exception 'Personne introuvable.' using errcode = 'P0002';
  end if;
  insert into public.tv_relances (user_id, par, message)
  values (p_user, (select auth.uid()), left(coalesce(p_message, ''), 2000))
  returning * into v;
  return jsonb_build_object('id', v.id, 'cree_le', v.cree_le);
end;
$$;

-- ---------------------------------------------------------------- Réglages et formules
create or replace function public.tv_admin_reglages()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return jsonb_build_object(
    'reglages', coalesce((select jsonb_agg(jsonb_build_object('cle', g.cle, 'valeur', g.valeur, 'note', g.note) order by g.cle) from public.tv_reglages g), '[]'::jsonb),
    'formules', coalesce((select jsonb_agg(to_jsonb(f) order by (to_jsonb(f) ->> 'ordre')::numeric nulls last, f.code) from public.tv_formules f), '[]'::jsonb),
    'colonnes_formules', coalesce((
      select jsonb_agg(jsonb_build_object('nom', c.column_name, 'type', c.data_type) order by c.ordinal_position)
      from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'tv_formules'), '[]'::jsonb)
  );
end;
$$;

-- Un réglage garde son genre (nombre entier, texte, oui ou non) : le reste du site le relit tel quel.
create or replace function public.tv_admin_reglage_modifier(p_cle text, p_valeur jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.tv_reglages;
  genre text;
  n numeric;
begin
  perform public.tv_admin_exiger();
  select * into v from public.tv_reglages where cle = p_cle for update;
  if not found then
    raise exception 'Réglage inconnu.' using errcode = 'P0002';
  end if;
  genre := jsonb_typeof(v.valeur);
  if p_valeur is null or jsonb_typeof(p_valeur) = 'null' then
    raise exception 'Une valeur est attendue.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_valeur) <> genre then
    raise exception 'Valeur refusée : ce réglage attend %.',
      case genre when 'number' then 'un nombre' when 'string' then 'un texte' when 'boolean' then 'oui ou non' else 'une valeur du même genre que l''ancienne' end
      using errcode = '22023';
  end if;
  if genre = 'number' then
    n := (p_valeur #>> '{}')::numeric;
    if n < 0 or n > 1000000 then
      raise exception 'Valeur refusée : le nombre doit être compris entre 0 et 1 000 000.' using errcode = '22023';
    end if;
    if (v.valeur #>> '{}')::numeric = trunc((v.valeur #>> '{}')::numeric) and n <> trunc(n) then
      raise exception 'Valeur refusée : ce réglage attend un nombre entier, sans virgule.' using errcode = '22023';
    end if;
  elsif genre = 'string' and char_length(p_valeur #>> '{}') > 2000 then
    raise exception 'Valeur refusée : le texte est trop long (2 000 caractères au plus).' using errcode = '22023';
  end if;
  update public.tv_reglages set valeur = p_valeur where cle = p_cle returning * into v;
  return jsonb_build_object('cle', v.cle, 'valeur', v.valeur, 'note', v.note);
end;
$$;

-- Une formule : seules les colonnes envoyées sont changées (le code ne change jamais) ; les règles de la table font foi.
create or replace function public.tv_admin_formule_modifier(p_code text, p_champs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  colonnes text;
  res jsonb;
  contrainte text;
begin
  perform public.tv_admin_exiger();
  if p_champs is null or jsonb_typeof(p_champs) <> 'object' then
    raise exception 'Rien à modifier.' using errcode = '22023';
  end if;
  select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position) into colonnes
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'tv_formules' and c.column_name <> 'code' and p_champs ? c.column_name;
  if colonnes is null then
    raise exception 'Rien à modifier.' using errcode = '22023';
  end if;
  begin
    execute format(
      'update public.tv_formules t set (%1$s) = (select %1$s from jsonb_populate_record(t, $1)) where t.code = $2 returning to_jsonb(t)',
      colonnes
    ) into res using (p_champs - 'code'), p_code;
  exception
    when check_violation then
      get stacked diagnostics contrainte = constraint_name;
      raise exception 'Valeur refusée par la base (règle %). Un prix doit être supérieur à zéro et une durée comprise entre 1 et 400 jours.', contrainte using errcode = '23514';
    when not_null_violation then
      raise exception 'Valeur refusée par la base : une case obligatoire est vide.' using errcode = '23502';
    when invalid_text_representation or numeric_value_out_of_range or datatype_mismatch or invalid_parameter_value then
      raise exception 'Valeur refusée par la base : un nombre est attendu dans une des cases.' using errcode = '22023';
  end;
  if res is null then
    raise exception 'Formule inconnue.' using errcode = 'P0002';
  end if;
  return res;
end;
$$;

-- ---------------------------------------------------------------- Contenu : parcours et démarches (lecture)
create or replace function public.tv_admin_contenu()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return jsonb_build_object(
    'destinations', coalesce((select jsonb_agg(jsonb_build_object('code', d.code, 'nom', d.nom, 'actif', d.actif, 'verifie_le', d.verifie_le) order by d.ordre) from public.tv_destinations d), '[]'::jsonb),
    'parcours', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', p.id, 'depart', p.depart, 'destination', p.destination, 'projet', p.projet, 'nom_visa', p.nom_visa,
          'publie', p.publie, 'verifie_le', p.verifie_le, 'maj_le', p.maj_le,
          'etapes', (select count(*) from public.tv_etapes e where e.procedure_id = p.id),
          'sources', case when jsonb_typeof(p.sources) = 'array' then jsonb_array_length(p.sources) else 0 end,
          'personnes', (select count(*) from public.tv_profils pr where pr.destination = p.destination and pr.projet = p.projet)
        ) order by d.ordre, p.destination, p.projet, p.depart)
      from public.tv_procedures p left join public.tv_destinations d on d.code = p.destination), '[]'::jsonb),
    'demarches', coalesce((select jsonb_agg(to_jsonb(x) order by x.pays, x.ordre) from public.tv_demarches x), '[]'::jsonb),
    'compte', jsonb_build_object(
      'etapes', (select count(*) from public.tv_etapes),
      'lieux', (select count(*) from public.tv_points),
      'vols', (select count(*) from public.tv_vols))
  );
end;
$$;

create or replace function public.tv_admin_parcours(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  res jsonb;
begin
  perform public.tv_admin_exiger();
  select to_jsonb(p) || jsonb_build_object(
      'etapes', coalesce((select jsonb_agg(to_jsonb(e) - 'procedure_id' order by e.ordre) from public.tv_etapes e where e.procedure_id = p.id), '[]'::jsonb)
    ) into res
    from public.tv_procedures p where p.id = p_id;
  if res is null then
    raise exception 'Parcours introuvable.' using errcode = 'P0002';
  end if;
  return res;
end;
$$;

-- ---------------------------------------------------------------- Contenu : offres d'emploi
create or replace function public.tv_admin_offres(
  p_recherche text default '',
  p_destination text default '',
  p_etat text default '',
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
  lim integer := least(greatest(coalesce(p_limite, 50), 1), 200);
  dec integer := greatest(coalesce(p_decalage, 0), 0);
  res jsonb;
begin
  perform public.tv_admin_exiger();
  with base as (
    select o.id, o.destination, o.cree_le,
           (to_jsonb(o) - 'mots' - 'titre_n') as ligne,
           coalesce((to_jsonb(o) ->> 'active')::boolean, true) as active,
           exists (select 1 from public.tv_offres_retirees r where r.source = o.source and r.ref = o.ref) as retiree,
           lower(coalesce(to_jsonb(o) ->> 'titre', '') || ' ' || coalesce(to_jsonb(o) ->> 'employeur', '') || ' ' || coalesce(to_jsonb(o) ->> 'lieu', '') || ' ' || coalesce(to_jsonb(o) ->> 'source', '')) as cherche
      from public.tv_offres o
  ), filtre as (
    select b.* from base b
     where (coalesce(p_destination, '') = '' or b.destination = p_destination)
       and (q = '' or position(q in b.cherche) > 0)
       and (case coalesce(p_etat, '')
              when 'active' then b.active
              when 'retiree' then b.retiree
              when 'inactive' then (not b.active and not b.retiree)
              else true end)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtre),
    'compte', (select jsonb_build_object('total', count(*), 'actives', count(*) filter (where b.active), 'retirees', count(*) filter (where b.retiree)) from base b),
    'lignes', coalesce((
      select jsonb_agg(x.ligne || jsonb_build_object('retiree', x.retiree) order by x.cree_le desc, x.id)
      from (select f.* from filtre f order by f.cree_le desc, f.id limit lim offset dec) x), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;

-- Retirer une offre (ou la remettre). Une offre retirée ne revient pas à la collecte suivante (déclencheur tv_offres_retrait).
create or replace function public.tv_admin_offre_retirer(p_id uuid, p_retirer boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.tv_offres;
begin
  perform public.tv_admin_exiger();
  select * into o from public.tv_offres where id = p_id for update;
  if not found then
    raise exception 'Offre introuvable.' using errcode = 'P0002';
  end if;
  if coalesce(p_retirer, true) then
    insert into public.tv_offres_retirees (source, ref, titre, par)
    values (o.source, o.ref, left(o.titre, 200), (select auth.uid()))
    on conflict (source, ref) do nothing;
    update public.tv_offres set active = false where id = p_id;
  else
    delete from public.tv_offres_retirees r where r.source = o.source and r.ref = o.ref;
    update public.tv_offres set active = true where id = p_id;
  end if;
  return jsonb_build_object('id', p_id, 'retiree', coalesce(p_retirer, true));
end;
$$;

-- ---------------------------------------------------------------- Contenu : conseils tirés des livres (tv_savoir)
create or replace function public.tv_admin_savoir(
  p_recherche text default '',
  p_type text default '',
  p_destination text default '',
  p_etat text default '',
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
  lim integer := least(greatest(coalesce(p_limite, 50), 1), 200);
  dec integer := greatest(coalesce(p_decalage, 0), 0);
  res jsonb;
begin
  perform public.tv_admin_exiger();
  with filtre as (
    select s.* from public.tv_savoir s
     where (coalesce(p_type, '') = '' or s.type = p_type)
       and (case coalesce(p_destination, '')
              when '' then true
              when '--' then s.destination is null
              else s.destination = p_destination end)
       and (case coalesce(p_etat, '') when 'publie' then s.publie when 'retire' then not s.publie else true end)
       and (q = '' or position(q in lower(s.texte)) > 0 or position(q in lower(s.livre)) > 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtre),
    'compte', (select jsonb_build_object('total', count(*), 'publies', count(*) filter (where s.publie), 'retires', count(*) filter (where not s.publie)) from public.tv_savoir s),
    'corrigees', (select count(*) from public.tv_savoir_retouches t where t.texte is not null),
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', x.id, 'type', x.type, 'destination', x.destination, 'projets', to_jsonb(x.projets), 'texte', x.texte,
          'livre', x.livre, 'ordre', x.ordre, 'publie', x.publie,
          'corrigee', exists (select 1 from public.tv_savoir_retouches t where t.texte = x.texte)
        ) order by x.ordre, x.id)
      from (select f.* from filtre f order by f.ordre, f.id limit lim offset dec) x), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;

-- Corriger une phrase. La règle « aucun chiffre » est tenue par la table elle-même ; son refus est rendu en clair.
create or replace function public.tv_admin_savoir_modifier(p_id uuid, p_texte text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.tv_savoir;
  nouveau text := btrim(regexp_replace(coalesce(p_texte, ''), '\s+', ' ', 'g'));
  contrainte text;
begin
  perform public.tv_admin_exiger();
  select * into v from public.tv_savoir where id = p_id for update;
  if not found then
    raise exception 'Phrase introuvable.' using errcode = 'P0002';
  end if;
  if nouveau = v.texte then
    return jsonb_build_object('id', v.id, 'texte', v.texte, 'publie', v.publie, 'change', false);
  end if;
  begin
    update public.tv_savoir set texte = nouveau where id = p_id;
  exception when check_violation then
    get stacked diagnostics contrainte = constraint_name;
    if nouveau ~ '[0-9]' then
      raise exception 'La base refuse cette phrase : elle contient un chiffre. Les conseils tirés des livres ne portent aucun chiffre (ni montant, ni délai, ni date). Écrivez-la sans chiffre.' using errcode = '23514';
    elsif char_length(nouveau) < 20 or char_length(nouveau) > 400 then
      raise exception 'La base refuse cette phrase : elle doit compter entre 20 et 400 caractères (elle en compte %).', char_length(nouveau) using errcode = '23514';
    else
      raise exception 'La base refuse cette phrase (règle %).', contrainte using errcode = '23514';
    end if;
  end;
  -- La correction est gardée à part : elle sera rendue à la phrase après un nouvel import des livres.
  update public.tv_savoir_retouches t set texte = nouveau, par = (select auth.uid()), maj_le = now()
   where coalesce(t.texte, t.texte_origine) = v.texte;
  if not found then
    insert into public.tv_savoir_retouches (texte_origine, texte, par)
    values (v.texte, nouveau, (select auth.uid()))
    on conflict (texte_origine) do update set texte = excluded.texte, par = excluded.par, maj_le = now();
  end if;
  return jsonb_build_object('id', v.id, 'texte', nouveau, 'publie', v.publie, 'change', true);
end;
$$;

-- Retirer une phrase (le conseiller ne la lit plus) ou la remettre.
create or replace function public.tv_admin_savoir_retirer(p_id uuid, p_retirer boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.tv_savoir;
  retirer boolean := coalesce(p_retirer, true);
begin
  perform public.tv_admin_exiger();
  update public.tv_savoir set publie = not retirer where id = p_id returning * into v;
  if not found then
    raise exception 'Phrase introuvable.' using errcode = 'P0002';
  end if;
  update public.tv_savoir_retouches t set retire = retirer, par = (select auth.uid()), maj_le = now()
   where coalesce(t.texte, t.texte_origine) = v.texte;
  if not found and retirer then
    insert into public.tv_savoir_retouches (texte_origine, retire, par)
    values (v.texte, true, (select auth.uid()))
    on conflict (texte_origine) do update set retire = true, par = excluded.par, maj_le = now();
  end if;
  delete from public.tv_savoir_retouches t where t.texte is null and not t.retire;
  return jsonb_build_object('id', v.id, 'publie', v.publie);
end;
$$;

-- ---------------------------------------------------------------- Droits : jamais anon, jamais « public »
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.proname like 'tv\_admin\_%'
  loop
    execute format('revoke all on function %s from public, anon', f.signature);
    execute format('grant execute on function %s to authenticated', f.signature);
  end loop;
end;
$$;
-- La barrière et la formule en cours ne sont appelées que de l'intérieur des fonctions.
revoke all on function public.tv_admin_exiger() from authenticated;
revoke all on function public.tv_admin_formule_de(uuid) from authenticated;

-- ---------------------------------------------------------------- Messages de relance (modifiables dans /admin, onglet Réglages)
insert into public.tv_reglages (cle, valeur, note) values
  ('relance_essai', to_jsonb('Bonjour {prenom}, c''est Frank Simo de Smart TRAVEL. Vous préparez votre projet pour {destination} et il vous reste {jours} d''essai gratuit. Votre feuille de route vous attend ici : https://travel.smartbookcm.com/parcours. Dites-moi où vous bloquez, je vous réponds.'::text),
   'Message WhatsApp proposé pour une personne en essai gratuit. Mots remplacés tout seuls : {prenom}, {destination}, {projet}, {jours} (exemple : « 3 jours »).'),
  ('relance_expire', to_jsonb('Bonjour {prenom}, c''est Frank Simo de Smart TRAVEL. Votre essai gratuit est terminé, mais votre feuille de route pour {destination} est toujours là, avec ce que vous avez déjà fait. Pour rouvrir toutes les étapes : https://travel.smartbookcm.com/abonnement. Une question avant de vous décider ? Écrivez-moi ici.'::text),
   'Message WhatsApp proposé pour une personne dont l''essai est terminé, sans abonnement. Mots remplacés tout seuls : {prenom}, {destination}, {projet}.'),
  ('relance_abonne', to_jsonb('Bonjour {prenom}, c''est Frank Simo de Smart TRAVEL. Merci pour votre confiance. Où en êtes-vous dans votre projet pour {destination} ? Si une étape vous bloque, dites-le-moi ici, je regarde avec vous.'::text),
   'Message WhatsApp proposé pour une personne abonnée. Mots remplacés tout seuls : {prenom}, {destination}, {projet}.')
on conflict (cle) do nothing;
