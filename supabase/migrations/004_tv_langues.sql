-- SMART TRAVEL : académie de langues. Toutes les tables portent le préfixe tv_lg_.
-- Principes :
--   * tous les sujets sont ORIGINAUX, écrits au format exact de chaque examen : aucun sujet officiel n'est recopié ;
--   * une bonne réponse ne sort JAMAIS de la base avant que la personne ait répondu : les sujets, les textes
--     et les questions ne se lisent pas directement, tout passe par les fonctions tv_lg_* ;
--   * le temps de l'examen blanc est compté ICI (limite_le), jamais dans le navigateur ;
--   * essai et abonnés : tout est ouvert ; essai terminé : entraînement limité par jour (réglages ci-dessous).

insert into public.tv_reglages (cle, valeur, note) values
  ('langues_entrainement_jour', '10', 'Académie de langues, après la fin de l''essai : nombre de questions d''entraînement ouvertes par jour.'),
  ('langues_examens_expire', '0', 'Académie de langues, après la fin de l''essai : nombre d''examens blancs ouverts par jour (0 = réservés aux abonnés).')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------- Formats
create table if not exists public.tv_lg_examens (
  code text primary key check (code ~ '^[A-Z0-9_]{2,30}$'),
  nom text not null,
  langue text not null check (langue in ('fr', 'de', 'en')),
  pays text[] not null default '{}',
  ordre integer not null default 0,
  actif boolean not null default true
);

create table if not exists public.tv_lg_epreuves (
  examen text not null references public.tv_lg_examens (code) on update cascade on delete cascade,
  code text not null check (code ~ '^[A-Z0-9_]{2,20}$'),
  nom text not null,
  competence text not null check (competence in ('CE', 'CO', 'EE', 'EO', 'LANGUE')),
  questions integer not null check (questions between 1 and 200),
  duree_minutes integer not null check (duree_minutes between 1 and 300),
  ordre integer not null default 0,
  primary key (examen, code)
);

-- ---------------------------------------------------------------- Sujets (originaux)
-- Un sujet = une série complète pour une épreuve (par exemple 39 questions de compréhension écrite).
create table if not exists public.tv_lg_sujets (
  id uuid primary key default gen_random_uuid(),
  examen text not null,
  epreuve text not null,
  numero integer not null check (numero between 1 and 999),
  titre text not null default '',
  publie boolean not null default false,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (examen, epreuve, numero),
  foreign key (examen, epreuve) references public.tv_lg_epreuves (examen, code) on update cascade on delete cascade
);

-- Les documents à lire (annonce, courriel, article…). Un texte peut servir à plusieurs questions.
create table if not exists public.tv_lg_textes (
  id uuid primary key default gen_random_uuid(),
  sujet_id uuid not null references public.tv_lg_sujets (id) on delete cascade,
  ordre integer not null check (ordre between 1 and 200),
  genre text not null default '',
  titre text not null default '',
  contenu text not null check (char_length(contenu) between 1 and 6000),
  unique (sujet_id, ordre)
);

-- Chaque question porte son niveau, sa compétence, sa bonne réponse, l'explication de la bonne réponse
-- et une explication pour chacun des autres choix.
create table if not exists public.tv_lg_questions (
  id uuid primary key default gen_random_uuid(),
  sujet_id uuid not null references public.tv_lg_sujets (id) on delete cascade,
  texte_id uuid references public.tv_lg_textes (id) on delete set null,
  ordre integer not null check (ordre between 1 and 200),
  partie integer not null default 1 check (partie between 1 and 20),
  niveau text not null check (niveau in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  competence text not null default '',
  enonce text not null,
  choix jsonb not null check (jsonb_typeof(choix) = 'array' and jsonb_array_length(choix) between 2 and 8),
  bonne text not null,
  explication text not null,
  explications jsonb not null default '{}'::jsonb check (jsonb_typeof(explications) = 'object'),
  unique (sujet_id, ordre)
);
create index if not exists tv_lg_questions_texte on public.tv_lg_questions (texte_id);

-- ---------------------------------------------------------------- Passages et réponses
create table if not exists public.tv_lg_passages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('ENTRAINEMENT', 'EXAMEN', 'REVISION')),
  examen text not null,
  epreuve text not null,
  sujet_id uuid references public.tv_lg_sujets (id) on delete set null,
  partie integer,
  questions uuid[] not null check (cardinality(questions) between 1 and 200),
  commence_le timestamptz not null default now(),
  limite_le timestamptz,
  termine_le timestamptz,
  bilan jsonb,
  check (mode <> 'EXAMEN' or limite_le is not null)
);
create index if not exists tv_lg_passages_personne on public.tv_lg_passages (user_id, examen, epreuve, commence_le desc);
create index if not exists tv_lg_passages_sujet on public.tv_lg_passages (sujet_id);

