-- SMART TRAVEL : apprendre en jouant (académie de langues). Tables tv_lg_gouts et tv_lg_jeu_*.
-- Les tests (TCF, TEF, Goethe) de la migration 004 ne sont pas touchés.
-- Principes :
--   * le contenu du jeu (mots, dialogues, vidéos) vit dans le site (data/langues/jeu) ; la base garde ce qui est
--     propre à la personne : ses goûts, ses missions faites, ses mots, ses miles, sa série de jours, ses tampons ;
--   * la journée est celle de Douala ; les miles, la série et les tampons sont calculés ICI, jamais dans le navigateur ;
--   * un mot revient selon des boîtes (1 à 5) : juste = boîte suivante (une fois par jour au plus), faux = retour en boîte 1 ;
--   * accès complet (tv_complet_de) : tout est ouvert ; sinon, un nombre de missions et de vidéos par jour (réglages).

insert into public.tv_reglages (cle, valeur, note) values
  ('langues_missions_jour', '1', 'Apprendre en jouant, sans accès complet : nombre de missions ouvertes par jour.'),
  ('langues_videos_jour', '1', 'Apprendre en jouant, sans accès complet : nombre d''activités vidéo comptées par jour.')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------- Tables
-- Le court questionnaire de goûts : langue visée, niveau ressenti, minutes par jour, centres d'intérêt.
create table if not exists public.tv_lg_gouts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  langue text not null check (langue in ('de', 'en', 'fr', 'it')),
  niveau text not null check (niveau in ('DEBUTANT', 'BASES', 'MOYEN', 'AVANCE')),
  minutes integer not null check (minutes in (5, 10, 15)),
  gouts text[] not null check (
    cardinality(gouts) between 1 and 10
    and gouts <@ array['sport', 'musique', 'mangas', 'series', 'debats', 'cuisine', 'jeux', 'mode', 'tech', 'business']
  ),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

-- Le compteur de la personne : miles, série de jours, billets flexibles (un jour manqué pardonné).
create table if not exists public.tv_lg_jeu_joueurs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  miles integer not null default 0 check (miles >= 0),
  serie integer not null default 0 check (serie >= 0),
  record integer not null default 0 check (record >= 0),
  dernier_jour date,
  jokers integer not null default 1 check (jokers between 0 and 2),
  missions integer not null default 0 check (missions >= 0),
  parfaites integer not null default 0 check (parfaites >= 0),
  videos integer not null default 0 check (videos >= 0),
  objectifs integer not null default 0 check (objectifs >= 0),
  maj_le timestamptz not null default now()
);

-- Une ligne par mission terminée. Le rang est la place de la mission dans la journée.
create table if not exists public.tv_lg_jeu_missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  jour date not null,
  rang integer not null check (rang between 1 and 12),
  genre text not null check (genre in ('MOT', 'DIALOGUE', 'ORDRE', 'VRAI_FAUX', 'CHRONO')),
  langue text not null check (langue in ('de', 'en', 'fr', 'it')),
  justes integer not null check (justes >= 0),
  total integer not null check (total between 1 and 40),
  duree_s integer not null default 0 check (duree_s between 0 and 3600),
  miles integer not null default 0 check (miles >= 0),
  cree_le timestamptz not null default now(),
  unique (user_id, jour, rang),
  check (justes <= total)
);

-- Où en est chaque mot, dialogue ou affirmation pour la personne. Clé = langue/thème/sorte/nom
-- (sorte : m = mot, d = dialogue, v = vrai ou faux), comme dans data/langues/jeu.
create table if not exists public.tv_lg_jeu_mots (
  user_id uuid not null references auth.users (id) on delete cascade,
  cle text not null check (cle ~ '^(de|en|fr|it)/[a-z]{2,12}/[mdv]/[a-z0-9-]{1,48}$'),
  boite smallint not null default 1 check (boite between 1 and 5),
  justes integer not null default 0 check (justes >= 0),
  fautes integer not null default 0 check (fautes >= 0),
  cree_le date not null,
  vu_le date not null,
  primary key (user_id, cle)
);

