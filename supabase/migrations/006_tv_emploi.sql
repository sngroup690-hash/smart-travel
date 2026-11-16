-- SMART TRAVEL : espace emploi. Offres collectées en continu par le relais, proposées selon le profil de la personne,
-- notifications des nouvelles offres, suivi des candidatures et CV construit pas à pas.
-- Principes :
--   * une offre vient TOUJOURS d'une source publique nommée, avec le lien vers l'annonce d'origine ; rien n'est inventé ;
--   * seul le relais (clé de service) écrit les offres et les mots de recherche ; le navigateur ne lit que par tv_offres_pour_moi ;
--   * candidatures, CV et abonnements aux notifications : chacun les siens.

create or replace function public.tv_maj()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.maj_le := now();
  return new;
end;
$$;
revoke all on function public.tv_maj() from public, anon, authenticated;

-- ---------------------------------------------------------------- Offres
create table if not exists public.tv_offres (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source ~ '^[a-z0-9-]{2,30}$'),
  ref text not null check (char_length(ref) between 1 and 200),
  destination text not null references public.tv_destinations (code) on update cascade on delete cascade,
  titre text not null check (char_length(titre) between 2 and 200),
  employeur text not null default '' check (char_length(employeur) <= 160),
  lieu text not null default '' check (char_length(lieu) <= 160),
  resume text not null default '' check (char_length(resume) <= 1200),
  url text not null check (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 600),
  langue text not null default '' check (langue ~ '^[a-z]{0,2}$'),
  domaine text not null default '' check (char_length(domaine) <= 60),
  -- titre, puis titre + résumé, en minuscules et sans accents : c'est là-dessus que la recherche se fait
  titre_n text not null default '',
  mots text not null default '',
  -- vrai quand la source ou l'annonce dit que l'employeur recrute aussi à l'étranger (parrainage de visa)
  visa boolean not null default false,
  publiee_le date,
  cree_le timestamptz not null default now(),
  vue_le timestamptz not null default now(),
  active boolean not null default true,
  unique (source, ref)
);
create index if not exists tv_offres_destination on public.tv_offres (destination, active, cree_le desc);

-- ---------------------------------------------------------------- Ce que la personne cherche
create table if not exists public.tv_emploi (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  metier text not null default '' check (char_length(metier) <= 80),
  -- mots de recherche dans la langue du pays visé, écrits par le relais (minuscules, sans accents, lettres et chiffres seulement)
  mots_cles text[] not null default '{}' check (cardinality(mots_cles) <= 12),
  alertes boolean not null default true,
  par_email boolean not null default false,
  dernier_avis timestamptz,
  maj_le timestamptz not null default now()
);
drop trigger if exists tv_emploi_maj on public.tv_emploi;
create trigger tv_emploi_maj before update on public.tv_emploi for each row execute function public.tv_maj();

-- Offre gardée ou écartée par la personne
create table if not exists public.tv_offres_suivi (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  offre_id uuid not null references public.tv_offres (id) on delete cascade,
  etat text not null check (etat in ('gardee', 'ecartee')),
  maj_le timestamptz not null default now(),
  primary key (user_id, offre_id)
);

-- ---------------------------------------------------------------- Candidatures
create table if not exists public.tv_candidatures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  offre_id uuid references public.tv_offres (id) on delete set null,
  titre text not null check (char_length(titre) between 2 and 200),
  employeur text not null default '' check (char_length(employeur) <= 160),
  lieu text not null default '' check (char_length(lieu) <= 160),
  url text not null default '' check (url = '' or (url ~ '^https?://[^[:space:]]+$' and char_length(url) <= 600)),
  statut text not null default 'a_envoyer' check (statut in ('a_envoyer', 'envoyee', 'relancee', 'entretien', 'refusee', 'acceptee')),
  envoyee_le date,
  relance_le date,
  note text not null default '' check (char_length(note) <= 1500),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists tv_candidatures_personne on public.tv_candidatures (user_id, maj_le desc);
drop trigger if exists tv_candidatures_maj on public.tv_candidatures;
create trigger tv_candidatures_maj before update on public.tv_candidatures for each row execute function public.tv_maj();

