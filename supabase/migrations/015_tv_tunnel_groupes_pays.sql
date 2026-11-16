-- Tunnel Smart TRAVEL, suite (demande de Frank, 16/11/2026) : un groupe WhatsApp par pays (Luxembourg, Australie,
-- Canada…) en plus du groupe général. La page de pub d'un pays (/inscription?pays=CA) mène au groupe de ce pays ;
-- sans lien pour ce pays, au groupe général « groupe_tunnel ». Les liens se collent dans Admin → Réglages.
-- L'essai ne passe par le lien du groupe (/cadeau) que si au moins un lien de groupe du tunnel est réglé.

insert into public.tv_reglages (cle, valeur, note)
select 'groupe_tunnel_' || lower(c), '""'::jsonb, 'Lien d''invitation du groupe WhatsApp de ce pays, rejoint juste après l''inscription depuis la page de ce pays (vide = groupe général).'
from unnest(array['CA','DE','FR','BE','LU','IT','GB','AU','TR','CN','PT','ES','CH','NL','PL','IE','RU','MA','AE','JP']) as c
on conflict (cle) do nothing;

drop function if exists public.tv_groupe_tunnel();
create or replace function public.tv_groupe_tunnel(p_pays text default null)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select nullif(btrim(valeur #>> '{}'), '') from public.tv_reglages
      where p_pays ~ '^[A-Za-z]{2}$' and cle = 'groupe_tunnel_' || lower(p_pays)),
    (select nullif(btrim(valeur #>> '{}'), '') from public.tv_reglages where cle = 'groupe_tunnel')
  );
$$;
grant execute on function public.tv_groupe_tunnel(text) to anon, authenticated;

create or replace function public.tv_profils_avant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jours integer;
  tunnel boolean;
begin
  if tg_op = 'INSERT' then
    select (valeur #>> '{}')::integer into jours from public.tv_reglages where cle = 'jours_essai';
    select exists (select 1 from public.tv_reglages where cle like 'groupe\_tunnel%' and nullif(btrim(valeur #>> '{}'), '') is not null) into tunnel;
    if not tunnel or exists (select 1 from public.tv_cadeaux c where c.user_id = new.user_id) then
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
