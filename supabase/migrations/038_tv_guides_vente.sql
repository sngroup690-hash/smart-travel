-- Vente des guides PDF directement sur Smart TRAVEL (plus de Chariow) : Mobile Money ou carte, sans compte.
-- * tv_guides_vente : les guides en vente et leur prix d'origine (le prix réglé dans Admin → Guides, tv_guides, passe avant) ;
-- * tv_guides_achats : chaque achat (e-mail de l'acheteur, montant relu en base par le relais, statut du paiement) ;
-- * coffre privé « travel-guides » : les PDF, rangés par guide (travel-guides/<guide>/fichier.pdf), déposés dans l'admin.
--   Seul le relais (clé de service) crée les liens de téléchargement, et seulement pour un achat payé.

create table if not exists public.tv_guides_vente (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,60}$'),
  titre text not null,
  prix_fcfa integer not null check (prix_fcfa between 100 and 1000000),
  actif boolean not null default true
);

insert into public.tv_guides_vente (slug, titre, prix_fcfa) values
  ('guide-complet-120-pays', 'Visa Réussi : le guide complet pour réussir votre voyage et votre immigration', 2490),
  ('immigration-facile-3-pays', 'Immigration facile : le pack Australie, Canada et Luxembourg', 3265),
  ('luxembourg-immigration', 'Immigrer au Luxembourg sans frais d''agence', 1890),
  ('allemagne-immigration', 'Allemagne : le guide pour préparer son dossier d''immigration soi-même, sans agence', 3021),
  ('australie-immigration', 'Immigrer en Australie sans agence', 1890),
  ('canada-bourse', 'Étudier au Canada avec une bourse', 2490),
  ('canada-immigration', 'Immigrer au Canada', 2070)
on conflict (slug) do nothing;

create table if not exists public.tv_guides_achats (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.tv_guides_vente (slug),
  titre text not null,
  email text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  nom text not null default '',
  telephone text,
  operateur text,
  montant_fcfa integer not null,
  statut text not null default 'en_cours' check (statut in ('en_cours', 'reussi', 'echoue')),
  transaction_id text,
  jeton_hash text not null,
  email_envoye_le timestamptz,
  paye_le timestamptz,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists tv_guides_achats_email on public.tv_guides_achats (lower(email));
create index if not exists tv_guides_achats_cree on public.tv_guides_achats (cree_le desc);

alter table public.tv_guides_vente enable row level security;
alter table public.tv_guides_achats enable row level security;
revoke all on public.tv_guides_vente, public.tv_guides_achats from anon, authenticated;

-- Prix et titre de vente d'un guide, lus par le relais : le prix de l'admin (tv_guides) passe avant le prix d'origine.
create or replace function public.tv_guide_prix(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', v.slug,
    'titre', coalesce(nullif(btrim(g.donnees->>'titre'), ''), v.titre),
    'prix', coalesce(case when jsonb_typeof(g.donnees->'prix') = 'number' and (g.donnees->>'prix')::numeric >= 100
                          then round((g.donnees->>'prix')::numeric)::integer end, v.prix_fcfa))
    from public.tv_guides_vente v
    left join public.tv_guides g on g.slug = v.slug
   where v.slug = p_slug and v.actif;
$$;
revoke all on function public.tv_guide_prix(text) from public, anon, authenticated;
grant execute on function public.tv_guide_prix(text) to service_role;

-- Admin → Guides : les ventes (les 300 dernières) et le total encaissé.
create or replace function public.tv_admin_guides_ventes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return jsonb_build_object(
    'ventes', coalesce((select jsonb_agg(to_jsonb(a) - 'jeton_hash' order by a.cree_le desc)
                          from (select * from public.tv_guides_achats order by cree_le desc limit 300) a), '[]'::jsonb),
    'total_fcfa', coalesce((select sum(montant_fcfa) from public.tv_guides_achats where statut = 'reussi'), 0),
    'nombre', (select count(*) from public.tv_guides_achats where statut = 'reussi'));
end;
$$;
revoke all on function public.tv_admin_guides_ventes() from public, anon;
grant execute on function public.tv_admin_guides_ventes() to authenticated;

-- Coffre privé des PDF (50 Mo au plus par fichier, PDF seulement). Les administrateurs déposent, lisent et retirent.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('travel-guides', 'travel-guides', false, 52428800, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "travel-guides admin lire" on storage.objects;
drop policy if exists "travel-guides admin deposer" on storage.objects;
drop policy if exists "travel-guides admin modifier" on storage.objects;
drop policy if exists "travel-guides admin retirer" on storage.objects;
create policy "travel-guides admin lire" on storage.objects for select to authenticated
  using (bucket_id = 'travel-guides' and public.tv_est_admin());
create policy "travel-guides admin deposer" on storage.objects for insert to authenticated
  with check (bucket_id = 'travel-guides' and public.tv_est_admin());
create policy "travel-guides admin modifier" on storage.objects for update to authenticated
  using (bucket_id = 'travel-guides' and public.tv_est_admin());
create policy "travel-guides admin retirer" on storage.objects for delete to authenticated
  using (bucket_id = 'travel-guides' and public.tv_est_admin());
