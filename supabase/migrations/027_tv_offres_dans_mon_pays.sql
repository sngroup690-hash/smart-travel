-- SMART TRAVEL : offres d'emploi DANS le pays de la personne (Afrique), par pays, avec leur source (19/11/2026).
-- Sources (relais) : FNE Cameroun, Emploi.cm, Emploi.ci, Africarrières (17 pays), Cameroon Desk, GoAfrica (7 pays), missions freelance,
-- et les offres relevées dans le groupe Telegram « FNE BAFIA - Emploi & Opportunités ».
-- Une fiche « Bien postuler » par offre (entreprise, ce qu'elle cherche, employé type, CV et lettre adaptés) est préparée par le relais.

-- 1. Une offre peut viser n'importe quel pays (plus seulement les destinations de voyage), ou le télétravail (REMOTE).
alter table public.tv_offres drop constraint if exists tv_offres_destination_fkey;
alter table public.tv_offres drop constraint if exists tv_offres_destination_check;
alter table public.tv_offres add constraint tv_offres_destination_check check (destination ~ '^([A-Z]{2}|REMOTE)$');
-- date limite de candidature quand l'annonce la donne : passée, l'offre n'est plus montrée
alter table public.tv_offres add column if not exists date_limite date;
create index if not exists tv_offres_pays_idx on public.tv_offres (destination, active, publiee_le desc);

-- 2. Fiches « Bien postuler » : e:<entreprise> (30 jours) et o:<offre>. Écrites par le relais seulement.
create table if not exists public.tv_fiches (
  cle text primary key check (char_length(cle) between 3 and 140),
  fiche jsonb not null check (pg_column_size(fiche) < 60000),
  maj_le timestamptz not null default now()
);
alter table public.tv_fiches enable row level security;
revoke all on public.tv_fiches from anon, authenticated;

-- 3. Les offres d'un pays, pour l'onglet « Dans mon pays ». Sans formule complète : les premières seulement (réglage emploi_offres_expire).
create or replace function public.tv_offres_pays(p_pays text default null, p_mot text default '', p_limite integer default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  u uuid := (select auth.uid());
  pr public.tv_profils;
  pays text;
  complet boolean;
  visibles integer;
  lim integer := least(greatest(coalesce(p_limite, 60), 1), 150);
  -- le site envoie le mot déjà en minuscules et sans accents, comme les mots rangés par le relais
  mot text := left(lower(coalesce(p_mot, '')), 60);
  total integer;
  liste jsonb;
  dispo jsonb;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  pays := upper(coalesce(nullif(p_pays, ''), pr.pays_depart, 'CM'));
  if pays !~ '^([A-Z]{2}|REMOTE)$' then pays := 'CM'; end if;
  complet := public.tv_complet_de(u);
  if not complet then
    select (valeur #>> '{}')::integer into visibles from public.tv_reglages where cle = 'emploi_offres_expire';
    lim := least(lim, coalesce(visibles, 3));
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('code', d.destination, 'n', d.n) order by d.n desc), '[]'::jsonb) into dispo
  from (select destination, count(*) n from public.tv_offres
         where active and genre = 'emploi' and (date_limite is null or date_limite >= current_date)
           and source in ('fne-cameroun','emploi-cm','emploi-ci','africarrieres','cameroon-desks','goafrica','freelancer','codeur','telegram-fne-bafia')
         group by destination) d;

  select count(*), coalesce(jsonb_agg(x.ligne order by x.rang) filter (where x.rang <= lim), '[]'::jsonb) into total, liste
  from (
    select jsonb_build_object('id', o.id, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url,
             'source', o.source, 'publieeLe', o.publiee_le, 'dateLimite', o.date_limite, 'pays', o.destination,
             'nouvelle', o.cree_le > now() - interval '3 days') as ligne,
           row_number() over (order by (o.date_limite is not null and o.date_limite >= current_date) desc, o.publiee_le desc nulls last, o.cree_le desc) as rang
    from public.tv_offres o
    where o.destination = pays and o.active and o.genre = 'emploi'
      and (o.date_limite is null or o.date_limite >= current_date)
      and (mot = '' or o.mots like '%' || mot || '%' or o.titre_n like '%' || mot || '%')
  ) x;

  return jsonb_build_object('pays', pays, 'complet', complet, 'total', coalesce(total, 0), 'offres', liste, 'paysDispo', dispo);
end;
$$;
revoke all on function public.tv_offres_pays(text, text, integer) from public, anon;
grant execute on function public.tv_offres_pays(text, text, integer) to authenticated;

-- 4. La fiche déjà préparée d'une offre (sinon le site la demande au relais).
create or replace function public.tv_fiche_offre(p_offre uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select auth.uid()) is null then null else (select f.fiche from public.tv_fiches f where f.cle = 'o:' || p_offre::text) end;
$$;
revoke all on function public.tv_fiche_offre(uuid) from public, anon;
grant execute on function public.tv_fiche_offre(uuid) to authenticated;

-- 5. Le relais range aussi la date limite quand la source la donne.
create or replace function public.tv_offres_ranger(p jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if coalesce((select auth.role()), '') <> 'service_role' and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'Interdit.' using errcode = '42501';
  end if;
  insert into public.tv_offres as t (source, ref, destination, genre, titre, employeur, lieu, resume, url, langue, domaine, titre_n, mots, cles, visa, publiee_le, date_limite, vue_le, active)
  select x.source, x.ref, x.destination, coalesce(x.genre, 'emploi'), x.titre, coalesce(x.employeur, ''), coalesce(x.lieu, ''), coalesce(x.resume, ''),
         x.url, coalesce(x.langue, ''), coalesce(x.domaine, ''), coalesce(x.titre_n, ''), coalesce(x.mots, ''), coalesce(x.cles, '{}'),
         coalesce(x.visa, false), x.publiee_le, x.date_limite, now(), true
  from jsonb_to_recordset(p) as x(source text, ref text, destination text, genre text, titre text, employeur text, lieu text, resume text, url text,
                                  langue text, domaine text, titre_n text, mots text, cles text[], visa boolean, publiee_le date, date_limite date)
  where x.destination ~ '^([A-Z]{2}|REMOTE)$'
  on conflict (source, ref) do update
     set titre = excluded.titre, employeur = excluded.employeur, lieu = excluded.lieu, resume = excluded.resume, url = excluded.url,
         langue = excluded.langue, domaine = excluded.domaine, titre_n = excluded.titre_n, mots = excluded.mots,
         cles = (select coalesce(array_agg(c), '{}') from (select distinct c from unnest(t.cles || excluded.cles) c limit 40) d),
         visa = t.visa or excluded.visa, publiee_le = coalesce(excluded.publiee_le, t.publiee_le), date_limite = coalesce(excluded.date_limite, t.date_limite),
         vue_le = now(), active = true;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.tv_offres_ranger(jsonb) from public, anon, authenticated;
grant execute on function public.tv_offres_ranger(jsonb) to service_role;
