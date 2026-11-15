-- SMART TRAVEL : durée prévue du séjour (jours pour un voyage, mois pour un séjour linguistique),
-- pour calculer la preuve de fonds quand elle est exigée par jour ou par mois.
alter table public.tv_profils add column if not exists duree_sejour integer check (duree_sejour between 1 and 365);
grant insert (duree_sejour), update (duree_sejour) on public.tv_profils to authenticated;
