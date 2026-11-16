-- Tunnel d'entrée (demande de Frank, 16/11/2026), base rzaepmvnkzmrhgdesssv.
--
-- 1. Partagé avec Smart Foods : l'entrée rapide (nom + e-mail → compte créé tout seul) passe par la fonction
--    « entree-rapide » (supabase/functions/entree-rapide). Elle note chaque compte créé (frein contre les abus)
--    et refuse d'ouvrir sans preuve un e-mail qui a des droits donnés par e-mail (collaborateurs, membres
--    invités, délégués, accès aux outils, webinaires des invités) : ces personnes passent par la connexion normale.
-- 2. Smart TRAVEL : après l'inscription, la personne rejoint le groupe WhatsApp du tunnel (lien réglé dans
--    l'admin, clé « groupe_tunnel »). Le lien posé dans le groupe (travel.smartbookcm.com/cadeau) ouvre l'accès
--    gratuit de la période (« jours_essai », 7 jours). Tant que le lien du groupe n'est pas réglé, l'essai démarre
--    tout seul à la création du profil, comme avant.
-- 3. Le numéro WhatsApp n'est plus obligatoire pour créer le profil (nom + e-mail suffisent).

-- ———————————————————————————— 1. Entrée rapide (partagé) ————————————————————————————
create table if not exists public.entree_rapide_journal (
  id bigint generated always as identity primary key,
  cree_le timestamptz not null default now(),
  site text not null,
  reseau text not null,
  user_id uuid
);
create index if not exists entree_rapide_journal_reseau on public.entree_rapide_journal (reseau, cree_le desc);
create index if not exists entree_rapide_journal_date on public.entree_rapide_journal (cree_le desc);
alter table public.entree_rapide_journal enable row level security;
revoke all on public.entree_rapide_journal from anon, authenticated;

