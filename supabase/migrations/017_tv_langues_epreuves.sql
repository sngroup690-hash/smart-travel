-- SMART TRAVEL : académie de langues, TOUTES les épreuves (demande de Frank du 16/11/2026 : « tout doit être à jour »).
--   * écoutes : chaque texte d'écoute garde ses répliques ; le relais en fabrique l'enregistrement (voix neuronales) une seule
--     fois, le range dans le seau public « travel-langues » et note son adresse ici ; la transcription ne sort qu'après la réponse ;
--   * expression écrite et orale : des tâches (consigne, documents, points imposés, rôle de l'examinateur) ; la personne écrit
--     ou parle, le relais transcrit (Whisper de Groq) et corrige sur la grille officielle (IA gratuites), la correction est rangée ici ;
--   * ce qui ne doit pas arriver dans le navigateur avant la fin (réponses du formulaire, informations de l'examinateur)
--     ne sort que par les fonctions réservées au relais (clé de service) ;
--   * accès : formule Complet ou essai = tout ; sinon entraînement limité (même règle que l'emploi, le CV et le guide).

insert into public.tv_reglages (cle, valeur, note) values
  ('langues_corrections_jour', '30', 'Académie de langues : corrections de l''écrit et de l''oral par l''IA, par jour et par personne (formule Complet et essai).'),
  ('langues_corrections_limite', '1', 'Académie de langues : corrections de l''écrit et de l''oral par l''IA, par jour, sans la formule Complet.')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------- Tables
-- Associations (Goethe : 10 annonces + « aucune ») : jusqu'à 12 choix.
alter table public.tv_lg_questions drop constraint if exists tv_lg_questions_choix_check;
alter table public.tv_lg_questions add constraint tv_lg_questions_choix_check
  check (jsonb_typeof(choix) = 'array' and jsonb_array_length(choix) between 2 and 12);

-- Écoutes. contenu = la transcription (fabriquée à partir des répliques par scripts/langues.mjs).
alter table public.tv_lg_textes drop constraint if exists tv_lg_textes_contenu_check;
alter table public.tv_lg_textes add constraint tv_lg_textes_contenu_check check (char_length(contenu) between 1 and 12000);
alter table public.tv_lg_textes add column if not exists audio jsonb check (audio is null or jsonb_typeof(audio -> 'repliques') = 'array');
alter table public.tv_lg_textes add column if not exists ecoutes smallint check (ecoutes between 1 and 5);
alter table public.tv_lg_textes add column if not exists audio_url text check (audio_url is null or audio_url ~ '^https://');
alter table public.tv_lg_textes add column if not exists audio_secondes numeric check (audio_secondes is null or audio_secondes between 0 and 3600);

-- La grille de chaque épreuve (production, notation, critères, parties), lue par le relais pour corriger.
alter table public.tv_lg_epreuves add column if not exists grille jsonb;

create table if not exists public.tv_lg_taches (
  id uuid primary key default gen_random_uuid(),
  sujet_id uuid not null references public.tv_lg_sujets (id) on delete cascade,
  ordre integer not null check (ordre between 1 and 10),
  partie integer not null default 1 check (partie between 1 and 10),
  titre text not null default '',
  consigne text not null check (char_length(consigne) between 1 and 4000),
  documents jsonb not null default '[]'::jsonb check (jsonb_typeof(documents) = 'array'),
  points jsonb not null default '[]'::jsonb check (jsonb_typeof(points) = 'array'),
  -- [{ champ, attendu: [...] }] : les réponses acceptées ne sortent pas vers le navigateur.
  formulaire jsonb check (formulaire is null or jsonb_typeof(formulaire) = 'array'),
  -- { role, infos, ouverture } : le rôle et les informations de l'examinateur ne sortent pas vers le navigateur.
  examinateur jsonb check (examinateur is null or jsonb_typeof(examinateur) = 'object'),
  unique (sujet_id, ordre)
);

alter table public.tv_lg_passages add column if not exists taches uuid[] not null default '{}';
alter table public.tv_lg_passages drop constraint if exists tv_lg_passages_questions_check;
alter table public.tv_lg_passages add constraint tv_lg_passages_questions_check
  check (cardinality(questions) between 1 and 200 or (cardinality(questions) = 0 and cardinality(taches) between 1 and 10));

create table if not exists public.tv_lg_productions (
  passage_id uuid not null references public.tv_lg_passages (id) on delete cascade,
  tache_id uuid not null references public.tv_lg_taches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  texte text not null default '' check (char_length(texte) <= 12000),
  formulaire jsonb check (formulaire is null or (jsonb_typeof(formulaire) = 'object' and pg_column_size(formulaire) < 4000)),
  transcription text not null default '' check (char_length(transcription) <= 20000),
  -- Échange avec l'examinateur : [{ qui: "examinateur" | "candidat", texte, secondes? }]
  tours jsonb not null default '[]'::jsonb check (jsonb_typeof(tours) = 'array' and pg_column_size(tours) < 60000),
  secondes integer check (secondes between 0 and 3600),
  etat text not null default 'brouillon' check (etat in ('brouillon', 'envoye', 'corrige', 'erreur')),
  correction jsonb check (correction is null or pg_column_size(correction) < 60000),
  corrige_le timestamptz,
  maj_le timestamptz not null default now(),
  primary key (passage_id, tache_id)
);
create index if not exists tv_lg_productions_personne on public.tv_lg_productions (user_id, corrige_le desc);
create index if not exists tv_lg_productions_tache on public.tv_lg_productions (tache_id);
create index if not exists tv_lg_taches_sujet on public.tv_lg_taches (sujet_id);

-- Le seau public des écoutes (rien de secret dedans : on entend l'enregistrement le jour de l'examen aussi).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('travel-langues', 'travel-langues', true, 15728640, array['audio/mpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------- Droits d'accès
-- Tout est ouvert avec la formule Complet ou pendant l'essai (tv_complet_de), et pour les administrateurs.
create or replace function public.tv_lg_complet(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.tv_complet_de(p_uid) or exists (select 1 from public.profils p where p.id = p_uid and p.role = 'admin');
$$;

-- ---------------------------------------------------------------- Bilan et état d'un passage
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
    'taches', (select cardinality(p.taches) from public.tv_lg_passages p where p.id = p_passage),
    'parNiveau', coalesce((select jsonb_object_agg(a.niveau, jsonb_build_object('total', a.t, 'justes', a.j))
                             from (select niveau, count(*) as t, count(*) filter (where juste) as j from q group by niveau) a), '{}'::jsonb),
    'parPartie', coalesce((select jsonb_object_agg(a.partie::text, jsonb_build_object('total', a.t, 'justes', a.j))
                             from (select partie, count(*) as t, count(*) filter (where juste) as j from q group by partie) a), '{}'::jsonb),
    'parCompetence', coalesce((select jsonb_object_agg(a.competence, jsonb_build_object('total', a.t, 'justes', a.j))
                                 from (select competence, count(*) as t, count(*) filter (where juste) as j from q group by competence) a), '{}'::jsonb)
  );
$$;

-- Ce que le navigateur reçoit d'un passage.
--   Questions : la correction n'y figure que si la personne y a répondu (entraînement, révision) ou si le passage est terminé.
--   Écoutes : la transcription n'y figure qu'à ce même moment.
--   Tâches : la consigne et ses documents ; jamais les réponses attendues ni les informations de l'examinateur.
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
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'genre', t.genre, 'titre', t.titre,
               'ecoute', t.audio is not null, 'ecoutes', t.ecoutes, 'audioUrl', t.audio_url,
               'contenu', case when t.audio is null or fini or (p.mode <> 'EXAMEN' and exists (
                   select 1 from public.tv_lg_questions x
                     join public.tv_lg_reponses r on r.question_id = x.id and r.passage_id = p.id
                    where x.texte_id = t.id and x.id = any (p.questions))) then t.contenu end
             ) order by t.sujet_id, t.ordre)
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
        left join public.tv_lg_reponses r on r.passage_id = p.id and r.question_id = x.id), '[]'::jsonb),
    'taches', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', k.id,
               'numero', o.pos,
               'partie', k.partie,
               'titre', k.titre,
               'consigne', k.consigne,
               'documents', k.documents,
               'points', k.points,
               'formulaire', case when k.formulaire is null then null
                                  else (select jsonb_agg(c -> 'champ' order by c_ord) from jsonb_array_elements(k.formulaire) with ordinality as f(c, c_ord)) end,
               'dialogue', k.examinateur is not null,
               'production', (select jsonb_build_object('texte', d.texte, 'formulaire', d.formulaire, 'transcription', d.transcription,
                                                        'tours', d.tours, 'secondes', d.secondes, 'etat', d.etat,
                                                        'correction', d.correction, 'corrigeLe', d.corrige_le)
                                from public.tv_lg_productions d where d.passage_id = p.id and d.tache_id = k.id)
             ) order by o.pos)
        from unnest(p.taches) with ordinality as o(id, pos)
        join public.tv_lg_taches k on k.id = o.id), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------- Fonctions de la personne connectée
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
    'complet', public.tv_lg_complet(u),
    'destination', pr.destination,
    'projet', pr.projet,
    'testLangue', (select x.test_langue from public.tv_procedures x
                    where x.destination = pr.destination and x.projet = pr.projet and x.publie and x.depart in (pr.pays_depart, 'CM')
                    order by (x.depart = pr.pays_depart) desc limit 1),
    'entrainementJour', public.tv_lg_reglage('langues_entrainement_jour', 10),
    'examensApresEssai', public.tv_lg_reglage('langues_examens_expire', 0),
    'correctionsJour', case when public.tv_lg_complet(u) then public.tv_lg_reglage('langues_corrections_jour', 30)
                            else public.tv_lg_reglage('langues_corrections_limite', 1) end,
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
                          'total', greatest(cardinality(z.questions), cardinality(z.taches)),
                          'repondues', (select count(*) from public.tv_lg_reponses r where r.passage_id = z.id and r.choix <> '')
                                     + (select count(*) from public.tv_lg_productions d where d.passage_id = z.id and (d.texte <> '' or d.transcription <> '' or jsonb_array_length(d.tours) > 0))
                        ) order by z.commence_le desc)
                   from public.tv_lg_passages z
                  where z.user_id = u and z.examen = e.examen and z.epreuve = e.code and z.termine_le is null), '[]'::jsonb),
               'resultats', coalesce((
                 select jsonb_agg(jsonb_build_object('id', d.id, 'termineLe', d.termine_le, 'bilan', d.bilan, 'mode', d.mode) order by d.termine_le desc)
                   from (select z.id, z.termine_le, z.bilan, z.mode
                           from public.tv_lg_passages z
                          where z.user_id = u and z.examen = e.examen and z.epreuve = e.code and z.termine_le is not null
                            and (z.mode = 'EXAMEN' or cardinality(z.taches) > 0)
                          order by z.termine_le desc limit 5) d), '[]'::jsonb)
             ) order by ex.ordre, e.ordre)
        from public.tv_lg_epreuves e
        join public.tv_lg_examens ex on ex.code = e.examen and ex.actif
       where exists (select 1 from public.tv_lg_sujets s where s.examen = e.examen and s.epreuve = e.code and s.publie)), '[]'::jsonb)
  );
