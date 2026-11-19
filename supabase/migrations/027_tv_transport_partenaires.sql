-- 027 — Compagnies de transport partenaires (demande de Frank, 19/11/2026) :
-- « une liste de prospection des compagnies dont le tarif n'est pas affiché ; on leur donne accès à la plateforme pour
--   qu'elles mettent leurs tarifs à jour ; les voyageurs les appellent et réservent par nous ; nous avons une commission,
--   même 500 F, et elles font une réduction aux voyageurs, même 500 F ».
--   * tv_transport_prospection : suivi de la prospection de chaque compagnie (à contacter → contactée → intéressée → partenaire / refus).
--   * tv_transport_acces : le lien secret de chaque compagnie (jamais lisible par le public) pour son espace.
--   * Partenaire : réduction offerte aux voyageurs (en F CFA, au moins le minimum réglé), commission par passager.
--   * tv_transport_reservations : chaque réservation faite par Smart TRAVEL, avec sa référence (TR-XXXXXX), la réduction
--     et la commission figées au moment de la réservation. La compagnie marque « voyage fait » ; l'admin note « commission réglée ».

insert into public.tv_reglages (cle, valeur, note) values
  ('transport_commission_fcfa', '500'::jsonb, 'Commission de Smart TRAVEL par passager réservé chez une compagnie de transport partenaire (car, train, bateau), en FCFA.'),
  ('transport_reduction_minimum_fcfa', '0'::jsonb, 'Réduction minimale (en FCFA par passager) qu''une compagnie partenaire doit offrir aux voyageurs Smart TRAVEL. 0 = elle choisit librement.'),
  ('transport_versement', to_jsonb('La commission se règle chaque semaine par Mobile Money à Smart TRAVEL (Frank Simo). Le numéro de versement vous est donné sur WhatsApp quand votre compagnie devient partenaire.'::text),
   'Ce que lit la compagnie partenaire dans son espace pour verser la commission.')
on conflict (cle) do nothing;

alter table public.tv_transport_operateurs
  add column if not exists partenaire boolean not null default false,
  add column if not exists reduction_fcfa integer not null default 0 check (reduction_fcfa between 0 and 100000),
  add column if not exists commission_fcfa integer check (commission_fcfa is null or commission_fcfa between 0 and 100000),
  add column if not exists partenaire_le timestamptz;

alter table public.tv_transport_lignes
  add column if not exists maj_par_compagnie timestamptz;

create table if not exists public.tv_transport_acces (
  operateur_id uuid primary key references public.tv_transport_operateurs (id) on delete cascade,
  jeton text not null unique check (length(jeton) >= 24),
  cree_le timestamptz not null default now()
);
alter table public.tv_transport_acces enable row level security; -- aucune politique : seules les fonctions ci-dessous le lisent

create table if not exists public.tv_transport_prospection (
  operateur_id uuid primary key references public.tv_transport_operateurs (id) on delete cascade,
  statut text not null default 'a_contacter' check (statut in ('a_contacter', 'contacte', 'interesse', 'partenaire', 'refus')),
  note text,
  contact_nom text,
  contact_telephone text,
  contacte_le timestamptz,
  maj_le timestamptz not null default now()
);
alter table public.tv_transport_prospection enable row level security;
drop policy if exists tv_transport_prospection_admin on public.tv_transport_prospection;
create policy tv_transport_prospection_admin on public.tv_transport_prospection for all to authenticated using (public.tv_est_admin()) with check (public.tv_est_admin());
grant select, insert, update, delete on public.tv_transport_prospection to authenticated;