-- Une activité faite en regardant une série ou une vidéo (une fois par ressource et par jour).
create table if not exists public.tv_lg_jeu_videos (
  user_id uuid not null references auth.users (id) on delete cascade,
  ressource text not null check (ressource ~ '^[a-z0-9-]{3,60}$'),
  jour date not null,
  miles integer not null default 0 check (miles >= 0),
  cree_le timestamptz not null default now(),
  primary key (user_id, ressource, jour)
);

-- Les récompenses : des tampons dans le « passeport de langue ».
create table if not exists public.tv_lg_jeu_tampons (
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9_]{3,30}$'),
  gagne_le timestamptz not null default now(),
  primary key (user_id, code)
);

-- ---------------------------------------------------------------- Fonctions internes (jamais appelées par le navigateur)
create or replace function public.tv_lg_jeu_jour()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Africa/Douala')::date;
$$;

-- Nombre de missions de l'objectif du jour, selon les minutes choisies.
create or replace function public.tv_lg_jeu_objectif(p_minutes integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_minutes >= 15 then 7 when p_minutes >= 10 then 5 else 3 end;
$$;

-- Tout ce que l'écran du jeu a besoin de savoir sur la personne.
create or replace function public.tv_lg_jeu_etat_de(u uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jour date := public.tv_lg_jeu_jour();
  pr public.tv_profils;
  g public.tv_lg_gouts;
  j public.tv_lg_jeu_joueurs;
  v_complet boolean := coalesce(public.tv_complet_de(u), false);
  v_serie integer;
begin
  select * into pr from public.tv_profils where user_id = u;
  select * into g from public.tv_lg_gouts where user_id = u;
  select * into j from public.tv_lg_jeu_joueurs where user_id = u;
  -- La série reste vivante si la personne a joué hier ou aujourd'hui, ou si un billet flexible couvre le seul jour manqué.
  v_serie := case
    when j.dernier_jour is null then 0
    when j.dernier_jour >= v_jour - 1 then j.serie
    when j.dernier_jour = v_jour - 2 and j.jokers > 0 then j.serie
    else 0
  end;

  return jsonb_build_object(
    'profil', pr.user_id is not null,
    'complet', v_complet,
    'destination', pr.destination,
    'projet', pr.projet,
    'jour', v_jour,
    'gouts', case when g.user_id is null then null else jsonb_build_object('langue', g.langue, 'niveau', g.niveau, 'minutes', g.minutes, 'gouts', to_jsonb(g.gouts)) end,
    'objectif', case when g.user_id is null then 0 else public.tv_lg_jeu_objectif(g.minutes) end,
    'miles', coalesce(j.miles, 0),
    'serie', v_serie,
    'joueAujourdhui', j.dernier_jour is not distinct from v_jour,
    'jokerEnJeu', j.dernier_jour = v_jour - 2 and j.jokers > 0,
    'record', coalesce(j.record, 0),
    'jokers', coalesce(j.jokers, 1),
    'missions', coalesce(j.missions, 0),
    'parfaites', coalesce(j.parfaites, 0),
    'videos', coalesce(j.videos, 0),
    'objectifs', coalesce(j.objectifs, 0),
    'quotaMissions', case when v_complet then null else public.tv_lg_reglage('langues_missions_jour', 1) end,
    'quotaVideos', case when v_complet then null else public.tv_lg_reglage('langues_videos_jour', 1) end,
    'aujourdhui', jsonb_build_object(
      'missions', coalesce((
        select jsonb_agg(jsonb_build_object('rang', m.rang, 'genre', m.genre, 'justes', m.justes, 'total', m.total, 'miles', m.miles) order by m.rang)
          from public.tv_lg_jeu_missions m where m.user_id = u and m.jour = v_jour), '[]'::jsonb),
      'videos', coalesce((
        select jsonb_agg(v.ressource order by v.cree_le) from public.tv_lg_jeu_videos v where v.user_id = u and v.jour = v_jour), '[]'::jsonb)
    ),
    'semaine', (
      select jsonb_agg(jsonb_build_object(
               'jour', d.jour,
               'missions', (select count(*) from public.tv_lg_jeu_missions m where m.user_id = u and m.jour = d.jour),
               'videos', (select count(*) from public.tv_lg_jeu_videos v where v.user_id = u and v.jour = d.jour)
             ) order by d.jour)
        from (select (v_jour - n)::date as jour from generate_series(0, 6) n) d),
    'mots', case when g.user_id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('cle', x.cle, 'boite', x.boite, 'justes', x.justes, 'fautes', x.fautes, 'creeLe', x.cree_le, 'vuLe', x.vu_le))
        from (select w.* from public.tv_lg_jeu_mots w where w.user_id = u and split_part(w.cle, '/', 1) = g.langue order by w.vu_le desc limit 3000) x), '[]'::jsonb) end,
    'videosVues', coalesce((
      select jsonb_agg(distinct v.ressource) from public.tv_lg_jeu_videos v where v.user_id = u), '[]'::jsonb),
    'tampons', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'gagneLe', t.gagne_le) order by t.gagne_le)
        from public.tv_lg_jeu_tampons t where t.user_id = u), '[]'::jsonb)
  );
