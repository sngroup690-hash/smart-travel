-- SMART TRAVEL (demandes de Frank, 17/11/2026) :
--   1. le lien du groupe WhatsApp n'est donné qu'aux personnes INSCRITES, avec un numéro WhatsApp connu ;
--   2. un administrateur peut donner l'accès (Essentiel ou Complet) à qui il veut, depuis /admin, sans paiement.

-- ---------------------------------------------------------------- 1. Groupe réservé aux inscrits
-- Avant : la fonction répondait à tout visiteur. Maintenant : compte connecté + numéro au format international
-- (dans le profil, ou dans le compte quand le profil n'existe pas encore). Sinon : rien.
create or replace function public.tv_groupe_tunnel(p_pays text default null)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1
      from auth.users u
      left join public.tv_profils p on p.user_id = u.id
     where u.id = (select auth.uid())
       and coalesce(nullif(btrim(p.telephone), ''), btrim(u.raw_user_meta_data ->> 'telephone'), '') ~ '^\+[1-9][0-9]{7,14}$'
  ) then coalesce(
    (select nullif(btrim(valeur #>> '{}'), '') from public.tv_reglages
      where p_pays ~ '^[A-Za-z]{2}$' and cle = 'groupe_tunnel_' || lower(p_pays)),
    (select nullif(btrim(valeur #>> '{}'), '') from public.tv_reglages where cle = 'groupe_tunnel')
  ) end;
$$;
revoke all on function public.tv_groupe_tunnel(text) from public, anon;
grant execute on function public.tv_groupe_tunnel(text) to authenticated;

-- ---------------------------------------------------------------- 2. Accès offert par un administrateur
-- Trace de chaque accès offert : à qui, quoi, combien de jours, par qui.
create table if not exists public.tv_acces_offerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  niveau smallint not null check (niveau in (1, 2)),
  jours integer not null check (jours between 1 and 3650),
  par uuid,
  note text,
  cree_le timestamptz not null default now()
);
create index if not exists tv_acces_offerts_user on public.tv_acces_offerts (user_id);
alter table public.tv_acces_offerts enable row level security;
revoke all on table public.tv_acces_offerts from anon, authenticated;

-- Donne p_jours jours de la formule du niveau demandé (1 = Essentiel, 2 = Complet) au compte de cet e-mail.
-- Même règle qu'un paiement : les jours s'ajoutent, rien n'est perdu ; pendant l'essai, ils commencent à sa fin.
-- La personne doit déjà avoir un compte (inscrite sur Smart TRAVEL ou sur un autre Smart).
create or replace function public.tv_admin_acces_donner(p_email text, p_niveau integer, p_jours integer, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cible uuid;
  formule text;
  nom_formule text;
  debut timestamptz;
  a public.tv_abonnements;
begin
  perform public.tv_admin_exiger();
  if p_niveau is null or p_niveau not in (1, 2) then
    raise exception 'Choisissez la formule : Essentiel ou Complet.' using errcode = '22023';
  end if;
  if p_jours is null or p_jours < 1 or p_jours > 3650 then
    raise exception 'La durée va de 1 jour à 10 ans.' using errcode = '22023';
  end if;
  select u.id into cible from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if cible is null then
    raise exception 'Aucun compte avec cet e-mail. La personne doit d''abord s''inscrire sur Smart TRAVEL.' using errcode = 'P0002';
  end if;
  select f.code, f.nom into formule, nom_formule from public.tv_formules f where f.niveau = p_niveau order by f.actif desc, f.ordre limit 1;
  if formule is null then
    raise exception 'Aucune formule de ce niveau dans les réglages.' using errcode = 'P0002';
  end if;

  select greatest(now(), coalesce((select pr.essai_fin from public.tv_profils pr where pr.user_id = cible), now())) into debut;
  insert into public.tv_abonnements as x (user_id, expire_le, complet_le, formule_code, maj_le)
  values (cible, debut + make_interval(days => p_jours),
          case when p_niveau >= 2 then debut + make_interval(days => p_jours) end, formule, now())
  on conflict (user_id) do update
     set expire_le = greatest(x.expire_le, debut) + make_interval(days => p_jours),
         complet_le = case when p_niveau >= 2 then greatest(coalesce(x.complet_le, debut), debut) + make_interval(days => p_jours)
                           else x.complet_le end,
         formule_code = excluded.formule_code,
         maj_le = now()
  returning * into a;

  insert into public.tv_acces_offerts (user_id, niveau, jours, par, note)
  values (cible, p_niveau, p_jours, (select auth.uid()), nullif(btrim(coalesce(p_note, '')), ''));

  -- La fiche du Smart CRM suit ; une panne du CRM n'empêche jamais l'accès.
  begin
    perform public.tv_crm_fiche(cible);
  exception when others then
    raise warning 'tv_admin_acces_donner : fiche CRM non mise à jour (%)', sqlerrm;
  end;

  return jsonb_build_object('user', cible, 'formule', nom_formule, 'niveau', p_niveau, 'jours', p_jours,
                            'fin', a.expire_le, 'complet_fin', a.complet_le,
                            'profil', exists (select 1 from public.tv_profils pr where pr.user_id = cible));
end;
$$;
revoke all on function public.tv_admin_acces_donner(text, integer, integer, text) from public, anon;
grant execute on function public.tv_admin_acces_donner(text, integer, integer, text) to authenticated;