-- choix vide = question laissée sans réponse à la fin d'un examen blanc.
create table if not exists public.tv_lg_reponses (
  passage_id uuid not null references public.tv_lg_passages (id) on delete cascade,
  question_id uuid not null references public.tv_lg_questions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  choix text not null default '',
  juste boolean not null default false,
  -- Heure réelle de la réponse (et non celle du début de l'opération) : c'est elle qui dit quelle réponse est la dernière.
  repondu_le timestamptz not null default clock_timestamp(),
  primary key (passage_id, question_id)
);
create index if not exists tv_lg_reponses_personne on public.tv_lg_reponses (user_id, question_id, repondu_le desc);
create index if not exists tv_lg_reponses_question on public.tv_lg_reponses (question_id);

-- ---------------------------------------------------------------- Fonctions internes (jamais appelées par le navigateur)
create or replace function public.tv_lg_reglage(p_cle text, p_defaut integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (r.valeur #>> '{}')::integer from public.tv_reglages r where r.cle = p_cle), p_defaut);
$$;

-- Questions d'entraînement et de révision déjà faites aujourd'hui (heure de Douala).
create or replace function public.tv_lg_faites_aujourdhui(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.tv_lg_reponses r
    join public.tv_lg_passages p on p.id = r.passage_id
   where r.user_id = p_user and p.mode <> 'EXAMEN' and r.choix <> ''
     and (r.repondu_le at time zone 'Africa/Douala')::date = (now() at time zone 'Africa/Douala')::date;
$$;

-- Les erreurs à revoir : les questions dont la DERNIÈRE réponse de la personne est fausse.
create or replace function public.tv_lg_erreurs(p_user uuid, p_examen text, p_epreuve text)
returns table (question_id uuid, vu_le timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.question_id, d.repondu_le
    from (
      select distinct on (r.question_id) r.question_id, r.juste, r.repondu_le
        from public.tv_lg_reponses r
        join public.tv_lg_questions q on q.id = r.question_id
        join public.tv_lg_sujets s on s.id = q.sujet_id
       where r.user_id = p_user and s.examen = p_examen and s.epreuve = p_epreuve and s.publie
       order by r.question_id, r.repondu_le desc
    ) d
   where not d.juste;
$$;

-- Le bilan d'un passage : bonnes réponses au total, par niveau, par partie et par compétence.
create or replace function public.tv_lg_bilan(p_passage uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select x.niveau, x.partie, x.competence, coalesce(r.juste, false) as juste, coalesce(r.choix, '') <> '' as repondue
      from public.tv_lg_passages p
      cross join lateral unnest(p.questions) as o(id)
      join public.tv_lg_questions x on x.id = o.id
      left join public.tv_lg_reponses r on r.passage_id = p.id and r.question_id = x.id
     where p.id = p_passage
  )
  select jsonb_build_object(
    'total', (select count(*) from q),
    'repondues', (select count(*) from q where repondue),
    'justes', (select count(*) from q where juste),
    'parNiveau', coalesce((select jsonb_object_agg(a.niveau, jsonb_build_object('total', a.t, 'justes', a.j))
                             from (select niveau, count(*) as t, count(*) filter (where juste) as j from q group by niveau) a), '{}'::jsonb),
    'parPartie', coalesce((select jsonb_object_agg(a.partie::text, jsonb_build_object('total', a.t, 'justes', a.j))
                             from (select partie, count(*) as t, count(*) filter (where juste) as j from q group by partie) a), '{}'::jsonb),
    'parCompetence', coalesce((select jsonb_object_agg(a.competence, jsonb_build_object('total', a.t, 'justes', a.j))
                                 from (select competence, count(*) as t, count(*) filter (where juste) as j from q group by competence) a), '{}'::jsonb)
  );
$$;

-- Clôture d'un passage. À la fin d'un examen blanc, une question sans réponse compte comme une erreur à revoir.
create or replace function public.tv_lg_clore(p_passage uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.tv_lg_passages;
begin
  select * into p from public.tv_lg_passages where id = p_passage for update;
  if not found or p.termine_le is not null then
    return;
  end if;
  if p.mode = 'EXAMEN' then
    insert into public.tv_lg_reponses (passage_id, question_id, user_id, choix, juste)
    select p.id, o.id, p.user_id, '', false
      from unnest(p.questions) as o(id)
      join public.tv_lg_questions x on x.id = o.id
    on conflict (passage_id, question_id) do nothing;
  end if;
  update public.tv_lg_passages
     set termine_le = now(), bilan = public.tv_lg_bilan(p.id)
   where id = p.id;
end;
$$;

-- Ce que le navigateur reçoit d'un passage. La correction d'une question n'y figure que si la personne
-- y a déjà répondu (entraînement, révision) ou si le passage est terminé (examen blanc).
create or replace function public.tv_lg_etat(p_passage uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.tv_lg_passages;
  fini boolean;
begin
  select * into p from public.tv_lg_passages where id = p_passage;
  if not found then
    return null;
  end if;
  fini := p.termine_le is not null;
  return jsonb_build_object(
    'id', p.id,
    'mode', p.mode,
    'examen', p.examen,
    'epreuve', p.epreuve,
    'partie', p.partie,
    'sujet', (select jsonb_build_object('numero', s.numero, 'titre', s.titre) from public.tv_lg_sujets s where s.id = p.sujet_id),
    'commenceLe', p.commence_le,
    'limiteLe', p.limite_le,
    'termineLe', p.termine_le,
    'maintenant', now(),
    'termine', fini,
    'bilan', p.bilan,
    'textes', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'genre', t.genre, 'titre', t.titre, 'contenu', t.contenu) order by t.sujet_id, t.ordre)
        from public.tv_lg_textes t
       where t.id in (select x.texte_id from public.tv_lg_questions x where x.id = any (p.questions))), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', x.id,
               'numero', o.pos,
               'partie', x.partie,
               'niveau', x.niveau,
               'competence', x.competence,
               'texteId', x.texte_id,
               'enonce', x.enonce,
               'choix', x.choix,
               'reponse', nullif(r.choix, ''),
               'correction', case when fini or (p.mode <> 'EXAMEN' and r.question_id is not null) then
                 jsonb_build_object('bonne', x.bonne, 'juste', coalesce(r.juste, false), 'explication', x.explication, 'explications', x.explications)
               end
             ) order by o.pos)
        from unnest(p.questions) with ordinality as o(id, pos)
        join public.tv_lg_questions x on x.id = o.id
        left join public.tv_lg_reponses r on r.passage_id = p.id and r.question_id = x.id), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------- Fonctions de la personne connectée
-- Ce qui est jouable, où en est la personne, et ce que son accès lui ouvre.
create or replace function public.tv_lg_catalogue()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  -- Un examen blanc dont le temps est écoulé est clos avant d'être listé.
  perform public.tv_lg_clore(z.id)
     from public.tv_lg_passages z
    where z.user_id = u and z.mode = 'EXAMEN' and z.termine_le is null and now() > z.limite_le + interval '20 seconds';

  return jsonb_build_object(
    'profil', pr.user_id is not null,
    'acces', public.tv_acces_de(u),
    'destination', pr.destination,
    'projet', pr.projet,
    'testLangue', (select x.test_langue from public.tv_procedures x
                    where x.destination = pr.destination and x.projet = pr.projet and x.publie and x.depart in (pr.pays_depart, 'CM')
                    order by (x.depart = pr.pays_depart) desc limit 1),
    'entrainementJour', public.tv_lg_reglage('langues_entrainement_jour', 10),
    'examensApresEssai', public.tv_lg_reglage('langues_examens_expire', 0),
    'faitesAujourdhui', public.tv_lg_faites_aujourdhui(u),
    'epreuves', coalesce((
      select jsonb_agg(jsonb_build_object(
               'examen', e.examen,
               'epreuve', e.code,
               'sujets', (select count(*) from public.tv_lg_sujets s where s.examen = e.examen and s.epreuve = e.code and s.publie),
               'erreurs', (select count(*) from public.tv_lg_erreurs(u, e.examen, e.code)),
               'enCours', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'id', z.id, 'mode', z.mode, 'partie', z.partie, 'commenceLe', z.commence_le, 'limiteLe', z.limite_le,
                          'total', cardinality(z.questions),
                          'repondues', (select count(*) from public.tv_lg_reponses r where r.passage_id = z.id and r.choix <> '')
                        ) order by z.commence_le desc)
                   from public.tv_lg_passages z
                  where z.user_id = u and z.examen = e.examen and z.epreuve = e.code and z.termine_le is null), '[]'::jsonb),
               'resultats', coalesce((
                 select jsonb_agg(jsonb_build_object('id', d.id, 'termineLe', d.termine_le, 'bilan', d.bilan) order by d.termine_le desc)
                   from (select z.id, z.termine_le, z.bilan
                           from public.tv_lg_passages z
                          where z.user_id = u and z.examen = e.examen and z.epreuve = e.code and z.mode = 'EXAMEN' and z.termine_le is not null
                          order by z.termine_le desc limit 5) d), '[]'::jsonb)
             ) order by ex.ordre, e.ordre)
        from public.tv_lg_epreuves e
        join public.tv_lg_examens ex on ex.code = e.examen and ex.actif
       where exists (select 1 from public.tv_lg_sujets s where s.examen = e.examen and s.epreuve = e.code and s.publie)), '[]'::jsonb)
  );