end;
$$;

-- Pointe la journée : fait avancer la série, emploie ou offre un billet flexible, donne la prime de série.
-- Ne fait rien si la personne a déjà joué aujourd'hui.
create or replace function public.tv_lg_jeu_pointer(u uuid, p_jour date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.tv_lg_jeu_joueurs;
  v_serie integer;
  v_jokers integer;
  v_utilise boolean := false;
  v_gagne boolean := false;
  v_prime integer;
begin
  insert into public.tv_lg_jeu_joueurs (user_id) values (u) on conflict (user_id) do nothing;
  select * into j from public.tv_lg_jeu_joueurs where user_id = u for update;
  if j.dernier_jour is not distinct from p_jour then
    return jsonb_build_object('premiere', false, 'serie', j.serie, 'prime', 0, 'jokerUtilise', false, 'jokerGagne', false);
  end if;
  v_jokers := j.jokers;
  if j.dernier_jour = p_jour - 1 then
    v_serie := j.serie + 1;
  elsif j.dernier_jour = p_jour - 2 and j.jokers > 0 then
    v_serie := j.serie + 1;
    v_jokers := v_jokers - 1;
    v_utilise := true;
  else
    v_serie := 1;
  end if;
  -- Un billet flexible offert tous les 7 jours de série (deux en réserve au plus).
  if v_serie % 7 = 0 and v_jokers < 2 then
    v_jokers := v_jokers + 1;
    v_gagne := true;
  end if;
  v_prime := 5 * least(v_serie, 7);
  update public.tv_lg_jeu_joueurs
     set serie = v_serie, record = greatest(record, v_serie), dernier_jour = p_jour, jokers = v_jokers, miles = miles + v_prime, maj_le = now()
   where user_id = u;
  return jsonb_build_object('premiere', true, 'serie', v_serie, 'prime', v_prime, 'jokerUtilise', v_utilise, 'jokerGagne', v_gagne);
end;
$$;

-- Pose les tampons mérités et rend ceux qui viennent d'être gagnés.
-- La liste des codes est la même que dans lib/travel/langues/jeu/regles.ts (un essai le vérifie).
create or replace function public.tv_lg_jeu_tamponner(u uuid, p_genre text, p_justes integer)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.tv_lg_jeu_joueurs;
  v_mots integer;
  v_genres integer;
  v_codes text[] := '{}';
  v_nouveaux text[];
begin
  select * into j from public.tv_lg_jeu_joueurs where user_id = u;
  if j.user_id is null then
    return '{}';
  end if;
  -- Un mot est « connu » quand il a été trouvé au moins deux jours différents (boîte 3 et plus).
  select count(*) into v_mots from public.tv_lg_jeu_mots w where w.user_id = u and w.boite >= 3 and w.cle like '%/m/%';
  select count(distinct m.genre) into v_genres from public.tv_lg_jeu_missions m where m.user_id = u;

  if j.missions >= 1 then v_codes := v_codes || 'DECOLLAGE'::text; end if;
  if j.serie >= 3 then v_codes := v_codes || 'SERIE_3'::text; end if;
  if j.serie >= 7 then v_codes := v_codes || 'SERIE_7'::text; end if;
  if j.serie >= 14 then v_codes := v_codes || 'SERIE_14'::text; end if;
  if j.serie >= 30 then v_codes := v_codes || 'SERIE_30'::text; end if;
  if j.parfaites >= 5 then v_codes := v_codes || 'SANS_FAUTE_5'::text; end if;
  if j.parfaites >= 25 then v_codes := v_codes || 'SANS_FAUTE_25'::text; end if;
  if v_mots >= 25 then v_codes := v_codes || 'MOTS_25'::text; end if;
  if v_mots >= 100 then v_codes := v_codes || 'MOTS_100'::text; end if;
  if v_mots >= 250 then v_codes := v_codes || 'MOTS_250'::text; end if;
  if v_genres >= 5 then v_codes := v_codes || 'TOUCHE_A_TOUT'::text; end if;
  if p_genre = 'CHRONO' and p_justes >= 12 then v_codes := v_codes || 'ECLAIR'::text; end if;
  if j.videos >= 1 then v_codes := v_codes || 'SPECTATEUR'::text; end if;
  if j.videos >= 10 then v_codes := v_codes || 'CINEPHILE'::text; end if;
  if j.objectifs >= 1 then v_codes := v_codes || 'JOURNEE_PLEINE'::text; end if;
  if j.objectifs >= 7 then v_codes := v_codes || 'SEMAINE_PLEINE'::text; end if;
  if j.miles >= 1000 then v_codes := v_codes || 'MILLE_MILES'::text; end if;
  if j.miles >= 5000 then v_codes := v_codes || 'GRAND_VOYAGEUR'::text; end if;

  with poses as (
    insert into public.tv_lg_jeu_tampons (user_id, code)
    select u, c from unnest(v_codes) c
    on conflict (user_id, code) do nothing
    returning code
  )
  select coalesce(array_agg(code), '{}') into v_nouveaux from poses;
  return v_nouveaux;
end;
$$;

-- ---------------------------------------------------------------- Fonctions de la personne connectée
create or replace function public.tv_lg_jeu_etat()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  return public.tv_lg_jeu_etat_de(u);
end;
$$;

-- Enregistre le questionnaire de goûts (première fois ou changement).
create or replace function public.tv_lg_jeu_gouts(p_langue text, p_niveau text, p_minutes integer, p_gouts text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  v_gouts text[];
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  if p_langue is null or p_langue not in ('de', 'en', 'fr', 'it') then
    raise exception 'Choisissez une langue.' using errcode = '22023';
  end if;
  if p_niveau is null or p_niveau not in ('DEBUTANT', 'BASES', 'MOYEN', 'AVANCE') then
    raise exception 'Choisissez votre niveau.' using errcode = '22023';
  end if;
  if p_minutes is null or p_minutes not in (5, 10, 15) then
    raise exception 'Choisissez votre temps par jour.' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_gouts
    from unnest(coalesce(p_gouts, '{}')) x
   where x = any (array['sport', 'musique', 'mangas', 'series', 'debats', 'cuisine', 'jeux', 'mode', 'tech', 'business']);
  if cardinality(v_gouts) < 1 then
    raise exception 'Choisissez au moins un centre d''intérêt.' using errcode = '22023';
  end if;

  insert into public.tv_lg_gouts (user_id, langue, niveau, minutes, gouts)
  values (u, p_langue, p_niveau, p_minutes, v_gouts)
  on conflict (user_id) do update
    set langue = excluded.langue, niveau = excluded.niveau, minutes = excluded.minutes, gouts = excluded.gouts, maj_le = now();
  insert into public.tv_lg_jeu_joueurs (user_id) values (u) on conflict (user_id) do nothing;
  return public.tv_lg_jeu_etat_de(u);
end;
$$;

-- Termine une mission : compte les miles, range les mots dans leurs boîtes, fait avancer la série, pose les tampons.
-- p_resultats = [{ "cle": "de/sport/m/der-ball", "juste": true }, …] (une ligne par réponse donnée).
create or replace function public.tv_lg_jeu_valider(p_rang integer, p_genre text, p_resultats jsonb, p_duree integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  v_jour date := public.tv_lg_jeu_jour();
  g public.tv_lg_gouts;
  v_quota integer;
  v_faites integer;
  v_total integer;
  v_justes integer;
  v_parfait boolean;
  v_miles integer;
  v_prime_objectif integer := 0;
  v_pointage jsonb;
  v_nouveaux text[];
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  if p_genre is null or p_genre not in ('MOT', 'DIALOGUE', 'ORDRE', 'VRAI_FAUX', 'CHRONO') or p_rang is null or p_rang not between 1 and 12 then
    raise exception 'Cette mission n''existe pas.' using errcode = '22023';
  end if;
  if p_resultats is null or jsonb_typeof(p_resultats) <> 'array' then
    raise exception 'Cette mission n''existe pas.' using errcode = '22023';
  end if;
  select * into g from public.tv_lg_gouts where user_id = u;
  if g.user_id is null then
    raise exception 'Choisissez d''abord votre langue et vos goûts.' using errcode = '22023';
  end if;

  -- Une seule opération à la fois par personne.
  insert into public.tv_lg_jeu_joueurs (user_id) values (u) on conflict (user_id) do nothing;
  perform 1 from public.tv_lg_jeu_joueurs where user_id = u for update;

  -- Mission déjà comptée aujourd'hui : on peut la rejouer, elle ne rapporte plus rien.
  if exists (select 1 from public.tv_lg_jeu_missions m where m.user_id = u and m.jour = v_jour and m.rang = p_rang) then
    return jsonb_build_object('dejaFaite', true, 'justes', 0, 'total', 0, 'miles', 0, 'parfait', false, 'primeSerie', 0, 'primeObjectif', 0,
      'premiereDuJour', false, 'jokerUtilise', false, 'jokerGagne', false, 'tampons', '[]'::jsonb, 'etat', public.tv_lg_jeu_etat_de(u));
  end if;

  if not coalesce(public.tv_complet_de(u), false) then
    v_quota := public.tv_lg_reglage('langues_missions_jour', 1);
    select count(*) into v_faites from public.tv_lg_jeu_missions m where m.user_id = u and m.jour = v_jour;
    if v_faites >= v_quota then
      raise exception 'Vos missions gratuites du jour sont faites. Revenez demain, ou abonnez-vous pour jouer sans limite.' using errcode = '42501';
    end if;
  end if;

  select count(*), count(*) filter (where x -> 'juste' = to_jsonb(true))
    into v_total, v_justes
    from jsonb_array_elements(p_resultats) x
   where jsonb_typeof(x) = 'object';
  if v_total < 1 or v_total > 40 then
    raise exception 'Cette mission n''existe pas.' using errcode = '22023';
  end if;
  v_parfait := v_justes = v_total and v_total >= 3;
  v_miles := (case when p_genre = 'CHRONO' then 5 else 10 end) * v_justes + (case when v_parfait then 15 else 0 end);

  v_pointage := public.tv_lg_jeu_pointer(u, v_jour);

  insert into public.tv_lg_jeu_missions (user_id, jour, rang, genre, langue, justes, total, duree_s, miles)
  values (u, v_jour, p_rang, p_genre, g.langue, v_justes, v_total, greatest(0, least(coalesce(p_duree, 0), 3600)), v_miles);

  -- Les boîtes : faux = retour en boîte 1 ; juste = boîte suivante, une seule fois par jour.
  insert into public.tv_lg_jeu_mots as w (user_id, cle, boite, justes, fautes, cree_le, vu_le)
  select u, r.cle, case when r.juste then 2 else 1 end, case when r.juste then 1 else 0 end, case when r.juste then 0 else 1 end, v_jour, v_jour
    from (
      select x ->> 'cle' as cle, bool_and(x -> 'juste' = to_jsonb(true)) as juste
        from jsonb_array_elements(p_resultats) x
       where jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'cle') = 'string'
       group by 1
    ) r
   where r.cle ~ '^(de|en|fr|it)/[a-z]{2,12}/[mdv]/[a-z0-9-]{1,48}$' and split_part(r.cle, '/', 1) = g.langue
  on conflict (user_id, cle) do update
    set boite = case when excluded.justes = 0 then 1 when w.vu_le = excluded.vu_le then w.boite else least(w.boite + 1, 5) end,
        justes = w.justes + excluded.justes,
        fautes = w.fautes + excluded.fautes,
        vu_le = excluded.vu_le;

  -- Objectif du jour atteint (une seule fois : au moment où le compte y arrive).
  select count(*) into v_faites from public.tv_lg_jeu_missions m where m.user_id = u and m.jour = v_jour;
  if v_faites = public.tv_lg_jeu_objectif(g.minutes) then
    v_prime_objectif := 30;
  end if;

  update public.tv_lg_jeu_joueurs
     set miles = miles + v_miles + v_prime_objectif,
         missions = missions + 1,
         parfaites = parfaites + (case when v_parfait then 1 else 0 end),
         objectifs = objectifs + (case when v_prime_objectif > 0 then 1 else 0 end),
         maj_le = now()
   where user_id = u;

  v_nouveaux := public.tv_lg_jeu_tamponner(u, p_genre, v_justes);

  return jsonb_build_object(
    'dejaFaite', false, 'justes', v_justes, 'total', v_total, 'miles', v_miles, 'parfait', v_parfait,
    'primeSerie', (v_pointage ->> 'prime')::integer, 'primeObjectif', v_prime_objectif,
    'premiereDuJour', v_pointage -> 'premiere', 'jokerUtilise', v_pointage -> 'jokerUtilise', 'jokerGagne', v_pointage -> 'jokerGagne',
    'tampons', to_jsonb(v_nouveaux), 'etat', public.tv_lg_jeu_etat_de(u));
end;
$$;

-- Note une activité faite en regardant une série ou une vidéo.
create or replace function public.tv_lg_jeu_video(p_ressource text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  v_jour date := public.tv_lg_jeu_jour();
  v_quota integer;
  v_faites integer;
  v_miles integer;
  v_pointage jsonb;
  v_nouveaux text[];
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  if p_ressource is null or p_ressource !~ '^[a-z0-9-]{3,60}$' then
    raise exception 'Cette vidéo n''existe pas.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.tv_lg_gouts where user_id = u) then
    raise exception 'Choisissez d''abord votre langue et vos goûts.' using errcode = '22023';
  end if;

  insert into public.tv_lg_jeu_joueurs (user_id) values (u) on conflict (user_id) do nothing;
  perform 1 from public.tv_lg_jeu_joueurs where user_id = u for update;

  if exists (select 1 from public.tv_lg_jeu_videos v where v.user_id = u and v.jour = v_jour and v.ressource = p_ressource) then
    return jsonb_build_object('dejaFaite', true, 'miles', 0, 'primeSerie', 0, 'premiereDuJour', false, 'jokerUtilise', false, 'jokerGagne', false,
      'tampons', '[]'::jsonb, 'etat', public.tv_lg_jeu_etat_de(u));
  end if;

  select count(*) into v_faites from public.tv_lg_jeu_videos v where v.user_id = u and v.jour = v_jour;
  if not coalesce(public.tv_complet_de(u), false) then
    v_quota := public.tv_lg_reglage('langues_videos_jour', 1);
    if v_faites >= v_quota then
      raise exception 'Votre activité vidéo gratuite du jour est faite. Revenez demain, ou abonnez-vous pour continuer.' using errcode = '42501';
    end if;
  end if;
  -- Trois activités vidéo par jour rapportent des miles ; les suivantes sont notées sans miles.
  v_miles := case when v_faites < 3 then 20 else 0 end;

  v_pointage := public.tv_lg_jeu_pointer(u, v_jour);
  insert into public.tv_lg_jeu_videos (user_id, ressource, jour, miles) values (u, p_ressource, v_jour, v_miles);
  update public.tv_lg_jeu_joueurs set miles = miles + v_miles, videos = videos + 1, maj_le = now() where user_id = u;
  v_nouveaux := public.tv_lg_jeu_tamponner(u, null, 0);

  return jsonb_build_object(
    'dejaFaite', false, 'miles', v_miles, 'primeSerie', (v_pointage ->> 'prime')::integer,
    'premiereDuJour', v_pointage -> 'premiere', 'jokerUtilise', v_pointage -> 'jokerUtilise', 'jokerGagne', v_pointage -> 'jokerGagne',
    'tampons', to_jsonb(v_nouveaux), 'etat', public.tv_lg_jeu_etat_de(u));
end;
$$;

-- ---------------------------------------------------------------- Droits
alter table public.tv_lg_gouts enable row level security;
alter table public.tv_lg_jeu_joueurs enable row level security;
alter table public.tv_lg_jeu_missions enable row level security;
alter table public.tv_lg_jeu_mots enable row level security;
alter table public.tv_lg_jeu_videos enable row level security;
alter table public.tv_lg_jeu_tampons enable row level security;

revoke all on public.tv_lg_gouts, public.tv_lg_jeu_joueurs, public.tv_lg_jeu_missions, public.tv_lg_jeu_mots,
  public.tv_lg_jeu_videos, public.tv_lg_jeu_tampons from anon, authenticated;

-- Lecture seulement : chaque personne voit ses lignes, l'administrateur voit tout. Toute écriture passe par les fonctions.
grant select on public.tv_lg_gouts, public.tv_lg_jeu_joueurs, public.tv_lg_jeu_missions, public.tv_lg_jeu_mots,
  public.tv_lg_jeu_videos, public.tv_lg_jeu_tampons to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['tv_lg_gouts', 'tv_lg_jeu_joueurs', 'tv_lg_jeu_missions', 'tv_lg_jeu_mots', 'tv_lg_jeu_videos', 'tv_lg_jeu_tampons'] loop
    execute format('drop policy if exists %I on public.%I', t || '_lire', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()) or (select public.tv_est_admin()))', t || '_lire', t);
  end loop;
end $$;

create index if not exists tv_lg_jeu_missions_jour on public.tv_lg_jeu_missions (jour);

-- Fonctions internes : personne ne les appelle depuis l'extérieur.
revoke all on function public.tv_lg_jeu_jour() from public, anon, authenticated;
revoke all on function public.tv_lg_jeu_objectif(integer) from public, anon, authenticated;
revoke all on function public.tv_lg_jeu_etat_de(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_jeu_pointer(uuid, date) from public, anon, authenticated;
revoke all on function public.tv_lg_jeu_tamponner(uuid, text, integer) from public, anon, authenticated;

-- Fonctions de la personne connectée.
revoke all on function public.tv_lg_jeu_etat() from public, anon;
grant execute on function public.tv_lg_jeu_etat() to authenticated;
revoke all on function public.tv_lg_jeu_gouts(text, text, integer, text[]) from public, anon;
grant execute on function public.tv_lg_jeu_gouts(text, text, integer, text[]) to authenticated;
revoke all on function public.tv_lg_jeu_valider(integer, text, jsonb, integer) from public, anon;
grant execute on function public.tv_lg_jeu_valider(integer, text, jsonb, integer) to authenticated;
revoke all on function public.tv_lg_jeu_video(text) from public, anon;
grant execute on function public.tv_lg_jeu_video(text) to authenticated;
