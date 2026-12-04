-- Guides PDF (page /guides) : ce que l'admin peut changer sans toucher au code.
-- Le site garde ses textes par défaut (lib/travel/guides-ebooks.ts) ; une ligne ici remplace seulement les champs remplis
-- (titre, prix, prix barré, lien d'achat, badge, textes des boutons, mention de promotion, guide caché).
-- La ligne « _commun » porte les réglages de toutes les pages (textes des boutons d'achat, barre fixe).

create table if not exists public.tv_guides (
  slug text primary key check (slug ~ '^[a-z0-9_-]{2,60}$'),
  donnees jsonb not null default '{}'::jsonb
    check (jsonb_typeof(donnees) = 'object' and pg_column_size(donnees) < 100000),
  maj_le timestamptz not null default now()
);

alter table public.tv_guides enable row level security;
revoke all on public.tv_guides from anon, authenticated;

-- Lecture publique : seulement ce que les pages affichent.
create or replace function public.tv_guides_publics()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(g.slug, g.donnees), '{}'::jsonb) from public.tv_guides g;
$$;

create or replace function public.tv_admin_guides()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return coalesce((select jsonb_object_agg(g.slug, g.donnees || jsonb_build_object('_maj', g.maj_le)) from public.tv_guides g), '{}'::jsonb);
end;
$$;

-- Enregistre les champs d'un guide. Un objet vide remet le guide à ses textes par défaut.
create or replace function public.tv_admin_guide_modifier(p_slug text, p_donnees jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d jsonb;
begin
  perform public.tv_admin_exiger();
  if p_slug is null or p_slug !~ '^[a-z0-9_-]{2,60}$' then
    raise exception 'Guide inconnu.' using errcode = '22023';
  end if;
  if p_donnees is null or jsonb_typeof(p_donnees) <> 'object' then
    raise exception 'Les réglages du guide sont attendus.' using errcode = '22023';
  end if;
  -- Les champs laissés vides sont retirés : le site reprend alors sa valeur par défaut.
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into d
    from jsonb_each(p_donnees - '_maj') as e(k, v)
   where not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
              or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 0));
  if d ? 'prix' and (jsonb_typeof(d->'prix') <> 'number' or (d->>'prix')::numeric < 0 or (d->>'prix')::numeric > 1000000) then
    raise exception 'Prix refusé : un nombre entre 0 et 1 000 000 est attendu.' using errcode = '22023';
  end if;
  if d ? 'prixBarre' and (jsonb_typeof(d->'prixBarre') <> 'number' or (d->>'prixBarre')::numeric < 0 or (d->>'prixBarre')::numeric > 1000000) then
    raise exception 'Prix barré refusé : un nombre entre 0 et 1 000 000 est attendu.' using errcode = '22023';
  end if;
  if d ? 'lienAchat' and (d->>'lienAchat') !~ '^https://' then
    raise exception 'Le lien d''achat doit commencer par https://' using errcode = '22023';
  end if;
  if pg_column_size(d) >= 100000 then
    raise exception 'Trop de texte pour ce guide.' using errcode = '22023';
  end if;
  if d = '{}'::jsonb then
    delete from public.tv_guides where slug = p_slug;
  else
    insert into public.tv_guides (slug, donnees, maj_le) values (p_slug, d, now())
    on conflict (slug) do update set donnees = excluded.donnees, maj_le = now();
  end if;
  return d;
end;
$$;

revoke execute on function public.tv_guides_publics() from public;
revoke execute on function public.tv_admin_guides() from public;
revoke execute on function public.tv_admin_guide_modifier(text, jsonb) from public;
grant execute on function public.tv_guides_publics() to anon, authenticated;
grant execute on function public.tv_admin_guides() to authenticated;
grant execute on function public.tv_admin_guide_modifier(text, jsonb) to authenticated;