end;
$$;

-- Ouvrir un passage : entraînement corrigé, examen blanc minuté ou révision des erreurs.
create or replace function public.tv_lg_commencer(p_examen text, p_epreuve text, p_mode text, p_partie integer default null, p_sujet integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  ep public.tv_lg_epreuves;
  su public.tv_lg_sujets;
  ancien public.tv_lg_passages;
  pid uuid;
  ids uuid[];
  quota integer;
  faites integer;
  v_partie integer := case when p_mode = 'ENTRAINEMENT' then p_partie else null end;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  if p_mode is null or p_mode not in ('ENTRAINEMENT', 'EXAMEN', 'REVISION') then
    raise exception 'Mode inconnu.' using errcode = '22023';
  end if;
  select * into ep from public.tv_lg_epreuves where examen = p_examen and code = p_epreuve;
  if not found then
    raise exception 'Épreuve introuvable.' using errcode = 'P0002';
  end if;

  -- Un passage du même genre est déjà ouvert : on le reprend. Un examen blanc dont le temps est écoulé est clos.
  for ancien in
    select * from public.tv_lg_passages z
     where z.user_id = u and z.examen = p_examen and z.epreuve = p_epreuve and z.mode = p_mode and z.termine_le is null
       and z.partie is not distinct from v_partie
     order by z.commence_le desc
  loop
    if p_mode = 'REVISION' or pid is not null or (ancien.mode = 'EXAMEN' and now() > ancien.limite_le + interval '20 seconds') then
      perform public.tv_lg_clore(ancien.id);
    else
      pid := ancien.id;
    end if;
  end loop;
  if pid is not null then
    return public.tv_lg_etat(pid);
  end if;

  -- Essai terminé sans abonnement : l'entraînement est limité, l'examen blanc suit son propre réglage.
  if public.tv_acces_de(u) = 'EXPIRE' then
    if p_mode = 'EXAMEN' then
      quota := public.tv_lg_reglage('langues_examens_expire', 0);
      select count(*) into faites from public.tv_lg_passages z
       where z.user_id = u and z.mode = 'EXAMEN'
         and (z.commence_le at time zone 'Africa/Douala')::date = (now() at time zone 'Africa/Douala')::date;
      if faites >= quota then
        raise exception 'L''examen blanc est réservé aux abonnés.' using errcode = '42501';
      end if;
    else
      quota := public.tv_lg_reglage('langues_entrainement_jour', 10);
      if public.tv_lg_faites_aujourdhui(u) >= quota then
        raise exception 'Vous avez fait vos % questions gratuites du jour. Revenez demain, ou abonnez-vous pour continuer.', quota using errcode = '42501';
      end if;
    end if;
  end if;

  if p_mode = 'REVISION' then
    select array_agg(d.question_id order by d.vu_le) into ids
      from (select e.question_id, e.vu_le from public.tv_lg_erreurs(u, p_examen, p_epreuve) e order by e.vu_le limit 20) d;
    if ids is null then
      raise exception 'Aucune erreur à revoir pour cette épreuve.' using errcode = 'P0002';
    end if;
  else
    -- Le sujet demandé, sinon celui que la personne n'a pas encore passé dans ce mode, sinon le plus ancien.
    select s.* into su
      from public.tv_lg_sujets s
     where s.examen = p_examen and s.epreuve = p_epreuve and s.publie and (p_sujet is null or s.numero = p_sujet)
     order by (select max(z.commence_le) from public.tv_lg_passages z where z.user_id = u and z.sujet_id = s.id and z.mode = p_mode) asc nulls first, s.numero
     limit 1;
    if not found then
      raise exception 'Aucun sujet n''est encore ouvert pour cette épreuve.' using errcode = 'P0002';
    end if;
    select array_agg(q.id order by q.ordre) into ids
      from public.tv_lg_questions q
     where q.sujet_id = su.id and (p_mode = 'EXAMEN' or v_partie is null or q.partie = v_partie);
    if ids is null then
      raise exception 'Cette partie n''existe pas dans ce sujet.' using errcode = 'P0002';
    end if;
  end if;

  insert into public.tv_lg_passages (user_id, mode, examen, epreuve, sujet_id, partie, questions, limite_le)
  values (u, p_mode, p_examen, p_epreuve, su.id, v_partie, ids,
          case when p_mode = 'EXAMEN' then now() + make_interval(mins => ep.duree_minutes) end)
  returning id into pid;
  return public.tv_lg_etat(pid);
end;
$$;

-- Répondre à une question.
--   Entraînement et révision : la première réponse compte, et la correction revient aussitôt.
--   Examen blanc : la réponse est gardée (elle peut être changée jusqu'à la fin), sans aucune correction.
create or replace function public.tv_lg_repondre(p_passage uuid, p_question uuid, p_choix text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  p public.tv_lg_passages;
  q public.tv_lg_questions;
  r public.tv_lg_reponses;
  quota integer;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into p from public.tv_lg_passages where id = p_passage and user_id = u for update;
  if not found then
    raise exception 'Passage introuvable.' using errcode = 'P0002';
  end if;
  if p.termine_le is not null then
    return jsonb_build_object('termine', true, 'etat', public.tv_lg_etat(p.id));
  end if;
  if p_question is null or not (p_question = any (p.questions)) then
    raise exception 'Cette question ne fait pas partie du passage.' using errcode = '22023';
  end if;
  select * into q from public.tv_lg_questions where id = p_question;
  if not found or not exists (select 1 from jsonb_array_elements(q.choix) c where c ->> 'cle' = p_choix) then
    raise exception 'Choix inconnu.' using errcode = '22023';
  end if;

  if p.mode = 'EXAMEN' then
    if now() > p.limite_le + interval '20 seconds' then
      perform public.tv_lg_clore(p.id);
      return jsonb_build_object('termine', true, 'etat', public.tv_lg_etat(p.id));
    end if;
    insert into public.tv_lg_reponses (passage_id, question_id, user_id, choix, juste)
    values (p.id, q.id, u, p_choix, p_choix = q.bonne)
    on conflict (passage_id, question_id) do update set choix = excluded.choix, juste = excluded.juste, repondu_le = clock_timestamp();
    return jsonb_build_object('termine', false, 'question', q.id, 'reponse', p_choix);
  end if;

  select * into r from public.tv_lg_reponses where passage_id = p.id and question_id = q.id;
  if not found then
    if public.tv_acces_de(u) = 'EXPIRE' then
      quota := public.tv_lg_reglage('langues_entrainement_jour', 10);
      if public.tv_lg_faites_aujourdhui(u) >= quota then
        raise exception 'Vous avez fait vos % questions gratuites du jour. Revenez demain, ou abonnez-vous pour continuer.', quota using errcode = '42501';
      end if;
    end if;
    insert into public.tv_lg_reponses (passage_id, question_id, user_id, choix, juste)
    values (p.id, q.id, u, p_choix, p_choix = q.bonne)
    returning * into r;
  end if;
  return jsonb_build_object(
    'termine', false,
    'question', q.id,
    'reponse', r.choix,
    'correction', jsonb_build_object('bonne', q.bonne, 'juste', r.juste, 'explication', q.explication, 'explications', q.explications)
  );
end;
$$;

-- Terminer un passage et recevoir la correction complète.
-- Pour un examen blanc, le navigateur peut joindre toutes ses réponses (au cas où un envoi se serait perdu en route) :
-- elles ne sont acceptées que dans le temps imparti.
create or replace function public.tv_lg_terminer(p_passage uuid, p_reponses jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  p public.tv_lg_passages;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into p from public.tv_lg_passages where id = p_passage and user_id = u for update;
  if not found then
    raise exception 'Passage introuvable.' using errcode = 'P0002';
  end if;
  if p.termine_le is null then
    if p.mode = 'EXAMEN' and p_reponses is not null and jsonb_typeof(p_reponses) = 'object'
       and pg_column_size(p_reponses) < 20000 and now() <= p.limite_le + interval '20 seconds' then
      insert into public.tv_lg_reponses (passage_id, question_id, user_id, choix, juste)
      select p.id, q.id, u, e.value, e.value = q.bonne
        from jsonb_each_text(p_reponses) e
        join public.tv_lg_questions q on q.id::text = e.key
       where q.id = any (p.questions)
         and exists (select 1 from jsonb_array_elements(q.choix) c where c ->> 'cle' = e.value)
      on conflict (passage_id, question_id) do update set choix = excluded.choix, juste = excluded.juste, repondu_le = clock_timestamp();
    end if;
    perform public.tv_lg_clore(p.id);
  end if;
  return public.tv_lg_etat(p.id);
end;
$$;

-- Relire un passage (reprise après une coupure, ou relecture d'une correction).
create or replace function public.tv_lg_passage(p_passage uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  p public.tv_lg_passages;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into p from public.tv_lg_passages where id = p_passage and user_id = u;
  if not found then
    raise exception 'Passage introuvable.' using errcode = 'P0002';
  end if;
  if p.termine_le is null and p.mode = 'EXAMEN' and now() > p.limite_le + interval '20 seconds' then
    perform public.tv_lg_clore(p.id);
  end if;
  return public.tv_lg_etat(p.id);
end;
$$;

-- ---------------------------------------------------------------- Versement des formats et des sujets
-- Réservé à l'administrateur, au service et à l'accès direct à la base. Aucune clé, aucun accès public.
create or replace function public.tv_lg_importer(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ex jsonb;
  ep jsonb;
  su jsonb;
  t jsonb;
  q jsonb;
  sid uuid;
  attendu integer;
  n integer;
  n_ex integer := 0;
  n_ep integer := 0;
  n_su integer := 0;
  n_tx integer := 0;
  n_q integer := 0;
begin
  if not (
    coalesce((select auth.role()), '') = 'service_role'
    or public.tv_est_admin()
    or session_user in ('postgres', 'supabase_admin')
  ) then
    raise exception 'Import interdit.' using errcode = '42501';
  end if;

  for ex in select * from jsonb_array_elements(coalesce(p -> 'examens', '[]'::jsonb)) loop
    insert into public.tv_lg_examens (code, nom, langue, pays, ordre)
    values (ex ->> 'code', ex ->> 'nom', ex ->> 'langue',
            coalesce((select array_agg(v) from jsonb_array_elements_text(coalesce(ex -> 'pays', '[]'::jsonb)) v), '{}'),
            coalesce((ex ->> 'ordre')::integer, 0))
    on conflict (code) do update set nom = excluded.nom, langue = excluded.langue, pays = excluded.pays, ordre = excluded.ordre;
    n_ex := n_ex + 1;
    for ep in select * from jsonb_array_elements(coalesce(ex -> 'epreuves', '[]'::jsonb)) loop
      insert into public.tv_lg_epreuves (examen, code, nom, competence, questions, duree_minutes, ordre)
      values (ex ->> 'code', ep ->> 'code', ep ->> 'nom', ep ->> 'competence', (ep ->> 'questions')::integer,
              (ep ->> 'duree')::integer, coalesce((ep ->> 'ordre')::integer, 0))
      on conflict (examen, code) do update
         set nom = excluded.nom, competence = excluded.competence, questions = excluded.questions,
             duree_minutes = excluded.duree_minutes, ordre = excluded.ordre;
      n_ep := n_ep + 1;
    end loop;
  end loop;

  for su in select * from jsonb_array_elements(coalesce(p -> 'sujets', '[]'::jsonb)) loop
    insert into public.tv_lg_sujets (examen, epreuve, numero, titre)
    values (su ->> 'examen', su ->> 'epreuve', (su ->> 'numero')::integer, coalesce(su ->> 'titre', ''))
    on conflict (examen, epreuve, numero) do update set titre = excluded.titre, maj_le = now()
    returning id into sid;
    n_su := n_su + 1;

    for t in select * from jsonb_array_elements(coalesce(su -> 'textes', '[]'::jsonb)) loop
      insert into public.tv_lg_textes (sujet_id, ordre, genre, titre, contenu)
      values (sid, (t ->> 'ordre')::integer, coalesce(t ->> 'genre', ''), coalesce(t ->> 'titre', ''), t ->> 'contenu')
      on conflict (sujet_id, ordre) do update set genre = excluded.genre, titre = excluded.titre, contenu = excluded.contenu;
      n_tx := n_tx + 1;
    end loop;

    for q in select * from jsonb_array_elements(coalesce(su -> 'questions', '[]'::jsonb)) loop
      if not exists (select 1 from jsonb_array_elements(q -> 'choix') c where c ->> 'cle' = q ->> 'bonne') then
        raise exception 'Sujet % %, question % : la bonne réponse n''est pas dans les choix.', su ->> 'examen', su ->> 'epreuve', q ->> 'ordre';
      end if;
      if exists (select 1 from jsonb_array_elements(q -> 'choix') c
                  where c ->> 'cle' <> q ->> 'bonne' and coalesce(q -> 'explications' ->> (c ->> 'cle'), '') = '') then
        raise exception 'Sujet % %, question % : il manque l''explication d''un choix.', su ->> 'examen', su ->> 'epreuve', q ->> 'ordre';
      end if;
      insert into public.tv_lg_questions (sujet_id, texte_id, ordre, partie, niveau, competence, enonce, choix, bonne, explication, explications)
      values (sid,
              (select x.id from public.tv_lg_textes x where x.sujet_id = sid and x.ordre = (q ->> 'texte')::integer),
              (q ->> 'ordre')::integer, coalesce((q ->> 'partie')::integer, 1), q ->> 'niveau', coalesce(q ->> 'competence', ''),
              q ->> 'enonce', q -> 'choix', q ->> 'bonne', q ->> 'explication', coalesce(q -> 'explications', '{}'::jsonb))
      on conflict (sujet_id, ordre) do update
         set texte_id = excluded.texte_id, partie = excluded.partie, niveau = excluded.niveau, competence = excluded.competence,
             enonce = excluded.enonce, choix = excluded.choix, bonne = excluded.bonne, explication = excluded.explication,
             explications = excluded.explications;
      n_q := n_q + 1;
    end loop;

    -- Ce qui n'est plus dans le fichier disparaît de la base.
    delete from public.tv_lg_questions x
     where x.sujet_id = sid
       and not exists (select 1 from jsonb_array_elements(coalesce(su -> 'questions', '[]'::jsonb)) y where (y ->> 'ordre')::integer = x.ordre);
    delete from public.tv_lg_textes x
     where x.sujet_id = sid
       and not exists (select 1 from jsonb_array_elements(coalesce(su -> 'textes', '[]'::jsonb)) y where (y ->> 'ordre')::integer = x.ordre);

    -- Un sujet n'est publié que complet : le nombre exact de questions de l'épreuve.
    select e.questions into attendu from public.tv_lg_epreuves e where e.examen = su ->> 'examen' and e.code = su ->> 'epreuve';
    select count(*) into n from public.tv_lg_questions x where x.sujet_id = sid;
    if coalesce((su ->> 'publie')::boolean, false) and n <> attendu then
      raise exception 'Sujet % % n° % : % questions au lieu de %.', su ->> 'examen', su ->> 'epreuve', su ->> 'numero', n, attendu;
    end if;
    update public.tv_lg_sujets set publie = coalesce((su ->> 'publie')::boolean, false) where id = sid;
  end loop;

  return jsonb_build_object('examens', n_ex, 'epreuves', n_ep, 'sujets', n_su, 'textes', n_tx, 'questions', n_q);
end;
$$;

-- ---------------------------------------------------------------- Droits
alter table public.tv_lg_examens enable row level security;
alter table public.tv_lg_epreuves enable row level security;
alter table public.tv_lg_sujets enable row level security;
alter table public.tv_lg_textes enable row level security;
alter table public.tv_lg_questions enable row level security;
alter table public.tv_lg_passages enable row level security;
alter table public.tv_lg_reponses enable row level security;

revoke all on public.tv_lg_examens, public.tv_lg_epreuves, public.tv_lg_sujets, public.tv_lg_textes, public.tv_lg_questions,
  public.tv_lg_passages, public.tv_lg_reponses from anon, authenticated;

-- La liste des examens et de leurs épreuves est publique (aucune question dedans).
grant select on public.tv_lg_examens, public.tv_lg_epreuves to anon, authenticated;
drop policy if exists tv_lg_examens_lire on public.tv_lg_examens;
create policy tv_lg_examens_lire on public.tv_lg_examens for select to anon, authenticated using (actif or (select public.tv_est_admin()));
drop policy if exists tv_lg_epreuves_lire on public.tv_lg_epreuves;
create policy tv_lg_epreuves_lire on public.tv_lg_epreuves for select to anon, authenticated using (true);

-- Sujets, textes, questions, passages et réponses : jamais lus directement, sauf par l'administrateur.
grant select, insert, update, delete on public.tv_lg_examens, public.tv_lg_epreuves, public.tv_lg_sujets, public.tv_lg_textes,
  public.tv_lg_questions to authenticated;
grant select on public.tv_lg_passages, public.tv_lg_reponses to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['tv_lg_examens', 'tv_lg_epreuves', 'tv_lg_sujets', 'tv_lg_textes', 'tv_lg_questions'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.tv_est_admin())) with check ((select public.tv_est_admin()))', t || '_admin', t);
  end loop;
  foreach t in array array['tv_lg_passages', 'tv_lg_reponses'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.tv_est_admin()))', t || '_admin', t);
  end loop;
end $$;

-- Fonctions internes : personne ne les appelle depuis l'extérieur.
revoke all on function public.tv_lg_reglage(text, integer) from public, anon, authenticated;
revoke all on function public.tv_lg_faites_aujourdhui(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_erreurs(uuid, text, text) from public, anon, authenticated;
revoke all on function public.tv_lg_bilan(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_clore(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_etat(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_importer(jsonb) from public, anon, authenticated;
grant execute on function public.tv_lg_importer(jsonb) to service_role;

-- Fonctions de la personne connectée.
revoke all on function public.tv_lg_catalogue() from public, anon;
grant execute on function public.tv_lg_catalogue() to authenticated;
revoke all on function public.tv_lg_commencer(text, text, text, integer, integer) from public, anon;
grant execute on function public.tv_lg_commencer(text, text, text, integer, integer) to authenticated;
revoke all on function public.tv_lg_repondre(uuid, uuid, text) from public, anon;
grant execute on function public.tv_lg_repondre(uuid, uuid, text) to authenticated;
revoke all on function public.tv_lg_terminer(uuid, jsonb) from public, anon;
grant execute on function public.tv_lg_terminer(uuid, jsonb) to authenticated;
revoke all on function public.tv_lg_passage(uuid) from public, anon;
grant execute on function public.tv_lg_passage(uuid) to authenticated;
