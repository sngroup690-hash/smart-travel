-- Frank (18/11/2026) : plus jamais de code à 6 chiffres envoyé par e-mail. Base rzaepmvnkzmrhgdesssv (partagée).
-- - Client : l'e-mail seul ouvre le compte (fonction entree-rapide, mode « retour »).
-- - Compte qui a réglé une application Authenticator (Smart Book → Double vérification), et tout administrateur
--   ou membre de l'équipe qui en a une : l'e-mail + le code de l'application (vérifié par la fonction entree-rapide).
-- - Administrateur ou équipe SANS Authenticator : son mot de passe (sinon taper son e-mail suffirait à prendre
--   l'administration de tous les sites).

create or replace function public.entree_rapide_retour(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_uid uuid;
begin
  if v_email = '' then
    return null;
  end if;
  select u.id into v_uid
  from auth.users u
  where lower(u.email) = v_email and u.deleted_at is null
  limit 1;
  if v_uid is null then
    return null;
  end if;
  if public.entree_rapide_protege(v_email) then
    return null;
  end if;
  if exists (select 1 from auth.mfa_factors f where f.user_id = v_uid and f.factor_type = 'totp' and f.status = 'verified') then
    return null;
  end if;
  return v_uid;
end;
$$;
revoke execute on function public.entree_rapide_retour(text) from public, anon, authenticated;
grant execute on function public.entree_rapide_retour(text) to service_role;

-- Les clés Authenticator du compte (vide s'il n'en a pas) : lues SEULEMENT par la fonction entree-rapide.
create or replace function public.entree_rapide_authenticator(p_email text)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(f.secret), '{}')
  from auth.mfa_factors f
  join auth.users u on u.id = f.user_id
  where lower(u.email) = lower(btrim(coalesce(p_email, ''))) and u.deleted_at is null
    and f.factor_type = 'totp' and f.status = 'verified' and coalesce(f.secret, '') <> '';
$$;
revoke execute on function public.entree_rapide_authenticator(text) from public, anon, authenticated;
grant execute on function public.entree_rapide_authenticator(text) to service_role;

-- Smart TRAVEL : l'accès offert s'ouvre à l'inscription (plus par le lien du groupe). Les inscrits qui n'ont pas encore
-- de dossier le reçoivent au premier enregistrement ; ceux dont l'accès s'est fermé à la création reçoivent 7 jours.
insert into public.tv_cadeaux (user_id)
select u.id from auth.users u
where u.raw_user_meta_data->>'entree_rapide' = 'travel'
on conflict (user_id) do nothing;

do $$
begin
  perform set_config('tv.cadeau', '1', true);
  update public.tv_profils p set essai_fin = now() + interval '7 days'
  where p.essai_fin <= p.cree_le + interval '5 minutes';
  perform set_config('tv.cadeau', '', true);
end;
$$;