-- ---------------------------------------------------------------- CV
create table if not exists public.tv_cv (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees jsonb not null default '{}'::jsonb check (jsonb_typeof(donnees) = 'object' and pg_column_size(donnees) < 60000),
  maj_le timestamptz not null default now()
);
drop trigger if exists tv_cv_maj on public.tv_cv;
create trigger tv_cv_maj before update on public.tv_cv for each row execute function public.tv_maj();

-- ---------------------------------------------------------------- Notifications sur le téléphone
-- Seuls les services de notification des navigateurs sont acceptés : le relais n'écrit jamais à une autre adresse.
create table if not exists public.tv_push (
  endpoint text primary key check (
    char_length(endpoint) <= 700
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,32}$'),
  cree_le timestamptz not null default now()
);
create index if not exists tv_push_personne on public.tv_push (user_id);

-- Un téléphone = un abonnement : s'il change de compte, l'abonnement suit le compte connecté.
create or replace function public.tv_push_abonner(p_endpoint text, p_p256dh text, p_auth text)
returns boolean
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
  insert into public.tv_push (endpoint, user_id, p256dh, auth) values (p_endpoint, u, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, cree_le = now();
  -- pas plus de cinq appareils par personne : les plus anciens sont retirés
  delete from public.tv_push t
   where t.user_id = u and t.endpoint not in (select x.endpoint from public.tv_push x where x.user_id = u order by x.cree_le desc limit 5);
  return true;
end;
$$;

create or replace function public.tv_push_desabonner(p_endpoint text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  delete from public.tv_push where endpoint = p_endpoint and user_id = (select auth.uid()) returning true;
$$;

-- ---------------------------------------------------------------- Les offres pour moi
-- Offres du pays visé qui contiennent un des mots de recherche de la personne (à défaut : son domaine), les mieux placées
-- d'abord : gardées, mot dans le titre, employeur qui recrute à l'étranger, les plus récentes. Essai terminé : quelques offres seulement.
create or replace function public.tv_offres_pour_moi(p_limite integer default 40)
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
  a text;
  visibles integer;
  lim integer := least(greatest(coalesce(p_limite, 40), 1), 80);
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
  a := public.tv_acces_de(u);
  if a = 'EXPIRE' then
    select (valeur #>> '{}')::integer into visibles from public.tv_reglages where cle = 'emploi_offres_expire';
    lim := least(lim, coalesce(visibles, 3));
  end if;

  select count(*), coalesce(jsonb_agg(x.ligne order by x.rang) filter (where x.rang <= lim), '[]'::jsonb)
    into total, liste
  from (
    select jsonb_build_object(
             'id', o.id, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url,
             'langue', o.langue, 'visa', o.visa, 'source', o.source, 'publieeLe', o.publiee_le,
             'nouvelle', o.cree_le > now() - interval '3 days',
             'gardee', coalesce(s.etat, '') = 'gardee',
             'candidature', (select c.id from public.tv_candidatures c where c.user_id = u and c.offre_id = o.id limit 1)
           ) as ligne,
           row_number() over (
             order by (coalesce(s.etat, '') = 'gardee') desc,
                      (select count(*) from unnest(coalesce(e.mots_cles, '{}')) m where o.titre_n like '%' || m || '%') desc,
                      o.visa desc, o.publiee_le desc nulls last, o.cree_le desc
           ) as rang
    from public.tv_offres o
    left join public.tv_offres_suivi s on s.offre_id = o.id and s.user_id = u
    where o.destination = pr.destination and o.active
      and coalesce(s.etat, '') <> 'ecartee'
      and (
        exists (select 1 from unnest(coalesce(e.mots_cles, '{}')) m where o.mots like '%' || m || '%')
        or (coalesce(cardinality(e.mots_cles), 0) = 0 and pr.domaine <> '' and o.domaine = pr.domaine)
      )
  ) x;

  return jsonb_build_object(
    'profil', true, 'acces', a, 'destination', pr.destination, 'domaine', pr.domaine,
    'metier', coalesce(e.metier, ''), 'motsCles', coalesce(to_jsonb(e.mots_cles), '[]'::jsonb),
    'alertes', coalesce(e.alertes, true), 'parEmail', coalesce(e.par_email, false),
    'total', coalesce(total, 0), 'offres', liste
  );
end;
$$;

-- Pour le relais : les personnes à prévenir (nouvelles offres depuis le dernier avis, pas plus d'un avis par période).
create or replace function public.tv_emploi_avis(p_heures integer default 24)
returns table (user_id uuid, metier text, destination text, nombre integer, exemple text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, e.metier, pr.destination, count(*)::integer, (array_agg(o.titre order by o.cree_le desc))[1]
  from public.tv_emploi e
  join public.tv_profils pr on pr.user_id = e.user_id
  join public.tv_offres o on o.destination = pr.destination and o.active
       and o.cree_le > coalesce(e.dernier_avis, now() - interval '2 days')
       and exists (select 1 from unnest(e.mots_cles) m where o.mots like '%' || m || '%')
  where e.alertes and cardinality(e.mots_cles) > 0
    and (e.dernier_avis is null or e.dernier_avis < now() - make_interval(hours => greatest(coalesce(p_heures, 24), 1)))
    and not exists (select 1 from public.tv_offres_suivi s where s.user_id = e.user_id and s.offre_id = o.id)
  group by e.user_id, e.metier, pr.destination;
$$;

-- Pour le relais : ce qu'il faut chercher (un jeu de mots par pays visé).
create or replace function public.tv_emploi_recherches()
returns table (destination text, mots text[])
language sql
stable
security definer
set search_path = ''
as $$
  select pr.destination, array_agg(distinct m order by m)
  from public.tv_emploi e
  join public.tv_profils pr on pr.user_id = e.user_id
  cross join lateral unnest(e.mots_cles) m
  where cardinality(e.mots_cles) > 0 and e.maj_le > now() - interval '120 days'
  group by pr.destination;
$$;

-- ---------------------------------------------------------------- Droits
alter table public.tv_offres enable row level security;
alter table public.tv_emploi enable row level security;
alter table public.tv_offres_suivi enable row level security;
alter table public.tv_candidatures enable row level security;
alter table public.tv_cv enable row level security;
alter table public.tv_push enable row level security;

revoke all on public.tv_offres, public.tv_emploi, public.tv_offres_suivi, public.tv_candidatures, public.tv_cv, public.tv_push from anon, authenticated;

-- Offres : lues par tv_offres_pour_moi seulement ; l'administrateur peut tout voir et corriger.
grant select, update, delete on public.tv_offres to authenticated;
drop policy if exists tv_offres_admin on public.tv_offres;
create policy tv_offres_admin on public.tv_offres for all to authenticated
  using ((select public.tv_est_admin())) with check ((select public.tv_est_admin()));

-- Recherche d'emploi : la personne lit sa ligne et règle ses alertes ; le métier et les mots sont écrits par le relais.
grant select on public.tv_emploi to authenticated;
grant insert (user_id, alertes, par_email) on public.tv_emploi to authenticated;
grant update (alertes, par_email) on public.tv_emploi to authenticated;
drop policy if exists tv_emploi_lire on public.tv_emploi;
create policy tv_emploi_lire on public.tv_emploi for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists tv_emploi_creer on public.tv_emploi;
create policy tv_emploi_creer on public.tv_emploi for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists tv_emploi_regler on public.tv_emploi;
create policy tv_emploi_regler on public.tv_emploi for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.tv_offres_suivi to authenticated;
drop policy if exists tv_offres_suivi_soi on public.tv_offres_suivi;
create policy tv_offres_suivi_soi on public.tv_offres_suivi for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Candidatures : chacun les siennes, 300 au plus.
grant select, insert, update, delete on public.tv_candidatures to authenticated;
drop policy if exists tv_candidatures_lire on public.tv_candidatures;
create policy tv_candidatures_lire on public.tv_candidatures for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists tv_candidatures_creer on public.tv_candidatures;
create policy tv_candidatures_creer on public.tv_candidatures for insert to authenticated
  with check (user_id = (select auth.uid()) and (select count(*) from public.tv_candidatures c where c.user_id = (select auth.uid())) < 300);
drop policy if exists tv_candidatures_modifier on public.tv_candidatures;
create policy tv_candidatures_modifier on public.tv_candidatures for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists tv_candidatures_supprimer on public.tv_candidatures;
create policy tv_candidatures_supprimer on public.tv_candidatures for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.tv_cv to authenticated;
drop policy if exists tv_cv_soi on public.tv_cv;
create policy tv_cv_soi on public.tv_cv for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Abonnements aux notifications : lus par la personne (pour savoir si son téléphone est abonné), écrits par les fonctions.
grant select on public.tv_push to authenticated;
drop policy if exists tv_push_lire on public.tv_push;
create policy tv_push_lire on public.tv_push for select to authenticated using (user_id = (select auth.uid()));

revoke all on function public.tv_push_abonner(text, text, text) from public, anon;
grant execute on function public.tv_push_abonner(text, text, text) to authenticated;
revoke all on function public.tv_push_desabonner(text) from public, anon;
grant execute on function public.tv_push_desabonner(text) to authenticated;
revoke all on function public.tv_offres_pour_moi(integer) from public, anon;
grant execute on function public.tv_offres_pour_moi(integer) to authenticated;
revoke all on function public.tv_emploi_avis(integer) from public, anon, authenticated;
grant execute on function public.tv_emploi_avis(integer) to service_role;
revoke all on function public.tv_emploi_recherches() from public, anon, authenticated;
grant execute on function public.tv_emploi_recherches() to service_role;

-- Réglages : modifiables ici sans toucher au code (le relais les relit).
insert into public.tv_reglages (cle, valeur, note) values
  ('emploi_offres_expire', '3', 'Nombre d''offres d''emploi visibles quand l''essai est fini, sans abonnement.'),
  ('emploi_avis_heures', '24', 'Délai minimum, en heures, entre deux notifications d''offres à la même personne.'),
  ('emploi_jours_offre', '30', 'Une offre que sa source ne rend plus depuis ce nombre de jours est retirée.')
on conflict (cle) do nothing;

-- ================================================================ Complément (16/11/2026, appliqué sous le nom tv_emploi_complement)
-- * genre : « emploi » ou « formation » (formation en alternance payée : une vraie porte d'entrée pour qui doit d'abord se qualifier) ;
-- * mots_cles garde l'écriture d'origine (pour interroger les sources), mots_n la même liste sans accents (pour comparer) ;
-- * sans_diplome : la personne cherche un emploi qui ne demande pas de qualification ;
-- * la limite « quelques offres seulement » suit tv_complet_de (formule Complet ou essai), plus tv_acces_de.
alter table public.tv_offres add column if not exists genre text not null default 'emploi' check (genre in ('emploi', 'formation'));
alter table public.tv_emploi add column if not exists mots_n text[] not null default '{}' check (cardinality(mots_n) <= 12);
alter table public.tv_emploi add column if not exists sans_diplome boolean not null default false;
create index if not exists tv_offres_genre on public.tv_offres (destination, genre, active);

alter table public.tv_offres add column if not exists cles text[] not null default '{}';

-- Rangement des offres par le relais : une offre déjà connue est mise à jour, et garde la liste des mots qui l'ont trouvée (cles).
create or replace function public.tv_offres_ranger(p jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $
declare
  n integer;
begin
  if coalesce((select auth.role()), '') <> 'service_role' and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'Interdit.' using errcode = '42501';
  end if;
  insert into public.tv_offres as t (source, ref, destination, genre, titre, employeur, lieu, resume, url, langue, domaine, titre_n, mots, cles, visa, publiee_le, vue_le, active)
  select x.source, x.ref, x.destination, coalesce(x.genre, 'emploi'), x.titre, coalesce(x.employeur, ''), coalesce(x.lieu, ''), coalesce(x.resume, ''),
         x.url, coalesce(x.langue, ''), coalesce(x.domaine, ''), coalesce(x.titre_n, ''), coalesce(x.mots, ''), coalesce(x.cles, '{}'),
         coalesce(x.visa, false), x.publiee_le, now(), true
  from jsonb_to_recordset(p) as x(source text, ref text, destination text, genre text, titre text, employeur text, lieu text, resume text, url text,
                                  langue text, domaine text, titre_n text, mots text, cles text[], visa boolean, publiee_le date)
  on conflict (source, ref) do update
     set titre = excluded.titre, employeur = excluded.employeur, lieu = excluded.lieu, resume = excluded.resume, url = excluded.url,
         langue = excluded.langue, domaine = excluded.domaine, titre_n = excluded.titre_n, mots = excluded.mots,
         cles = (select coalesce(array_agg(c), '{}') from (select distinct c from unnest(t.cles || excluded.cles) c limit 40) d),
         visa = t.visa or excluded.visa, publiee_le = coalesce(excluded.publiee_le, t.publiee_le), vue_le = now(), active = true;
  get diagnostics n = row_count;
  return n;
end;
$;
revoke all on function public.tv_offres_ranger(jsonb) from public, anon, authenticated;
grant execute on function public.tv_offres_ranger(jsonb) to service_role;

drop function if exists public.tv_offres_pour_moi(integer);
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
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') desc,
                      o.visa desc, o.publiee_le desc nulls last, o.cree_le desc
           ) as rang
    from public.tv_offres o
    left join public.tv_offres_suivi s on s.offre_id = o.id and s.user_id = u
    where o.destination = pr.destination and o.active and o.genre = g
      and coalesce(s.etat, '') <> 'ecartee'
      and (
        exists (select 1 from unnest(coalesce(e.mots_n, '{}')) m where o.mots like '%' || m || '%' or m = any(o.cles))
        or (coalesce(cardinality(e.mots_n), 0) = 0 and pr.domaine <> '' and o.domaine = pr.domaine)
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

drop function if exists public.tv_emploi_avis(integer);
create function public.tv_emploi_avis(p_heures integer default 24)
returns table (user_id uuid, metier text, destination text, nombre integer, exemple text, par_email boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, e.metier, pr.destination, count(*)::integer, (array_agg(o.titre order by o.cree_le desc))[1], e.par_email
  from public.tv_emploi e
  join public.tv_profils pr on pr.user_id = e.user_id
  join public.tv_offres o on o.destination = pr.destination and o.active and o.genre = 'emploi'
       and o.cree_le > coalesce(e.dernier_avis, now() - interval '2 days')
       and exists (select 1 from unnest(e.mots_n) m where o.mots like '%' || m || '%' or m = any(o.cles))
  where e.alertes and cardinality(e.mots_n) > 0
    and (e.dernier_avis is null or e.dernier_avis < now() - make_interval(hours => greatest(coalesce(p_heures, 24), 1)))
    and not exists (select 1 from public.tv_offres_suivi s where s.user_id = e.user_id and s.offre_id = o.id)
  group by e.user_id, e.metier, pr.destination, e.par_email;
$;

revoke all on function public.tv_offres_pour_moi(integer, text) from public, anon;
grant execute on function public.tv_offres_pour_moi(integer, text) to authenticated;
revoke all on function public.tv_emploi_avis(integer) from public, anon, authenticated;
grant execute on function public.tv_emploi_avis(integer) to service_role;

-- tv_complet_de : version provisoire (appliquée sous le nom tv_complet_de_provisoire). La session « abonnement » en remplace le corps.
create or replace function public.tv_complet_de(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.tv_acces_de(p_uid) <> 'EXPIRE';
$$;
revoke all on function public.tv_complet_de(uuid) from public, anon, authenticated;
grant execute on function public.tv_complet_de(uuid) to service_role;

-- ================================================================ Correction (16/11/2026, appliquée sous le nom tv_candidatures_limite)
-- La limite de 300 candidatures par personne était écrite dans la règle d'insertion, qui relisait sa propre table :
-- « infinite recursion detected in policy » dès la première candidature (trouvé par l'essai SQL avec un compte simulé).
-- Elle passe dans un déclencheur.
drop policy if exists tv_candidatures_creer on public.tv_candidatures;
create policy tv_candidatures_creer on public.tv_candidatures for insert to authenticated
  with check (user_id = (select auth.uid()));

create or replace function public.tv_candidatures_limite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.tv_candidatures c where c.user_id = new.user_id) >= 300 then
    raise exception 'Vous avez déjà 300 candidatures notées. Supprimez les plus anciennes pour en ajouter.' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.tv_candidatures_limite() from public, anon, authenticated;
drop trigger if exists tv_candidatures_limite on public.tv_candidatures;
create trigger tv_candidatures_limite before insert on public.tv_candidatures
  for each row execute function public.tv_candidatures_limite();
