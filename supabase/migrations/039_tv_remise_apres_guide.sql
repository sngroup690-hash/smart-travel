-- SMART TRAVEL : réduction sur l'abonnement offerte après l'achat d'un guide (04/12/2026).
-- Le pourcentage et la durée se règlent dans Admin → Guides (tv_guides, ligne « _commun », champ remise
-- {pourcentage, jours} ; 30 % pendant 7 jours si rien n'est réglé). Le relais vérifie l'achat du guide (signature de la
-- référence), calcule le prix réduit lui-même et ne laisse servir la réduction qu'une fois par guide acheté.

alter table public.tv_guides_achats
  add column if not exists remise_utilisee_le timestamptz,
  add column if not exists remise_paiement uuid;

alter table public.tv_paiements
  add column if not exists achat_guide uuid references public.tv_guides_achats(id) on delete set null;

create index if not exists tv_paiements_achat_guide on public.tv_paiements (achat_guide) where achat_guide is not null;