create table if not exists public.tv_transport_reservations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  operateur_id uuid not null references public.tv_transport_operateurs (id) on delete cascade,
  ligne_id uuid references public.tv_transport_lignes (id) on delete set null,
  nom text not null,
  telephone text not null,
  de text not null,
  vers text not null,
  date_voyage date,
  passagers integer not null default 1 check (passagers between 1 and 20),
  reduction_fcfa integer not null default 0,
  commission_fcfa integer not null default 0,
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'confirmee', 'voyage_fait', 'annulee')),
  commission_payee_le timestamptz,
  cree_le timestamptz not null default now()
);
create index if not exists tv_transport_reservations_op on public.tv_transport_reservations (operateur_id, cree_le desc);
alter table public.tv_transport_reservations enable row level security;
drop policy if exists tv_transport_reservations_admin on public.tv_transport_reservations;
create policy tv_transport_reservations_admin on public.tv_transport_reservations for all to authenticated using (public.tv_est_admin()) with check (public.tv_est_admin());
grant select, update on public.tv_transport_reservations to authenticated;

-- ------------------------------------------------------------------ Outils
create or replace function public.tv_transport_reglage(p_cle text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select (g.valeur #>> '{}')::integer from public.tv_reglages g where g.cle = p_cle), 0);
$$;

create or replace function public.tv_transport_op_du_jeton(p_jeton text)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.operateur_id from public.tv_transport_acces a where a.jeton = p_jeton and length(coalesce(p_jeton, '')) >= 24;
$$;
revoke all on function public.tv_transport_op_du_jeton(text) from public;

create or replace function public.tv_transport_conditions()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'commission_fcfa', public.tv_transport_reglage('transport_commission_fcfa'),
    'reduction_minimum_fcfa', public.tv_transport_reglage('transport_reduction_minimum_fcfa'),
    'versement', (select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'transport_versement'),
    'partenaires', (select count(*) from public.tv_transport_operateurs o where o.partenaire)
  );
$$;
grant execute on function public.tv_transport_conditions() to anon, authenticated;

-- ------------------------------------------------------------------ Public : réserver chez une compagnie partenaire
create or replace function public.tv_transport_reserver(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op public.tv_transport_operateurs;
  v_ref text;
  v_pass integer := least(greatest(coalesce((p->>'passagers')::integer, 1), 1), 20);
  v_nom text := left(btrim(coalesce(p->>'nom', '')), 120);
  v_tel text := left(regexp_replace(coalesce(p->>'telephone', ''), '[^0-9+ ]', '', 'g'), 30);
  v_date date;
begin
  select * into v_op from public.tv_transport_operateurs where id = (p->>'operateur_id')::uuid;
  if v_op.id is null or not v_op.partenaire then raise exception 'Cette compagnie ne prend pas encore les réservations Smart TRAVEL'; end if;
  if length(v_nom) < 2 then raise exception 'Écrivez votre nom'; end if;
  if length(regexp_replace(v_tel, '\D', '', 'g')) < 8 then raise exception 'Écrivez un numéro de téléphone valable'; end if;
  begin v_date := nullif(p->>'date_voyage', '')::date; exception when others then v_date := null; end;
  if v_date is not null and (v_date < current_date or v_date > current_date + 365) then raise exception 'Choisissez une date de voyage valable'; end if;
  -- Pas plus de 5 réservations par numéro et par jour (protection contre les abus).
  if (select count(*) from public.tv_transport_reservations r where r.telephone = v_tel and r.cree_le > now() - interval '1 day') >= 5 then
    raise exception 'Trop de réservations avec ce numéro aujourd''hui';
  end if;
  loop
    v_ref := 'TR-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from public.tv_transport_reservations r where r.reference = v_ref);
  end loop;
  insert into public.tv_transport_reservations (reference, operateur_id, ligne_id, nom, telephone, de, vers, date_voyage, passagers, reduction_fcfa, commission_fcfa)
  values (v_ref, v_op.id, nullif(p->>'ligne_id', '')::uuid, v_nom, v_tel, left(coalesce(p->>'de', ''), 80), left(coalesce(p->>'vers', ''), 80), v_date, v_pass,
          v_op.reduction_fcfa * v_pass, coalesce(v_op.commission_fcfa, public.tv_transport_reglage('transport_commission_fcfa')) * v_pass);
  return jsonb_build_object('reference', v_ref, 'reduction_fcfa', v_op.reduction_fcfa * v_pass, 'telephone', v_op.telephone, 'whatsapp', v_op.whatsapp, 'nom', v_op.nom);
end;
$$;
grant execute on function public.tv_transport_reserver(jsonb) to anon, authenticated;

-- Une compagnie qui n'est pas encore dans la liste (ou qui l'est) se signale depuis la page /transporteurs.
create or replace function public.tv_transporteur_candidater(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_nom text := left(btrim(coalesce(p->>'nom', '')), 120);
  v_pays text := upper(left(coalesce(p->>'pays', ''), 2));
  v_tel text := left(regexp_replace(coalesce(p->>'telephone', ''), '[^0-9+ ]', '', 'g'), 30);
begin
  if length(v_nom) < 2 or v_pays !~ '^[A-Z]{2}$' or length(regexp_replace(v_tel, '\D', '', 'g')) < 8 then
    raise exception 'Écrivez le nom de la compagnie, le pays et un numéro valable';
  end if;
  select id into v_id from public.tv_transport_operateurs where pays = v_pays and lower(nom) = lower(v_nom);
  if v_id is null then
    insert into public.tv_transport_operateurs (pays, nom, mode, telephone, whatsapp, note, source_url)
    values (v_pays, v_nom, coalesce(nullif(p->>'mode', ''), 'bus'), v_tel, nullif(left(p->>'whatsapp', 30), ''), 'Inscrite par la compagnie elle-même (à vérifier).', 'https://travel.smartbookcm.com/transporteurs')
    returning id into v_id;
  end if;
  insert into public.tv_transport_prospection (operateur_id, statut, contact_nom, contact_telephone, note, maj_le)
  values (v_id, 'interesse', left(p->>'contact', 120), v_tel, left(p->>'message', 1000), now())
  on conflict (operateur_id) do update set statut = case when public.tv_transport_prospection.statut = 'partenaire' then 'partenaire' else 'interesse' end,
    contact_nom = excluded.contact_nom, contact_telephone = excluded.contact_telephone, note = concat_ws(' / ', public.tv_transport_prospection.note, excluded.note), maj_le = now();
  return jsonb_build_object('ok', true);
end;
$$;
grant execute on function public.tv_transporteur_candidater(jsonb) to anon, authenticated;

-- ------------------------------------------------------------------ Espace de la compagnie (lien secret)
create or replace function public.tv_transporteur_espace(p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid := public.tv_transport_op_du_jeton(p_jeton);
begin
  if v_id is null then raise exception 'Lien non valable. Demandez un nouveau lien à Smart TRAVEL.'; end if;
  return jsonb_build_object(
    'operateur', (select to_jsonb(o) from public.tv_transport_operateurs o where o.id = v_id),
    'conditions', public.tv_transport_conditions(),
    'lignes', coalesce((select jsonb_agg(to_jsonb(l) order by l.de, l.vers) from public.tv_transport_lignes l where l.operateur_id = v_id), '[]'::jsonb),
    'reservations', coalesce((select jsonb_agg(to_jsonb(r) - 'operateur_id' order by r.cree_le desc) from (select * from public.tv_transport_reservations where operateur_id = v_id order by cree_le desc limit 200) r), '[]'::jsonb),
    'totaux', (select jsonb_build_object(
        'reservations', count(*),
        'voyages_faits', count(*) filter (where statut = 'voyage_fait'),
        'commission_due', coalesce(sum(commission_fcfa) filter (where statut = 'voyage_fait' and commission_payee_le is null), 0),
        'commission_payee', coalesce(sum(commission_fcfa) filter (where commission_payee_le is not null), 0))
      from public.tv_transport_reservations where operateur_id = v_id)
  );
end;
$$;
grant execute on function public.tv_transporteur_espace(text) to anon, authenticated;

-- La compagnie accepte les conditions, règle ses numéros et sa réduction : elle devient partenaire.
create or replace function public.tv_transporteur_infos(p_jeton text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := public.tv_transport_op_du_jeton(p_jeton);
  v_red integer := greatest(coalesce((p->>'reduction_fcfa')::integer, 0), 0);
begin
  if v_id is null then raise exception 'Lien non valable'; end if;
  if (p->>'accepte')::boolean is not true then raise exception 'Acceptez les conditions pour devenir partenaire'; end if;
  if v_red < public.tv_transport_reglage('transport_reduction_minimum_fcfa') then raise exception 'La réduction est plus petite que le minimum demandé'; end if;
  update public.tv_transport_operateurs set
    telephone = coalesce(nullif(left(regexp_replace(coalesce(p->>'telephone', ''), '[^0-9+ /]', '', 'g'), 60), ''), telephone),
    whatsapp = coalesce(nullif(left(regexp_replace(coalesce(p->>'whatsapp', ''), '[^0-9+ ]', '', 'g'), 30), ''), whatsapp),
    site = coalesce(nullif(case when (p->>'site') ~ '^https?://' then left(p->>'site', 300) end, ''), site),
    reduction_fcfa = least(v_red, 100000),
    partenaire = true,
    partenaire_le = coalesce(partenaire_le, now()),
    verifie_le = current_date
  where id = v_id;
  insert into public.tv_transport_prospection (operateur_id, statut, maj_le) values (v_id, 'partenaire', now())
  on conflict (operateur_id) do update set statut = 'partenaire', maj_le = now();
end;
$$;
grant execute on function public.tv_transporteur_infos(text, jsonb) to anon, authenticated;

-- Mettre à jour (ou ajouter, sans p_ligne) un trajet : tarifs, horaires, durée. La source devient la compagnie elle-même.
create or replace function public.tv_transporteur_ligne(p_jeton text, p_ligne uuid, p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := public.tv_transport_op_du_jeton(p_jeton);
  v_op public.tv_transport_operateurs;
  v_ligne uuid;
  v_min numeric := nullif(p->>'tarif_min', '')::numeric;
  v_max numeric := nullif(p->>'tarif_max', '')::numeric;
begin
  if v_id is null then raise exception 'Lien non valable'; end if;
  select * into v_op from public.tv_transport_operateurs where id = v_id;
  if v_min is not null and (v_min < 0 or v_min > 10000000) or v_max is not null and (v_max < 0 or v_max > 10000000) then raise exception 'Tarif non valable'; end if;
  if p_ligne is null then
    if length(btrim(coalesce(p->>'de', ''))) < 2 or length(btrim(coalesce(p->>'vers', ''))) < 2 then raise exception 'Écrivez la ville de départ et la ville d''arrivée'; end if;
    insert into public.tv_transport_lignes (pays, operateur_id, mode, de, vers, duree, horaires, tarif_min, tarif_max, devise, tarif_texte, tarif_date, source_url, verifie_le, maj_par_compagnie)
    values (v_op.pays, v_id, v_op.mode, left(btrim(p->>'de'), 80), left(btrim(p->>'vers'), 80), left(p->>'duree', 60), left(p->>'horaires', 300), v_min, coalesce(v_max, v_min),
            coalesce(nullif(p->>'devise', ''), 'XAF'), left(p->>'tarif_texte', 300), to_char(current_date, 'YYYY-MM'), 'https://travel.smartbookcm.com/transports/' || lower(v_op.pays), current_date, now())
    returning id into v_ligne;
  else
    update public.tv_transport_lignes set
      duree = left(p->>'duree', 60), horaires = left(p->>'horaires', 300), tarif_min = v_min, tarif_max = coalesce(v_max, v_min),
      tarif_texte = left(p->>'tarif_texte', 300), tarif_date = to_char(current_date, 'YYYY-MM'), verifie_le = current_date, maj_par_compagnie = now(),
      source_url = 'https://travel.smartbookcm.com/transports/' || lower(v_op.pays)
    where id = p_ligne and operateur_id = v_id
    returning id into v_ligne;
    if v_ligne is null then raise exception 'Trajet introuvable'; end if;
  end if;
  return v_ligne;
end;
$$;
grant execute on function public.tv_transporteur_ligne(text, uuid, jsonb) to anon, authenticated;

create or replace function public.tv_transporteur_reservation(p_jeton text, p_id uuid, p_statut text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid := public.tv_transport_op_du_jeton(p_jeton);
begin
  if v_id is null then raise exception 'Lien non valable'; end if;
  if p_statut not in ('confirmee', 'voyage_fait', 'annulee') then raise exception 'Statut non valable'; end if;
  update public.tv_transport_reservations set statut = p_statut where id = p_id and operateur_id = v_id and commission_payee_le is null;
end;
$$;
grant execute on function public.tv_transporteur_reservation(text, uuid, text) to anon, authenticated;

-- ------------------------------------------------------------------ Admin
create or replace function public.tv_admin_transport_prospection()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tv_est_admin() then raise exception 'Réservé aux administrateurs'; end if;
  return coalesce((select jsonb_agg(x order by x->>'priorite' desc, x->>'pays', x->>'nom') from (
    select jsonb_build_object(
      'id', o.id, 'pays', o.pays, 'nom', o.nom, 'mode', o.mode, 'telephone', o.telephone, 'whatsapp', o.whatsapp, 'site', o.site,
      'partenaire', o.partenaire, 'reduction_fcfa', o.reduction_fcfa,
      'lignes', (select count(*) from public.tv_transport_lignes l where l.operateur_id = o.id),
      'sans_tarif', (select count(*) from public.tv_transport_lignes l where l.operateur_id = o.id and l.tarif_min is null),
      'statut', coalesce(p.statut, 'a_contacter'), 'note', p.note, 'contact_nom', p.contact_nom, 'contact_telephone', p.contact_telephone,
      'contacte_le', p.contacte_le, 'a_un_lien', exists (select 1 from public.tv_transport_acces a where a.operateur_id = o.id),
      'reservations', (select count(*) from public.tv_transport_reservations r where r.operateur_id = o.id),
      'commission_due', (select coalesce(sum(r.commission_fcfa), 0) from public.tv_transport_reservations r where r.operateur_id = o.id and r.statut = 'voyage_fait' and r.commission_payee_le is null),
      'priorite', (case when o.telephone is not null or o.whatsapp is not null then 1 else 0 end)
        + (select count(*) from public.tv_transport_lignes l where l.operateur_id = o.id and l.tarif_min is null)
    ) x
    from public.tv_transport_operateurs o left join public.tv_transport_prospection p on p.operateur_id = o.id
  ) t), '[]'::jsonb);
end;
$$;
grant execute on function public.tv_admin_transport_prospection() to authenticated;

create or replace function public.tv_admin_transport_statut(p_op uuid, p_statut text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.tv_est_admin() then raise exception 'Réservé aux administrateurs'; end if;
  insert into public.tv_transport_prospection (operateur_id, statut, note, contacte_le, maj_le)
  values (p_op, p_statut, p_note, case when p_statut = 'contacte' then now() end, now())
  on conflict (operateur_id) do update set statut = excluded.statut, note = coalesce(excluded.note, public.tv_transport_prospection.note),
    contacte_le = coalesce(excluded.contacte_le, public.tv_transport_prospection.contacte_le), maj_le = now();
end;
$$;
grant execute on function public.tv_admin_transport_statut(uuid, text, text) to authenticated;

-- Crée (ou redonne) le lien secret d'une compagnie.
create or replace function public.tv_admin_transport_lien(p_op uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_j text;
begin
  if not public.tv_est_admin() then raise exception 'Réservé aux administrateurs'; end if;
  select jeton into v_j from public.tv_transport_acces where operateur_id = p_op;
  if v_j is null then
    v_j := md5(gen_random_uuid()::text || clock_timestamp()::text) || substr(md5(gen_random_uuid()::text), 1, 8);
    insert into public.tv_transport_acces (operateur_id, jeton) values (p_op, v_j);
  end if;
  return v_j;
end;
$$;
grant execute on function public.tv_admin_transport_lien(uuid) to authenticated;

create or replace function public.tv_admin_transport_commission_payee(p_op uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.tv_est_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.tv_transport_reservations set commission_payee_le = now()
   where operateur_id = p_op and statut = 'voyage_fait' and commission_payee_le is null;
  get diagnostics n = row_count;
  return n;
end;
$$;
grant execute on function public.tv_admin_transport_commission_payee(uuid) to authenticated;