create or replace function public.entree_rapide_protege(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with e as (select lower(btrim(coalesce(p_email, ''))) as m)
  select exists (select 1 from public.collaborateurs c, e where lower(c.email) = e.m and c.retire_le is null)
      or exists (select 1 from public.acces_outils a, e where lower(a.email) = e.m)
      or exists (select 1 from public.iv_acces a, e where lower(a.email) = e.m)
      or exists (select 1 from public.pub_campagnes a, e where lower(a.email) = e.m)
      or exists (select 1 from public.pub_delegues a, e where lower(a.email) = e.m)
      or exists (select 1 from public.sa_campagnes a, e where lower(a.email) = e.m)
      or exists (select 1 from public.rd_membres a, e where lower(a.email) = e.m)
      or exists (select 1 from public.rn_membres a, e where lower(a.email) = e.m)
      or exists (select 1 from public.sg_membres a, e where lower(a.email) = e.m)
      or exists (select 1 from public.wb_webinaires a, e where lower(a.proprietaire_email) = e.m);
$$;
revoke execute on function public.entree_rapide_protege(text) from public, anon, authenticated;
grant execute on function public.entree_rapide_protege(text) to service_role;

-- ———————————————————————————— 2. Groupe du tunnel et accès offert (Smart TRAVEL) ————————————————————————————
insert into public.tv_reglages (cle, valeur, note)
values ('groupe_tunnel', '""'::jsonb, 'Lien d''invitation du groupe WhatsApp que la personne rejoint juste après son inscription (https://chat.whatsapp.com/…). Vide = l''essai démarre tout seul à l''inscription.')
on conflict (cle) do nothing;

-- Les personnes qui ont ouvert le lien du groupe (une fois par compte).
create table if not exists public.tv_cadeaux (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ouvert_le timestamptz not null default now()
);
alter table public.tv_cadeaux enable row level security;
drop policy if exists tv_cadeaux_lire on public.tv_cadeaux;
create policy tv_cadeaux_lire on public.tv_cadeaux for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.tv_cadeaux from anon, authenticated;

-- Lien du groupe du tunnel : public (page « merci » juste après l'inscription).
create or replace function public.tv_groupe_tunnel()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(valeur #>> '{}'), '') from public.tv_reglages where cle = 'groupe_tunnel';
$$;
grant execute on function public.tv_groupe_tunnel() to anon, authenticated;

-- Essai : à la création du profil, il démarre tout seul seulement si le groupe du tunnel n'est pas réglé
-- ou si la personne a déjà ouvert le lien du groupe. Ensuite, seule tv_cadeau_ouvrir peut le changer.
create or replace function public.tv_profils_avant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jours integer;
  tunnel text;
begin
  if tg_op = 'INSERT' then
    select (valeur #>> '{}')::integer into jours from public.tv_reglages where cle = 'jours_essai';
    select nullif(btrim(valeur #>> '{}'), '') into tunnel from public.tv_reglages where cle = 'groupe_tunnel';
    if tunnel is null or exists (select 1 from public.tv_cadeaux c where c.user_id = new.user_id) then
      new.essai_fin := now() + make_interval(days => coalesce(jours, 7));
    else
      new.essai_fin := now();
    end if;
    new.cree_le := now();
  else
    if coalesce(current_setting('tv.cadeau', true), '') <> '1' then
      new.essai_fin := old.essai_fin;
    end if;
    new.cree_le := old.cree_le;
    new.user_id := old.user_id;
  end if;
  new.maj_le := now();
  return new;
end;
$$;

-- Le lien posé dans le groupe : ouvre l'accès gratuit de la période, une seule fois par compte.
create or replace function public.tv_cadeau_ouvrir()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  jours integer;
  p record;
  fin timestamptz;
  nouveau boolean := false;
begin
  if v_uid is null then
    raise exception 'Connectez-vous d''abord.' using errcode = '28000';
  end if;
  select coalesce((valeur #>> '{}')::integer, 7) into jours from public.tv_reglages where cle = 'jours_essai';
  jours := coalesce(jours, 7);
  insert into public.tv_cadeaux (user_id) values (v_uid) on conflict (user_id) do nothing;
  select essai_fin, cree_le into p from public.tv_profils where user_id = v_uid;
  if not found then
    -- Pas encore de profil : l'accès démarrera à la création du profil (questionnaire).
    return jsonb_build_object('jours', jours, 'essai_fin', null, 'profil', false, 'nouveau', true);
  end if;
  if p.essai_fin <= p.cree_le + interval '5 minutes' then
    perform set_config('tv.cadeau', '1', true);
    update public.tv_profils set essai_fin = now() + make_interval(days => jours) where user_id = v_uid returning essai_fin into fin;
    perform set_config('tv.cadeau', '', true);
    nouveau := true;
  else
    fin := p.essai_fin;
  end if;
  return jsonb_build_object('jours', jours, 'essai_fin', fin, 'profil', true, 'nouveau', nouveau);
end;
$$;
revoke execute on function public.tv_cadeau_ouvrir() from public, anon;
grant execute on function public.tv_cadeau_ouvrir() to authenticated;

-- ———————————————————————————— 3. Numéro WhatsApp facultatif ————————————————————————————
alter table public.tv_profils alter column telephone drop not null;

create or replace function public.tv_profils_fiche()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.nom := btrim(regexp_replace(coalesce(new.nom, ''), '\s+', ' ', 'g'));
  new.telephone := nullif(regexp_replace(coalesce(new.telephone, ''), '[^0-9+]', '', 'g'), '');
  if tg_op = 'INSERT' or new.nom is distinct from old.nom or new.telephone is distinct from old.telephone then
    if char_length(new.nom) < 2 then
      raise exception 'Indiquez votre nom.' using errcode = '23514';
    end if;
    if new.telephone is not null and new.telephone !~ '^\+[1-9][0-9]{7,14}$' then
      raise exception 'Indiquez votre numéro WhatsApp avec l''indicatif du pays (exemple : +237 6 77 12 34 56).' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
