-- Inscription par le NOM + le NUMÉRO WhatsApp seulement (Frank, 01/12/2026) : « beaucoup ne savent pas ce qu'est une
-- adresse e-mail ». La fonction entree-rapide crée alors le compte avec une adresse technique tirée du numéro
-- (<chiffres>@tel.smartbookcm.com, jamais utilisée pour écrire) et retrouve le compte d'un numéro déjà inscrit.
--
-- Sécurité : un numéro n'ouvre QUE un compte né de l'inscription rapide de Smart TRAVEL ou Smart Foods (ou de cette
-- adresse technique). Jamais un compte Smart Book, Smart Voice, payé ou d'équipe : un numéro se devine plus facilement
-- qu'une adresse e-mail. Ces comptes-là continuent d'entrer avec leur e-mail.

create or replace function public.entree_rapide_email_du_telephone(p_tel text)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  with n as (select regexp_replace(coalesce(p_tel, ''), '\D', '', 'g') as chiffres)
  select u.email
  from auth.users u, n
  where length(n.chiffres) between 8 and 15
    and u.deleted_at is null
    and (
      lower(u.email) = n.chiffres || '@tel.smartbookcm.com'
      or (
        u.raw_user_meta_data->>'entree_rapide' in ('travel', 'foods')
        and regexp_replace(coalesce(u.raw_user_meta_data->>'telephone', ''), '\D', '', 'g') = n.chiffres
      )
    )
  order by u.last_sign_in_at desc nulls last, u.created_at desc
  limit 1
$$;

revoke all on function public.entree_rapide_email_du_telephone(text) from public, anon, authenticated;
grant execute on function public.entree_rapide_email_du_telephone(text) to service_role;