end;
$$;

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
  taches_ids uuid[] := '{}';
  quota integer;
  faites integer;
  production boolean;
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
  production := ep.competence in ('EE', 'EO');
  if production and p_mode = 'REVISION' then
    raise exception 'La révision des erreurs concerne les questions à choix : refaites plutôt la tâche en entraînement.' using errcode = '22023';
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

  -- Sans la formule Complet (et hors essai) : l'entraînement est limité, l'examen blanc suit son propre réglage.
  if not public.tv_lg_complet(u) then
    if p_mode = 'EXAMEN' then
      quota := public.tv_lg_reglage('langues_examens_expire', 0);
      select count(*) into faites from public.tv_lg_passages z
       where z.user_id = u and z.mode = 'EXAMEN'
         and (z.commence_le at time zone 'Africa/Douala')::date = (now() at time zone 'Africa/Douala')::date;
      if faites >= quota then
        raise exception 'L''examen blanc est réservé à la formule Complet.' using errcode = '42501';
      end if;
    elsif not production then
      quota := public.tv_lg_reglage('langues_entrainement_jour', 10);
      if public.tv_lg_faites_aujourdhui(u) >= quota then
        raise exception 'Vous avez fait vos % questions du jour. Revenez demain, ou passez à la formule Complet pour continuer.', quota using errcode = '42501';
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
    if production then
      select array_agg(k.id order by k.ordre) into taches_ids
        from public.tv_lg_taches k
       where k.sujet_id = su.id and (p_mode = 'EXAMEN' or v_partie is null or k.partie = v_partie);
      if taches_ids is null then
        raise exception 'Cette tâche n''existe pas dans ce sujet.' using errcode = 'P0002';
      end if;
      ids := '{}';
    else
      select array_agg(q.id order by q.ordre) into ids
        from public.tv_lg_questions q
       where q.sujet_id = su.id and (p_mode = 'EXAMEN' or v_partie is null or q.partie = v_partie);
      if ids is null then
        raise exception 'Cette partie n''existe pas dans ce sujet.' using errcode = 'P0002';
      end if;
    end if;
  end if;

  insert into public.tv_lg_passages (user_id, mode, examen, epreuve, sujet_id, partie, questions, taches, limite_le)
  values (u, p_mode, p_examen, p_epreuve, su.id, v_partie, ids, taches_ids,
          case when p_mode <> 'EXAMEN' then null
               -- À l'oral, chaque échange passe par l'IA (transcription, réponse, voix) : on laisse le double du temps, plus 10 minutes.
               when ep.competence = 'EO' then now() + make_interval(mins => ep.duree_minutes * 2 + 10)
               else now() + make_interval(mins => ep.duree_minutes) end)
  returning id into pid;
  return public.tv_lg_etat(pid);
