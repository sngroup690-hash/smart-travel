-- SMART TRAVEL : « En attendant les offres » (espace emploi, demande de Frank du 16/11/2026).
-- Ce que la personne peut faire DANS SON PAYS en attendant une offre d'emploi à l'étranger : formations gratuites
-- ou financées, bourses, programmes d'emploi des jeunes, stages, concours, entrepreneuriat.
-- Règle de Frank : NOS formations toujours en premier, avant toute autre formation :
--   1. l'atelier Smart Gain IA (lu en direct dans public.gn_public, le même que la page smartgainia.tech/atelier) ;
--   2. les formations en présentiel de public.fo_formations (pages www.smartbookcm.com/formation/<slug>), lues en base :
--      vraies dates, vrais prix, rien à retaper ici ;
--   3. les lignes de tv_opportunites marquées « nous » (ajoutées dans l'admin).
-- Les autres opportunités viennent de recherche/opportunites/<PAYS>.json (sources officielles datées, lien vers chaque
-- source), versées par scripts/opportunites.mjs → tv_opportunites_importer. Une ligne retouchée dans /admin n'est plus
-- écrasée par un nouvel import. Une date limite passée cache la ligne toute seule.

create table if not exists public.tv_opportunites (
  id uuid primary key default gen_random_uuid(),
  cle text not null unique check (char_length(cle) between 3 and 140),
  -- Code du pays de départ (CM, CI, SN…) ou « AF » : ouvert à toute l'Afrique francophone / en ligne.
  pays text not null check (pays ~ '^[A-Z]{2}$'),
  -- Pour « AF » : pays concernés (vide = tous).
  pays_concernes text[] not null default '{}',
  type text not null check (type in ('formation', 'bourse', 'emploi', 'stage', 'concours', 'entrepreneuriat')),
  titre text not null check (char_length(titre) between 3 and 120),
  organisme text not null default '' check (char_length(organisme) <= 160),
  texte text not null default '' check (char_length(texte) <= 700),
  public text not null default '' check (char_length(public) <= 300),
  gratuit boolean,
  lieu text not null default '' check (char_length(lieu) <= 160),
  etat text not null default 'recurrent' check (etat in ('ouvert', 'permanent', 'recurrent')),
  periode text not null default '' check (char_length(periode) <= 200),
  date_limite date,
  url text not null check (url ~ '^https://[^\s<>"'']+$'),
  source text not null default '' check (source = '' or source ~ '^https://[^\s<>"'']+$'),
  preuve text not null default '' check (char_length(preuve) <= 200),
  -- Nos formations (Frank Simo) : toujours en tête.
  nous boolean not null default false,
  ordre integer not null default 100,
  publie boolean not null default true,
  -- « import » (fiches de recherche) ou « admin » (ajoutée à la main).
  origine text not null default 'import' check (origine in ('import', 'admin')),
  -- Modifiée ou retirée dans /admin : un nouvel import ne la touche plus.
  retouche boolean not null default false,
  verifie_le date,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

create index if not exists tv_opportunites_pays on public.tv_opportunites (pays) where publie;

alter table public.tv_opportunites enable row level security;
revoke all on public.tv_opportunites from anon, authenticated;
-- Aucune lecture directe : tout passe par les fonctions ci-dessous.

insert into public.tv_reglages (cle, valeur, note) values
  ('opportunites_presentiel_pays', to_jsonb(''::text),
   'Espace emploi, onglet « En attendant » : à qui montrer les formations en présentiel de Frank (table fo_formations de Smart Book). Vide = à tout le monde ; sinon codes des pays de départ séparés par des virgules, par exemple CM ou CM,GA,CG.'),
  ('opportunites_atelier', 'true'::jsonb,
   'Espace emploi, onglet « En attendant » : montrer l''atelier Smart Gain IA en premier (dates lues dans Admin → Smart Gain IA de Smart Book). true = oui, false = non.')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------- Nos formations (lues en direct)
create or replace function public.tv_opportunites_nous(p_pays text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  res jsonb := '[]'::jsonb;
  w json;
  debut timestamptz;
  jours integer;
  presentiel text := coalesce((select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'opportunites_presentiel_pays'), '');
  atelier boolean := coalesce((select (g.valeur #>> '{}')::boolean from public.tv_reglages g where g.cle = 'opportunites_atelier'), true);
begin
  -- 1. L'atelier Smart Gain IA (en ligne, gratuit) : le même que la page de l'atelier. Si sa lecture échoue, on continue.
  if atelier then
    begin
      w := public.gn_public(null);
      debut := nullif(w ->> 'debut', '')::timestamptz;
      jours := greatest(coalesce(nullif(regexp_replace(coalesce(w -> 'textes' ->> 'jours', ''), '\D', '', 'g'), '')::integer, 1), 1);
      if w is not null and debut is not null and debut + make_interval(days => jours - 1, hours => 3) > now() then
        res := res || jsonb_build_array(jsonb_build_object(
          'genre', 'atelier',
          'titre', coalesce(nullif(w ->> 'nom', ''), 'Atelier Smart Gain IA'),
          'nomCourt', 'Atelier Smart Gain IA',
          'debut', debut,
          'jours', jours,
          'gratuit', true,
          'lieu', 'En ligne, en direct, depuis votre téléphone',
          'url', 'https://www.smartgainia.tech/atelier',
          'image', 'https://www.smartgainia.tech/atelier/opengraph-image'
        ));
      end if;
    exception when others then
      null;
    end;
  end if;

  -- 2. Les formations en présentiel de Frank (Smart Book), à venir seulement.
  if presentiel = '' or upper(coalesce(p_pays, '')) = any (string_to_array(upper(replace(presentiel, ' ', '')), ',')) then
    begin
      res := res || coalesce((
        select jsonb_agg(jsonb_build_object(
          'genre', 'presentiel',
          'titre', f.nom,
          'nomCourt', coalesce(nullif(f.nom_court, ''), f.nom),
          'debut', f.debut,
          'duree', coalesce(f.duree, ''),
          'prixFcfa', f.prix_fcfa,
          'places', f.places,
          'gratuit', coalesce(f.prix_fcfa, 0) = 0,
          'lieu', btrim(split_part(coalesce(f.lieu, ''), ' : ', 1)),
          'url', 'https://www.smartbookcm.com/formation/' || f.slug,
          'image', case when f.image_url ~ '^https://' then f.image_url
                        when f.image_url ~ '^/' then 'https://www.smartbookcm.com' || f.image_url end
        ) order by f.debut nulls last)
        from public.fo_formations f
        where f.actif and f.slug ~ '^[a-z0-9-]+$' and (f.debut is null or f.debut > now())
      ), '[]'::jsonb);
    exception when others then
      null;
    end;
  end if;

  -- 3. Ce que l'admin a ajouté comme « nos formations ».
  res := res || coalesce((
    select jsonb_agg(jsonb_build_object(
      'genre', 'autre', 'id', o.id, 'type', o.type, 'titre', o.titre, 'nomCourt', o.titre, 'texte', o.texte, 'organisme', o.organisme,
      'gratuit', o.gratuit, 'lieu', o.lieu, 'periode', o.periode, 'dateLimite', o.date_limite, 'url', o.url
    ) order by o.ordre, o.titre)
    from public.tv_opportunites o
    where o.nous and o.publie and (o.date_limite is null or o.date_limite >= current_date)
      and (o.pays = 'AF' and (cardinality(o.pays_concernes) = 0 or upper(coalesce(p_pays, '')) = any (o.pays_concernes)) or o.pays = upper(coalesce(p_pays, '')))
  ), '[]'::jsonb);
  return res;
end;
$$;
revoke all on function public.tv_opportunites_nous(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- La personne connectée
create or replace function public.tv_opportunites_pour_moi()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_pays text;
  v_ville text;
begin
  if uid is null then
    raise exception 'Connectez-vous pour voir les opportunités de votre pays.' using errcode = '42501';
  end if;
  select pr.pays_depart, pr.ville_depart into v_pays, v_ville from public.tv_profils pr where pr.user_id = uid;
  if v_pays is null then
    return jsonb_build_object('profil', false, 'pays', null, 'ville', null, 'nous', public.tv_opportunites_nous(null), 'opportunites', '[]'::jsonb, 'verifieLe', null);
  end if;
  return jsonb_build_object(
    'profil', true,
    'pays', v_pays,
    'ville', v_ville,
    'nous', public.tv_opportunites_nous(v_pays),
    'opportunites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'local', o.pays = v_pays, 'type', o.type, 'titre', o.titre, 'organisme', o.organisme, 'texte', o.texte,
        'public', o.public, 'gratuit', o.gratuit, 'lieu', o.lieu, 'etat', o.etat, 'periode', o.periode,
        'dateLimite', o.date_limite, 'url', o.url, 'source', o.source, 'verifieLe', o.verifie_le
      ) order by array_position(array['ouvert', 'permanent', 'recurrent'], o.etat), (o.pays = v_pays) desc, o.ordre, o.date_limite nulls last, o.titre)
      from public.tv_opportunites o
      where not o.nous and o.publie and (o.date_limite is null or o.date_limite >= current_date)
        and (o.pays = v_pays or (o.pays = 'AF' and (cardinality(o.pays_concernes) = 0 or v_pays = any (o.pays_concernes))))
    ), '[]'::jsonb),
    'verifieLe', (select max(o.verifie_le) from public.tv_opportunites o where o.publie and (o.pays = v_pays or o.pays = 'AF'))
  );
end;
$$;
revoke all on function public.tv_opportunites_pour_moi() from public, anon;
grant execute on function public.tv_opportunites_pour_moi() to authenticated;

-- ---------------------------------------------------------------- Versement des fiches de recherche
-- p = { "opportunites": [ { cle, pays, pays_concernes, type, titre, organisme, texte, public, gratuit, lieu, etat, periode,
--        date_limite, url, source, preuve, ordre, verifie_le } ], "pays_remplaces": ["CM", ...] }
-- Une ligne retouchée dans /admin n'est pas touchée. Pour chaque pays de « pays_remplaces », une ligne importée
-- qui n'est plus dans les fiches est dépubliée (jamais effacée).
create or replace function public.tv_opportunites_importer(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  x jsonb;
  n integer := 0;
  gardees integer := 0;
  retirees integer := 0;
  cles text[] := '{}';
  remplaces text[] := coalesce((select array_agg(upper(v)) from jsonb_array_elements_text(coalesce(p -> 'pays_remplaces', '[]'::jsonb)) v), '{}');
begin
  if not (
    coalesce((select auth.role()), '') = 'service_role'
    or public.tv_est_admin()
    or session_user in ('postgres', 'supabase_admin')
  ) then
    raise exception 'Import interdit.' using errcode = '42501';
  end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'opportunites', '[]'::jsonb)) loop
    cles := cles || (x ->> 'cle');
    if exists (select 1 from public.tv_opportunites o where o.cle = x ->> 'cle' and o.retouche) then
      gardees := gardees + 1;
      continue;
    end if;
    insert into public.tv_opportunites as o (cle, pays, pays_concernes, type, titre, organisme, texte, public, gratuit, lieu, etat, periode,
                                             date_limite, url, source, preuve, ordre, publie, origine, verifie_le, maj_le)
    values (
      x ->> 'cle', upper(x ->> 'pays'),
      coalesce((select array_agg(upper(v)) from jsonb_array_elements_text(coalesce(x -> 'pays_concernes', '[]'::jsonb)) v), '{}'),
      x ->> 'type', x ->> 'titre', coalesce(x ->> 'organisme', ''), coalesce(x ->> 'texte', ''), coalesce(x ->> 'public', ''),
      case when jsonb_typeof(x -> 'gratuit') = 'boolean' then (x ->> 'gratuit')::boolean end,
      coalesce(x ->> 'lieu', ''), coalesce(nullif(x ->> 'etat', ''), 'recurrent'), coalesce(x ->> 'periode', ''),
      nullif(x ->> 'date_limite', '')::date, x ->> 'url', coalesce(x ->> 'source', ''), coalesce(x ->> 'preuve', ''),
      coalesce((x ->> 'ordre')::integer, 100), true, 'import', nullif(x ->> 'verifie_le', '')::date, now()
    )
    on conflict (cle) do update set
      pays = excluded.pays, pays_concernes = excluded.pays_concernes, type = excluded.type, titre = excluded.titre,
      organisme = excluded.organisme, texte = excluded.texte, public = excluded.public, gratuit = excluded.gratuit,
      lieu = excluded.lieu, etat = excluded.etat, periode = excluded.periode, date_limite = excluded.date_limite,
      url = excluded.url, source = excluded.source, preuve = excluded.preuve, ordre = excluded.ordre, publie = true,
      verifie_le = excluded.verifie_le, maj_le = now()
    where not o.retouche;
    n := n + 1;
  end loop;
  if cardinality(remplaces) > 0 then
    update public.tv_opportunites o set publie = false, maj_le = now()
     where o.origine = 'import' and not o.retouche and o.publie and o.pays = any (remplaces) and not (o.cle = any (cles));
    get diagnostics retirees = row_count;
  end if;
  return jsonb_build_object('versees', n, 'retouchees_gardees', gardees, 'depubliees', retirees);
end;
$$;
revoke all on function public.tv_opportunites_importer(jsonb) from public, anon;
grant execute on function public.tv_opportunites_importer(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------- Administration
create or replace function public.tv_admin_opportunites(
  p_recherche text default '',
  p_pays text default '',
  p_type text default '',
  p_etat text default '',
  p_limite integer default 50,
  p_decalage integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := lower(btrim(coalesce(p_recherche, '')));
  lim integer := least(greatest(coalesce(p_limite, 50), 1), 200);
  dec integer := greatest(coalesce(p_decalage, 0), 0);
  res jsonb;
begin
  perform public.tv_admin_exiger();
  with base as (
    select o.*,
           (o.date_limite is not null and o.date_limite < current_date) as passee,
           lower(o.titre || ' ' || o.organisme || ' ' || o.texte || ' ' || o.lieu) as cherche
      from public.tv_opportunites o
  ), filtre as (
    select b.* from base b
     where (coalesce(p_pays, '') = '' or b.pays = upper(p_pays))
       and (coalesce(p_type, '') = '' or b.type = p_type)
       and (q = '' or position(q in b.cherche) > 0)
       and (case coalesce(p_etat, '')
              when 'en_ligne' then b.publie and not b.passee
              when 'retiree' then not b.publie
              when 'passee' then b.passee
              when 'nous' then b.nous
              when 'retouchee' then b.retouche
              else true end)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtre),
    'compte', (select jsonb_build_object(
                 'total', count(*),
                 'enLigne', count(*) filter (where b.publie and not b.passee),
                 'retirees', count(*) filter (where not b.publie),
                 'passees', count(*) filter (where b.passee),
                 'nous', count(*) filter (where b.nous),
                 'pays', coalesce((select jsonb_object_agg(x.pays, x.n) from (select c.pays, count(*) as n from base c where c.publie group by c.pays) x), '{}'::jsonb),
                 'verifieLe', max(b.verifie_le))
               from base b),
    'lignes', coalesce((
      select jsonb_agg(to_jsonb(f) - 'cherche' order by f.nous desc, f.pays, array_position(array['ouvert', 'permanent', 'recurrent'], f.etat), f.ordre, f.titre)
      from (select * from filtre order by nous desc, pays, array_position(array['ouvert', 'permanent', 'recurrent'], etat), ordre, titre limit lim offset dec) f
    ), '[]'::jsonb)
  ) into res;
  return res;
end;
$$;
revoke all on function public.tv_admin_opportunites(text, text, text, text, integer, integer) from public, anon;
grant execute on function public.tv_admin_opportunites(text, text, text, text, integer, integer) to authenticated;

-- Ce que voit une personne de tel pays dans « Nos formations » (aperçu de l'admin).
create or replace function public.tv_admin_opportunites_nous(p_pays text default 'CM')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tv_admin_exiger();
  return public.tv_opportunites_nous(upper(coalesce(nullif(p_pays, ''), 'CM')));
end;
$$;
revoke all on function public.tv_admin_opportunites_nous(text) from public, anon;
grant execute on function public.tv_admin_opportunites_nous(text) to authenticated;

-- Ajouter (p.id absent) ou modifier une opportunité. Toute modification la marque « retouchée ».
create or replace function public.tv_admin_opportunite_enregistrer(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_pays text := upper(btrim(coalesce(p ->> 'pays', '')));
  v_type text := coalesce(p ->> 'type', '');
  v_titre text := btrim(coalesce(p ->> 'titre', ''));
  v_url text := btrim(coalesce(p ->> 'url', ''));
  v_etat text := coalesce(nullif(p ->> 'etat', ''), 'recurrent');
  v_limite date;
  ligne public.tv_opportunites;
begin
  perform public.tv_admin_exiger();
  if v_pays !~ '^[A-Z]{2}$' then raise exception 'Choisissez le pays (ou « Toute l''Afrique »).' using errcode = '22023'; end if;
  if v_type not in ('formation', 'bourse', 'emploi', 'stage', 'concours', 'entrepreneuriat') then raise exception 'Choisissez le type d''opportunité.' using errcode = '22023'; end if;
  if char_length(v_titre) < 3 or char_length(v_titre) > 120 then raise exception 'Le titre doit faire de 3 à 120 caractères.' using errcode = '22023'; end if;
  if v_url !~ '^https://[^\s<>"'']+$' then raise exception 'Le lien doit commencer par https:// (page officielle du programme).' using errcode = '22023'; end if;
  if v_etat not in ('ouvert', 'permanent', 'recurrent') then raise exception 'État inconnu.' using errcode = '22023'; end if;
  begin
    v_limite := nullif(p ->> 'date_limite', '')::date;
  exception when others then
    raise exception 'Date limite illisible (format attendu : AAAA-MM-JJ).' using errcode = '22023';
  end;
  if v_id is null then
    insert into public.tv_opportunites (cle, pays, type, titre, organisme, texte, public, gratuit, lieu, etat, periode, date_limite, url, source,
                                        nous, ordre, publie, origine, retouche, verifie_le)
    values ('admin:' || gen_random_uuid(), v_pays, v_type, v_titre, left(coalesce(p ->> 'organisme', ''), 160), left(coalesce(p ->> 'texte', ''), 700),
            left(coalesce(p ->> 'public', ''), 300), case when jsonb_typeof(p -> 'gratuit') = 'boolean' then (p ->> 'gratuit')::boolean end,
            left(coalesce(p ->> 'lieu', ''), 160), v_etat, left(coalesce(p ->> 'periode', ''), 200), v_limite, v_url,
            case when coalesce(p ->> 'source', '') ~ '^https://[^\s<>"'']+$' then p ->> 'source' else '' end,
            coalesce((p ->> 'nous')::boolean, false), coalesce((p ->> 'ordre')::integer, 100), true, 'admin', true, current_date)
    returning * into ligne;
  else
    update public.tv_opportunites o set
      pays = v_pays, type = v_type, titre = v_titre, organisme = left(coalesce(p ->> 'organisme', ''), 160), texte = left(coalesce(p ->> 'texte', ''), 700),
      public = left(coalesce(p ->> 'public', ''), 300), gratuit = case when jsonb_typeof(p -> 'gratuit') = 'boolean' then (p ->> 'gratuit')::boolean end,
      lieu = left(coalesce(p ->> 'lieu', ''), 160), etat = v_etat, periode = left(coalesce(p ->> 'periode', ''), 200), date_limite = v_limite, url = v_url,
      source = case when coalesce(p ->> 'source', '') ~ '^https://[^\s<>"'']+$' then p ->> 'source' else o.source end,
      nous = coalesce((p ->> 'nous')::boolean, o.nous), ordre = coalesce((p ->> 'ordre')::integer, o.ordre),
      retouche = true, verifie_le = current_date, maj_le = now()
     where o.id = v_id
    returning * into ligne;
    if ligne.id is null then raise exception 'Cette opportunité n''existe plus.' using errcode = '22023'; end if;
  end if;
  return to_jsonb(ligne);
end;
$$;
revoke all on function public.tv_admin_opportunite_enregistrer(jsonb) from public, anon;
grant execute on function public.tv_admin_opportunite_enregistrer(jsonb) to authenticated;

create or replace function public.tv_admin_opportunite_retirer(p_id uuid, p_retirer boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ligne public.tv_opportunites;
begin
  perform public.tv_admin_exiger();
  update public.tv_opportunites o set publie = not coalesce(p_retirer, true), retouche = true, maj_le = now()
   where o.id = p_id returning * into ligne;
  if ligne.id is null then raise exception 'Cette opportunité n''existe plus.' using errcode = '22023'; end if;
  return jsonb_build_object('id', ligne.id, 'publie', ligne.publie);
end;
$$;
revoke all on function public.tv_admin_opportunite_retirer(uuid, boolean) from public, anon;
grant execute on function public.tv_admin_opportunite_retirer(uuid, boolean) to authenticated;
