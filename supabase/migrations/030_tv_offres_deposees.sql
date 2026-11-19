-- 💼 OFFRES D'EMPLOI DÉPOSÉES PAR LES ENTREPRISES (Frank, 19/11/2026) : « une partie où les entreprises qui cherchent des
-- employés viennent déposer leurs demandes, et elles nous paient 1 000 par offre ».
-- Page publique travel.smartbookcm.com/recruteurs (sans compte) → paiement Mobile Money par le relais
-- (/travel/recruteur/deposer, prix relu ici dans tv_reglages « prix_offre_recruteur ») → offre « payée » → RELECTURE de
-- l'administrateur (Smart TRAVEL interdit de faire payer les candidats) → publiée dans tv_offres, source « entreprise-directe »,
-- visible dans l'onglet « Dans mon pays » avec sa page /emploi/offre/<id>.

create table if not exists public.tv_offres_deposees (
  id uuid primary key default gen_random_uuid(),
  entreprise text not null check (char_length(entreprise) between 2 and 120),
  contact_nom text not null default '' check (char_length(contact_nom) <= 80),
  telephone text not null check (telephone ~ '^\+?[0-9]{8,15}$'),
  email text not null default '' check (email = '' or (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' and char_length(email) <= 120)),
  pays text not null check (pays ~ '^([A-Z]{2}|REMOTE)$'),
  ville text not null default '' check (char_length(ville) <= 80),
  titre text not null check (char_length(titre) between 3 and 140),
  description text not null check (char_length(description) between 20 and 1200),
  postuler text not null default '' check (char_length(postuler) <= 300),
  site text not null default '' check (site = '' or (site ~ '^https://[^[:space:]]+$' and char_length(site) <= 300)),
  affiche text not null default '' check (affiche = '' or (affiche ~ '^https://[^[:space:]]+$' and char_length(affiche) <= 600)),
  date_limite date,
  montant_fcfa integer not null default 1000 check (montant_fcfa > 0),
  operateur text not null default '' check (char_length(operateur) <= 30),
  transaction_id text,
  jeton_hash text,
  statut text not null default 'attente_paiement' check (statut in ('attente_paiement', 'echouee', 'payee', 'publiee', 'refusee')),
  motif text not null default '' check (char_length(motif) <= 300),
  offre_id uuid,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  paye_le timestamptz,
  decide_le timestamptz
);
create index if not exists tv_offres_deposees_statut_idx on public.tv_offres_deposees (statut, cree_le desc);
create index if not exists tv_offres_deposees_telephone_idx on public.tv_offres_deposees (telephone, cree_le desc);
alter table public.tv_offres_deposees enable row level security;
revoke all on public.tv_offres_deposees from anon, authenticated;   -- écrite par le relais (clé de service), lue par l'admin via les fonctions

insert into public.tv_reglages (cle, valeur, note) values ('prix_offre_recruteur', '1000'::jsonb, 'Prix d''une offre d''emploi déposée par une entreprise (FCFA)')
on conflict (cle) do nothing;

-- Administration : liste des offres déposées (les plus récentes d'abord)
create or replace function public.tv_recruteurs_liste(p_statut text default '')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return coalesce((select jsonb_agg(to_jsonb(o) - 'jeton_hash' order by o.cree_le desc)
    from (select * from public.tv_offres_deposees
           where (coalesce(p_statut, '') = '' or statut = p_statut) and statut <> 'attente_paiement'
           order by cree_le desc limit 300) o), '[]'::jsonb);
end;
$$;
revoke all on function public.tv_recruteurs_liste(text) from public, anon;
grant execute on function public.tv_recruteurs_liste(text) to authenticated;

-- Administration : publier (offre payée et relue) ou refuser, avec un motif
create or replace function public.tv_recruteur_decider(p_id uuid, p_publier boolean, p_motif text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.tv_offres_deposees;
  nouvelle uuid;
  contact text;
begin
  perform public.tv_admin_exiger();
  select * into o from public.tv_offres_deposees where id = p_id for update;
  if o.id is null then raise exception 'Offre introuvable.'; end if;
  if not p_publier then
    update public.tv_offres_deposees set statut = 'refusee', motif = left(coalesce(p_motif, ''), 300), decide_le = now(), maj_le = now() where id = o.id;
    return jsonb_build_object('statut', 'refusee');
  end if;
  if o.statut <> 'payee' then raise exception 'Seule une offre payée peut être publiée.'; end if;
  if not exists (select 1 from public.tv_destinations where code = o.pays) then raise exception 'Ce pays n''est pas encore ouvert dans Smart TRAVEL.'; end if;
  contact := concat_ws(' · ', nullif(o.postuler, ''), 'WhatsApp / téléphone : +' || ltrim(o.telephone, '+'), nullif(o.email, ''));
  insert into public.tv_offres as t (source, ref, destination, genre, titre, employeur, lieu, resume, url, image, langue, domaine, titre_n, mots, cles, visa, publiee_le, date_limite, vue_le, active)
  values ('entreprise-directe', o.id::text, o.pays, 'emploi', o.titre, o.entreprise, o.ville,
          left(o.description || E'\n\nPour postuler : ' || contact, 1200),
          coalesce(nullif(o.site, ''), 'https://travel.smartbookcm.com/recruteurs'), nullif(o.affiche, ''), 'fr', '',
          lower(o.titre), lower(concat_ws(' ', o.titre, o.entreprise, o.ville, o.description)), '{}', false, current_date, o.date_limite, now(), true)
  on conflict (source, ref) do update set titre = excluded.titre, resume = excluded.resume, active = true, vue_le = now()
  returning t.id into nouvelle;
  update public.tv_offres_deposees set statut = 'publiee', offre_id = nouvelle, decide_le = now(), maj_le = now() where id = o.id;
  return jsonb_build_object('statut', 'publiee', 'offre', nouvelle);
end;
$$;
revoke all on function public.tv_recruteur_decider(uuid, boolean, text) from public, anon;
grant execute on function public.tv_recruteur_decider(uuid, boolean, text) to authenticated;

-- L'onglet « Dans mon pays » compte aussi les offres des entreprises (même fonction que la 029, une source de plus)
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
  e public.tv_emploi;
  pays text;
  complet boolean;
  visibles integer;
  lim integer := least(greatest(coalesce(p_limite, 60), 1), 150);
  mot text := left(lower(coalesce(p_mot, '')), 60);
  total integer;
  liste jsonb;
  dispo jsonb;
begin
  if u is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select * into pr from public.tv_profils where user_id = u;
  select * into e from public.tv_emploi where user_id = u;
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
           and source in ('fne-cameroun','emploi-cm','emploi-ci','africarrieres','cameroon-desks','goafrica','freelancer','codeur','telegram-fne-bafia','entreprise-directe')
         group by destination) d;

  select count(*), coalesce(jsonb_agg(x.ligne order by x.rang) filter (where x.rang <= lim), '[]'::jsonb) into total, liste
  from (
    select jsonb_build_object('id', o.id, 'titre', o.titre, 'employeur', o.employeur, 'lieu', o.lieu, 'resume', o.resume, 'url', o.url, 'image', o.image,
             'source', o.source, 'publieeLe', o.publiee_le, 'dateLimite', o.date_limite, 'pays', o.destination,
             'pourMoi', (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') > 0 or (pr.domaine <> '' and o.domaine = pr.domaine),
             'nouvelle', o.cree_le > now() - interval '3 days') as ligne,
           row_number() over (
             order by (o.source = 'entreprise-directe') desc,
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.titre_n like '%' || m || '%') desc,
                      (select count(*) from unnest(coalesce(e.mots_n, '{}')) m where o.mots like '%' || m || '%') desc,
                      (coalesce(pr.domaine, '') <> '' and o.domaine = pr.domaine) desc,
                      (o.date_limite is not null) desc, o.publiee_le desc nulls last, o.cree_le desc) as rang
    from public.tv_offres o
    where o.destination = pays and o.active and o.genre = 'emploi'
      and (o.date_limite is null or o.date_limite >= current_date)
      and (mot = '' or o.mots like '%' || mot || '%' or o.titre_n like '%' || mot || '%')
  ) x;

  return jsonb_build_object('pays', pays, 'complet', complet, 'total', coalesce(total, 0), 'offres', liste, 'paysDispo', dispo,
    'metier', coalesce(e.metier, ''));
end;
$$;
revoke all on function public.tv_offres_pays(text, text, integer) from public, anon;
grant execute on function public.tv_offres_pays(text, text, integer) to authenticated;