end;
$$;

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
    if not public.tv_lg_complet(u) then
      quota := public.tv_lg_reglage('langues_entrainement_jour', 10);
      if public.tv_lg_faites_aujourdhui(u) >= quota then
        raise exception 'Vous avez fait vos % questions du jour. Revenez demain, ou passez à la formule Complet pour continuer.', quota using errcode = '42501';
      end if;
    end if;
    insert into public.tv_lg_reponses (passage_id, question_id, user_id, choix, juste)
    values (p.id, q.id, u, p_choix, p_choix = q.bonne)
    returning * into r;
  end if;
  -- La transcription d'une écoute part avec la correction.
  return jsonb_build_object(
    'termine', false,
    'question', q.id,
    'reponse', r.choix,
    'correction', jsonb_build_object('bonne', q.bonne, 'juste', r.juste, 'explication', q.explication, 'explications', q.explications),
    'transcription', (select t.contenu from public.tv_lg_textes t where t.id = q.texte_id and t.audio is not null)
  );
end;
$$;

-- Écrire (ou enregistrer en cours de route) le texte d'une tâche d'expression écrite, ou les cases du formulaire.
create or replace function public.tv_lg_ecrire(p_passage uuid, p_tache uuid, p_texte text, p_formulaire jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  p public.tv_lg_passages;
  d public.tv_lg_productions;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into p from public.tv_lg_passages where id = p_passage and user_id = u for update;
  if not found then
    raise exception 'Passage introuvable.' using errcode = 'P0002';
  end if;
  if p.termine_le is not null then
    return jsonb_build_object('termine', true);
  end if;
  if p_tache is null or not (p_tache = any (p.taches)) then
    raise exception 'Cette tâche ne fait pas partie du passage.' using errcode = '22023';
  end if;
  if p.mode = 'EXAMEN' and now() > p.limite_le + interval '20 seconds' then
    perform public.tv_lg_clore(p.id);
    return jsonb_build_object('termine', true);
  end if;
  if p_formulaire is not null and (jsonb_typeof(p_formulaire) <> 'object' or pg_column_size(p_formulaire) >= 4000) then
    raise exception 'Formulaire illisible.' using errcode = '22023';
  end if;
  select * into d from public.tv_lg_productions where passage_id = p.id and tache_id = p_tache;
  if found and d.etat in ('envoye', 'corrige') then
    raise exception 'Cette tâche est déjà partie à la correction.' using errcode = '42501';
  end if;
  insert into public.tv_lg_productions (passage_id, tache_id, user_id, texte, formulaire, etat, maj_le)
  values (p.id, p_tache, u, left(coalesce(p_texte, ''), 12000), p_formulaire, 'brouillon', now())
  on conflict (passage_id, tache_id) do update
     set texte = excluded.texte, formulaire = coalesce(excluded.formulaire, public.tv_lg_productions.formulaire), maj_le = now();
  return jsonb_build_object('termine', false, 'enregistre', now());
end;
$$;

-- ---------------------------------------------------------------- Fonctions réservées au relais (clé de service)
-- Tout ce qu'il faut pour transcrire, faire parler l'examinateur ou corriger une tâche, après vérification que le passage
-- appartient bien à la personne connectée (son identifiant vient du jeton, vérifié par le relais).
create or replace function public.tv_lg_relais_tache(p_uid uuid, p_passage uuid, p_tache uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.tv_lg_passages;
  k public.tv_lg_taches;
  ep public.tv_lg_epreuves;
begin
  select * into p from public.tv_lg_passages where id = p_passage and user_id = p_uid;
  if not found or not (p_tache = any (p.taches)) then
    return null;
  end if;
  select * into k from public.tv_lg_taches where id = p_tache;
  select * into ep from public.tv_lg_epreuves where examen = p.examen and code = p.epreuve;
  return jsonb_build_object(
    'passage', jsonb_build_object('id', p.id, 'mode', p.mode, 'termine', p.termine_le is not null, 'limiteLe', p.limite_le,
                                  'enRetard', p.mode = 'EXAMEN' and p.termine_le is null and now() > p.limite_le + interval '20 seconds'),
    'examen', p.examen,
    'langue', (select x.langue from public.tv_lg_examens x where x.code = p.examen),
    'nomExamen', (select x.nom from public.tv_lg_examens x where x.code = p.examen),
    'epreuve', jsonb_build_object('code', ep.code, 'nom', ep.nom, 'competence', ep.competence, 'duree', ep.duree_minutes, 'grille', ep.grille),
    'tache', jsonb_build_object('id', k.id, 'ordre', k.ordre, 'partie', k.partie, 'titre', k.titre, 'consigne', k.consigne,
                                'documents', k.documents, 'points', k.points, 'formulaire', k.formulaire, 'examinateur', k.examinateur),
    'production', (select to_jsonb(d) - 'user_id' from public.tv_lg_productions d where d.passage_id = p.id and d.tache_id = k.id),
    'complet', public.tv_lg_complet(p_uid),
    'correctionsAujourdhui', (select count(*) from public.tv_lg_productions d
                               where d.user_id = p_uid and d.corrige_le is not null
                                 and (d.corrige_le at time zone 'Africa/Douala')::date = (now() at time zone 'Africa/Douala')::date),
    'correctionsJour', public.tv_lg_reglage('langues_corrections_jour', 30),
    'correctionsLimite', public.tv_lg_reglage('langues_corrections_limite', 1)
  );
end;
$$;

-- Le relais range ce qu'il a fait : transcription, échange, durée, état, correction.
create or replace function public.tv_lg_relais_enregistrer(p_uid uuid, p_passage uuid, p_tache uuid, p_champs jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.tv_lg_passages;
begin
  select * into p from public.tv_lg_passages where id = p_passage and user_id = p_uid for update;
  if not found or not (p_tache = any (p.taches)) or jsonb_typeof(p_champs) <> 'object' then
    return false;
  end if;
  insert into public.tv_lg_productions (passage_id, tache_id, user_id) values (p.id, p_tache, p_uid)
  on conflict (passage_id, tache_id) do nothing;
  update public.tv_lg_productions d
     set transcription = case when p_champs ? 'transcription' then left(p_champs ->> 'transcription', 20000) else d.transcription end,
         tours = case when p_champs ? 'tours' and jsonb_typeof(p_champs -> 'tours') = 'array' then p_champs -> 'tours' else d.tours end,
         secondes = case when p_champs ? 'secondes' then least(3600, greatest(0, (p_champs ->> 'secondes')::numeric::integer)) else d.secondes end,
         etat = case when p_champs ->> 'etat' in ('brouillon', 'envoye', 'corrige', 'erreur') then p_champs ->> 'etat' else d.etat end,
         correction = case when p_champs ? 'correction' then p_champs -> 'correction' else d.correction end,
         corrige_le = case when p_champs ->> 'etat' = 'corrige' then now() else d.corrige_le end,
         maj_le = now()
   where d.passage_id = p.id and d.tache_id = p_tache;
  return true;
end;
$$;

-- Écoutes : ce qu'il faut pour fabriquer l'enregistrement, puis son adresse une fois rangé.
create or replace function public.tv_lg_relais_audio(p_texte uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', t.id, 'audio', t.audio, 'audioUrl', t.audio_url, 'langue', x.langue)
    from public.tv_lg_textes t
    join public.tv_lg_sujets s on s.id = t.sujet_id and s.publie
    join public.tv_lg_examens x on x.code = s.examen
   where t.id = p_texte and t.audio is not null;
$$;

create or replace function public.tv_lg_relais_audio_enregistrer(p_texte uuid, p_url text, p_secondes numeric)
returns boolean
language sql
security definer
set search_path = ''
as $$
  update public.tv_lg_textes set audio_url = p_url, audio_secondes = p_secondes
   where id = p_texte and audio is not null and p_url ~ '^https://'
  returning true;
$$;

-- ---------------------------------------------------------------- Versement des formats et des sujets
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
  k jsonb;
  sid uuid;
  attendu integer;
  production boolean;
  n integer;
  n_ex integer := 0;
  n_ep integer := 0;
  n_su integer := 0;
  n_tx integer := 0;
  n_q integer := 0;
  n_k integer := 0;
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
      insert into public.tv_lg_epreuves (examen, code, nom, competence, questions, duree_minutes, ordre, grille)
      values (ex ->> 'code', ep ->> 'code', ep ->> 'nom', ep ->> 'competence', (ep ->> 'questions')::integer,
              (ep ->> 'duree')::integer, coalesce((ep ->> 'ordre')::integer, 0), ep -> 'grille')
      on conflict (examen, code) do update
         set nom = excluded.nom, competence = excluded.competence, questions = excluded.questions,
             duree_minutes = excluded.duree_minutes, ordre = excluded.ordre, grille = excluded.grille;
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
      insert into public.tv_lg_textes (sujet_id, ordre, genre, titre, contenu, audio, ecoutes)
      values (sid, (t ->> 'ordre')::integer, coalesce(t ->> 'genre', ''), coalesce(t ->> 'titre', ''), t ->> 'contenu',
              t -> 'audio', nullif(t ->> 'ecoutes', '')::smallint)
      on conflict (sujet_id, ordre) do update
         set genre = excluded.genre, titre = excluded.titre, contenu = excluded.contenu, ecoutes = excluded.ecoutes,
             -- Des répliques changées = un nouvel enregistrement à fabriquer.
             audio_url = case when public.tv_lg_textes.audio is distinct from excluded.audio then null else public.tv_lg_textes.audio_url end,
             audio_secondes = case when public.tv_lg_textes.audio is distinct from excluded.audio then null else public.tv_lg_textes.audio_secondes end,
             audio = excluded.audio;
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

    for k in select * from jsonb_array_elements(coalesce(su -> 'taches', '[]'::jsonb)) loop
      insert into public.tv_lg_taches (sujet_id, ordre, partie, titre, consigne, documents, points, formulaire, examinateur)
      values (sid, (k ->> 'ordre')::integer, coalesce((k ->> 'partie')::integer, (k ->> 'ordre')::integer), coalesce(k ->> 'titre', ''),
              k ->> 'consigne', coalesce(k -> 'documents', '[]'::jsonb), coalesce(k -> 'points', '[]'::jsonb), k -> 'formulaire', k -> 'examinateur')
      on conflict (sujet_id, ordre) do update
         set partie = excluded.partie, titre = excluded.titre, consigne = excluded.consigne, documents = excluded.documents,
             points = excluded.points, formulaire = excluded.formulaire, examinateur = excluded.examinateur;
      n_k := n_k + 1;
    end loop;

    -- Ce qui n'est plus dans le fichier disparaît de la base.
    delete from public.tv_lg_questions x
     where x.sujet_id = sid
       and not exists (select 1 from jsonb_array_elements(coalesce(su -> 'questions', '[]'::jsonb)) y where (y ->> 'ordre')::integer = x.ordre);
    delete from public.tv_lg_textes x
     where x.sujet_id = sid
       and not exists (select 1 from jsonb_array_elements(coalesce(su -> 'textes', '[]'::jsonb)) y where (y ->> 'ordre')::integer = x.ordre);
    delete from public.tv_lg_taches x
     where x.sujet_id = sid
       and not exists (select 1 from jsonb_array_elements(coalesce(su -> 'taches', '[]'::jsonb)) y where (y ->> 'ordre')::integer = x.ordre);

    -- Un sujet n'est publié que complet : le nombre exact de questions (ou de tâches) de l'épreuve.
    select e.questions, e.competence in ('EE', 'EO') into attendu, production
      from public.tv_lg_epreuves e where e.examen = su ->> 'examen' and e.code = su ->> 'epreuve';
    if production then
      select count(*) into n from public.tv_lg_taches x where x.sujet_id = sid;
    else
      select count(*) into n from public.tv_lg_questions x where x.sujet_id = sid;
    end if;
    if coalesce((su ->> 'publie')::boolean, false) and n <> attendu then
      raise exception 'Sujet % % n° % : % questions ou tâches au lieu de %.', su ->> 'examen', su ->> 'epreuve', su ->> 'numero', n, attendu;
    end if;
    update public.tv_lg_sujets set publie = coalesce((su ->> 'publie')::boolean, false) where id = sid;
  end loop;

  return jsonb_build_object('examens', n_ex, 'epreuves', n_ep, 'sujets', n_su, 'textes', n_tx, 'questions', n_q, 'taches', n_k);
end;
$$;

-- ---------------------------------------------------------------- Droits
alter table public.tv_lg_taches enable row level security;
alter table public.tv_lg_productions enable row level security;
revoke all on public.tv_lg_taches, public.tv_lg_productions from anon, authenticated;
grant select, insert, update, delete on public.tv_lg_taches to authenticated;
grant select on public.tv_lg_productions to authenticated;
drop policy if exists tv_lg_taches_admin on public.tv_lg_taches;
create policy tv_lg_taches_admin on public.tv_lg_taches for all to authenticated
  using ((select public.tv_est_admin())) with check ((select public.tv_est_admin()));
drop policy if exists tv_lg_productions_admin on public.tv_lg_productions;
create policy tv_lg_productions_admin on public.tv_lg_productions for select to authenticated using ((select public.tv_est_admin()));

revoke all on function public.tv_lg_complet(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_bilan(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_etat(uuid) from public, anon, authenticated;
revoke all on function public.tv_lg_importer(jsonb) from public, anon, authenticated;
grant execute on function public.tv_lg_importer(jsonb) to service_role;
revoke all on function public.tv_lg_catalogue() from public, anon;
grant execute on function public.tv_lg_catalogue() to authenticated;
revoke all on function public.tv_lg_commencer(text, text, text, integer, integer) from public, anon;
grant execute on function public.tv_lg_commencer(text, text, text, integer, integer) to authenticated;
revoke all on function public.tv_lg_repondre(uuid, uuid, text) from public, anon;
grant execute on function public.tv_lg_repondre(uuid, uuid, text) to authenticated;
revoke all on function public.tv_lg_ecrire(uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.tv_lg_ecrire(uuid, uuid, text, jsonb) to authenticated;
revoke all on function public.tv_lg_relais_tache(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.tv_lg_relais_tache(uuid, uuid, uuid) to service_role;
revoke all on function public.tv_lg_relais_enregistrer(uuid, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.tv_lg_relais_enregistrer(uuid, uuid, uuid, jsonb) to service_role;
revoke all on function public.tv_lg_relais_audio(uuid) from public, anon, authenticated;
grant execute on function public.tv_lg_relais_audio(uuid) to service_role;
revoke all on function public.tv_lg_relais_audio_enregistrer(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.tv_lg_relais_audio_enregistrer(uuid, text, numeric) to service_role;
