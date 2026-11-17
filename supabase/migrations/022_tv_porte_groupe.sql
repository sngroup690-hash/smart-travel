-- SMART TRAVEL (Frank, 17/11/2026 au soir) : « des gens sont dans le groupe mais l'admin ne montre que 4 inscrits ;
-- personne ne doit pouvoir entrer dans le groupe sans s'inscrire ».
-- Le lien d'un groupe WhatsApp se transfère de main en main : la seule vraie porte est le réglage WhatsApp
-- « Approuver les nouveaux membres ». Le relais lit alors les demandes d'entrée (par Carole, le serveur WhatsApp)
-- et accepte tout seul celles dont le numéro est celui d'un inscrit ; les autres reçoivent une fois le lien d'inscription.

-- 1. Numéros des inscrits (chiffres seuls, sans « + ») : lus par le relais uniquement (clé de service).
create or replace function public.tv_numeros_inscrits()
returns table (numero text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct regexp_replace(t, '[^0-9]', '', 'g')
    from (
      select coalesce(nullif(btrim(p.telephone), ''), btrim(u.raw_user_meta_data ->> 'telephone'), '') as t
        from auth.users u
        left join public.tv_profils p on p.user_id = u.id
    ) x
   where t ~ '^\+[1-9][0-9]{7,14}$';
$$;
revoke all on function public.tv_numeros_inscrits() from public, anon, authenticated;
grant execute on function public.tv_numeros_inscrits() to service_role;

-- 2. Journal de la porte : chaque demande d'entrée vue, acceptée ou invitée à s'inscrire (une seule invitation par numéro et par groupe).
create table if not exists public.tv_groupe_porte (
  lien text not null,
  numero text not null,
  statut text not null check (statut in ('accepte', 'invite')),
  vu_le timestamptz not null default now(),
  invite_le timestamptz,
  accepte_le timestamptz,
  primary key (lien, numero)
);
alter table public.tv_groupe_porte enable row level security;
-- lecture par les administrateurs de Smart TRAVEL (tableau de bord) ; écriture par le relais seulement (clé de service)
drop policy if exists tv_groupe_porte_admin on public.tv_groupe_porte;
create policy tv_groupe_porte_admin on public.tv_groupe_porte for select to authenticated
  using (coalesce(public.tv_est_admin(), false));
