-- 019 — Annuaire des agences et réduction Smart TRAVEL (demande de Frank, 16/11/2026, 18 h 30) :
-- « trouve déjà les agences et ajoute leurs adresses dans la plateforme ; dans la politique, dire aux agences que
--   nous vendons leurs billets avec réduction et que nous avons la commission ».
--   * Annuaire : agences trouvées sur des pages publiques (annuaires, sites des agences), statut « repertoriee »,
--     avec la page source et la date de vérification. Elles sont montrées aux voyageurs (nom, adresse, ville),
--     jamais comme partenaires, sans numéro (le numéro reste l'avantage des partenaires), et servent à l'admin
--     pour inviter chaque agence à devenir partenaire.
--   * Réduction : chaque agence partenaire accorde aux voyageurs Smart TRAVEL une réduction sur son prix habituel
--     (en % ; elle la choisit à l'inscription, au moins le minimum réglé dans l'admin, et plus de 0). Elle est
--     affichée aux voyageurs. La commission de Smart TRAVEL reste calculée sur le prix payé par le voyageur.
--   * Une agence ne devient partenaire qu'après s'être inscrite elle-même (compte + conditions acceptées).

alter table public.tv_agences
  add column if not exists reduction_pourcent numeric(5, 2) not null default 0 check (reduction_pourcent between 0 and 50),
  add column if not exists source text,
  add column if not exists verifie_le date;
alter table public.tv_agences alter column email drop not null;
alter table public.tv_agences alter column responsable drop not null;
alter table public.tv_agences alter column telephone drop not null;
alter table public.tv_agences drop constraint if exists tv_agences_statut_check;
alter table public.tv_agences add constraint tv_agences_statut_check check (statut in ('en_attente', 'validee', 'refusee', 'suspendue', 'repertoriee'));
create unique index if not exists tv_agences_annuaire_unique on public.tv_agences (lower(nom), lower(ville)) where statut = 'repertoriee';

insert into public.tv_reglages (cle, valeur, note) values
  ('agences_reduction_minimum_pourcent', '0'::jsonb,
   'Réduction minimale (en % du prix du billet) qu''une agence doit accorder aux voyageurs Smart TRAVEL pour s''inscrire. 0 = l''agence choisit librement (mais elle doit en accorder une).')
on conflict (cle) do nothing;

-- ------------------------------------------------------------------ Public
create or replace function public.tv_agences_conditions()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'commission_pourcent', public.tv_agences_reglage_nombre('agences_commission_pourcent'),
    'commission_fixe_fcfa', public.tv_agences_reglage_nombre('agences_commission_fixe_fcfa'),
    'reduction_minimum', public.tv_agences_reglage_nombre('agences_reduction_minimum_pourcent'),
    'versement', (select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'agences_versement'),
    'agences', (select count(*) from public.tv_agences a where a.statut = 'validee')
  );
$$;
revoke all on function public.tv_agences_conditions() from public;
grant execute on function public.tv_agences_conditions() to anon, authenticated;

create or replace function public.tv_agences_publiques()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'nom', a.nom, 'pays', a.pays, 'ville', a.ville, 'quartier', a.quartier,
    'iata', a.iata, 'compagnies', a.compagnies, 'destinations', to_jsonb(a.destinations),
    'reduction_pourcent', a.reduction_pourcent
  ) order by a.pays, a.ville, a.nom), '[]'::jsonb)
  from public.tv_agences a
  where a.statut = 'validee';
$$;
revoke all on function public.tv_agences_publiques() from public;
grant execute on function public.tv_agences_publiques() to anon, authenticated;

-- L'annuaire : agences trouvées sur des pages publiques, pas (encore) partenaires. Sans numéro.
create or replace function public.tv_agences_annuaire()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'nom', a.nom, 'pays', a.pays, 'ville', a.ville, 'adresse', a.quartier,
    'site', a.site, 'source', a.source, 'verifie_le', a.verifie_le, 'iata', a.iata
  ) order by a.pays, a.ville, a.nom), '[]'::jsonb)
  from public.tv_agences a
  where a.statut = 'repertoriee';
$$;
revoke all on function public.tv_agences_annuaire() from public;
grant execute on function public.tv_agences_annuaire() to anon, authenticated;

-- ------------------------------------------------------------------ Inscription (réduction obligatoire)
create or replace function public.tv_agence_inscrire(p jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_nom text := public.tv_agences_texte(p, 'nom', 120);
  v_pays text := upper(coalesce(public.tv_agences_texte(p, 'pays', 2), ''));
  v_ville text := public.tv_agences_texte(p, 'ville', 80);
  v_quartier text := public.tv_agences_texte(p, 'quartier', 160);
  v_responsable text := public.tv_agences_texte(p, 'responsable', 80);
  v_tel text := regexp_replace(coalesce(p ->> 'telephone', ''), '[^0-9+]', '', 'g');
  v_email text;
  v_rccm text := public.tv_agences_texte(p, 'rccm', 60);
  v_licence text := public.tv_agences_texte(p, 'licence', 60);
  v_compagnies text := public.tv_agences_texte(p, 'compagnies', 300);
  v_site text := public.tv_agences_texte(p, 'site', 200);
  v_message text := public.tv_agences_texte(p, 'message', 1000);
  v_iata boolean := coalesce((p ->> 'iata')::boolean, false);
  v_reduction numeric;
  v_minimum numeric := greatest(public.tv_agences_reglage_nombre('agences_reduction_minimum_pourcent'), 0);
  v_destinations text[];
  v_a public.tv_agences;
begin
  if v_uid is null then
    raise exception 'Ouvrez d''abord le compte de votre agence (nom et e-mail).' using errcode = '28000';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  if coalesce((p ->> 'accepte')::boolean, false) is not true then
    raise exception 'Acceptez les conditions du partenariat pour envoyer votre inscription.' using errcode = '22023';
  end if;
  if v_nom is null or char_length(v_nom) < 2 then
    raise exception 'Écrivez le nom de votre agence.' using errcode = '22023';
  end if;
  if v_pays !~ '^[A-Z]{2}$' then
    raise exception 'Choisissez le pays de votre agence.' using errcode = '22023';
  end if;
  if v_ville is null or char_length(v_ville) < 2 then
    raise exception 'Écrivez la ville de votre agence.' using errcode = '22023';
  end if;
  if v_responsable is null or char_length(regexp_replace(v_responsable, '[^[:alpha:]]', '', 'g')) < 2 then
    raise exception 'Écrivez le nom du responsable.' using errcode = '22023';
  end if;
  if v_tel !~ '^\+[0-9]{10,15}$' then
    raise exception 'Écrivez un numéro WhatsApp avec l''indicatif du pays (exemple : +237 6 77 12 34 56).' using errcode = '22023';
  end if;
  if coalesce(v_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Ce compte n''a pas d''adresse e-mail valide.' using errcode = '22023';
  end if;
  begin
    v_reduction := round(nullif(replace(coalesce(p ->> 'reduction', ''), ',', '.'), '')::numeric, 2);
  exception when others then
    v_reduction := null;
  end;
  if v_reduction is null or v_reduction <= 0 or v_reduction > 50 then
    raise exception 'Indiquez la réduction que vous accordez aux voyageurs Smart TRAVEL (en %% du prix du billet, plus de 0).' using errcode = '22023';
  end if;
  if v_reduction < v_minimum then
    raise exception 'La réduction doit être d''au moins % %% du prix du billet.', replace(v_minimum::text, '.', ',') using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct upper(x)) filter (where upper(x) ~ '^[A-Z]{2}$'), '{}')
    into v_destinations
    from (select jsonb_array_elements_text(case when jsonb_typeof(p -> 'destinations') = 'array' then p -> 'destinations' else '[]'::jsonb end) as x limit 40) t;

  if (select count(*) from public.tv_agences a where a.modifie_le > now() - interval '1 hour' and a.statut <> 'repertoriee') >= 40 then
    raise exception 'Trop d''inscriptions en ce moment. Réessayez dans une heure.' using errcode = '54000';
  end if;

  select * into v_a from public.tv_agences a where (a.user_id = v_uid or lower(a.email) = v_email) and a.statut <> 'repertoriee'
   order by (a.user_id = v_uid) desc nulls last limit 1 for update;
  if found then
    if v_a.statut = 'validee' then
      raise exception 'Cette agence est déjà partenaire : ouvrez votre espace agence avec cette adresse e-mail.' using errcode = '23505';
    elsif v_a.statut = 'suspendue' then
      raise exception 'Le partenariat de cette agence est suspendu. Écrivez à Smart TRAVEL sur WhatsApp.' using errcode = '23505';
    end if;
    update public.tv_agences set
      nom = v_nom, pays = v_pays, ville = v_ville, quartier = v_quartier, responsable = v_responsable,
      telephone = v_tel, rccm = v_rccm, licence = v_licence, iata = v_iata, compagnies = v_compagnies,
      destinations = v_destinations, site = v_site, message = v_message, email = v_email, user_id = v_uid,
      reduction_pourcent = v_reduction, statut = 'en_attente', motif = null, modifie_le = now()
    where id = v_a.id
    returning * into v_a;
  else
    insert into public.tv_agences (nom, pays, ville, quartier, responsable, telephone, email, rccm, licence, iata,
                                   compagnies, destinations, site, message, commission_pourcent, commission_fixe_fcfa,
                                   reduction_pourcent, user_id)
    values (v_nom, v_pays, v_ville, v_quartier, v_responsable, v_tel, v_email, v_rccm, v_licence, v_iata,
            v_compagnies, v_destinations, v_site, v_message,
            least(greatest(public.tv_agences_reglage_nombre('agences_commission_pourcent'), 0), 50),
            least(greatest(public.tv_agences_reglage_nombre('agences_commission_fixe_fcfa'), 0), 1000000)::integer,
            v_reduction, v_uid)
    returning * into v_a;
  end if;
  -- L'agence était dans l'annuaire : sa fiche d'annuaire laisse la place à son inscription.
  delete from public.tv_agences r
   where r.statut = 'repertoriee' and r.user_id is null
     and (r.telephone = v_tel or (lower(r.nom) = lower(v_nom) and lower(r.ville) = lower(v_ville)));
  return jsonb_build_object('id', v_a.id, 'nom', v_a.nom, 'statut', v_a.statut, 'email', v_a.email);
end;
$$;
revoke all on function public.tv_agence_inscrire(jsonb) from public, anon;
grant execute on function public.tv_agence_inscrire(jsonb) to authenticated;

-- ------------------------------------------------------------------ Espace agence (avec la réduction)
create or replace function public.tv_agence_mon_espace()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Connectez-vous pour ouvrir votre espace agence.' using errcode = '28000';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid();
  v_a := public.tv_agence_de_moi();
  if v_a.id is null then
    return jsonb_build_object('email', v_email, 'agence', null);
  end if;
  return jsonb_build_object(
    'email', v_email,
    'agence', jsonb_build_object(
      'id', v_a.id, 'nom', v_a.nom, 'pays', v_a.pays, 'ville', v_a.ville, 'quartier', v_a.quartier,
      'responsable', v_a.responsable, 'telephone', v_a.telephone, 'email', v_a.email, 'statut', v_a.statut,
      'motif', v_a.motif, 'commission_pourcent', v_a.commission_pourcent, 'commission_fixe_fcfa', v_a.commission_fixe_fcfa,
      'reduction_pourcent', v_a.reduction_pourcent,
      'cree_le', v_a.cree_le, 'valide_le', v_a.valide_le, 'iata', v_a.iata, 'compagnies', v_a.compagnies,
      'destinations', to_jsonb(v_a.destinations)
    ),
    'versement', (select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'agences_versement'),
    'demandes', coalesce((
      select jsonb_agg(to_jsonb(d) - 'agence_id' - 'user_id' - 'commission_note' order by d.cree_le desc)
      from (select * from public.tv_agences_demandes x where x.agence_id = v_a.id order by x.cree_le desc limit 300) d
    ), '[]'::jsonb),
    'totaux', (
      select jsonb_build_object(
        'demandes', count(*),
        'nouvelles', count(*) filter (where d.statut = 'nouvelle'),
        'billets', count(*) filter (where d.statut = 'billet_emis'),
        'ventes_fcfa', coalesce(sum(d.prix_fcfa) filter (where d.statut = 'billet_emis'), 0),
        'commission_due', coalesce(sum(d.commission_fcfa) filter (where d.statut = 'billet_emis' and d.commission_payee_le is null), 0),
        'commission_payee', coalesce(sum(d.commission_fcfa) filter (where d.statut = 'billet_emis' and d.commission_payee_le is not null), 0)
      )
      from public.tv_agences_demandes d where d.agence_id = v_a.id
    )
  );
end;
$$;
revoke all on function public.tv_agence_mon_espace() from public, anon;
grant execute on function public.tv_agence_mon_espace() to authenticated;

-- ------------------------------------------------------------------ Administration
-- Une agence ne devient partenaire qu'après s'être inscrite elle-même (compte + conditions acceptées + réduction).
create or replace function public.tv_admin_agence_statut(p_id uuid, p_statut text, p_motif text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
begin
  perform public.tv_admin_exiger();
  if p_statut not in ('en_attente', 'validee', 'refusee', 'suspendue', 'repertoriee') then
    raise exception 'État inconnu.' using errcode = '22023';
  end if;
  select * into v_a from public.tv_agences a where a.id = p_id for update;
  if not found then
    raise exception 'Agence introuvable.' using errcode = 'P0002';
  end if;
  if p_statut in ('validee', 'en_attente') and v_a.user_id is null then
    raise exception 'Cette agence ne s''est pas encore inscrite : envoyez-lui le lien travel.smartbookcm.com/agences.' using errcode = '42501';
  end if;
  if p_statut = 'validee' and v_a.reduction_pourcent <= 0 then
    raise exception 'Fixez d''abord la réduction accordée aux voyageurs Smart TRAVEL.' using errcode = '22023';
  end if;
  if p_statut = 'repertoriee' and v_a.user_id is not null then
    raise exception 'Une agence inscrite ne retourne pas dans l''annuaire : suspendez-la.' using errcode = '22023';
  end if;
  update public.tv_agences set
    statut = p_statut,
    motif = case when p_statut in ('refusee', 'suspendue') then nullif(left(btrim(coalesce(p_motif, '')), 500), '') else null end,
    valide_le = case when p_statut = 'validee' then coalesce(valide_le, now()) else valide_le end,
    modifie_le = now()
  where id = p_id returning * into v_a;
  return to_jsonb(v_a) - 'user_id';
end;
$$;
revoke all on function public.tv_admin_agence_statut(uuid, text, text) from public, anon;
grant execute on function public.tv_admin_agence_statut(uuid, text, text) to authenticated;

drop function if exists public.tv_admin_agence_commission(uuid, numeric, integer);
create or replace function public.tv_admin_agence_conditions(p_id uuid, p_pourcent numeric, p_fixe integer, p_reduction numeric)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.tv_agences;
begin
  perform public.tv_admin_exiger();
  if p_pourcent is null or p_pourcent < 0 or p_pourcent > 50 then
    raise exception 'Le taux doit être compris entre 0 et 50 %%.' using errcode = '22023';
  end if;
  if p_fixe is null or p_fixe < 0 or p_fixe > 1000000 then
    raise exception 'Le montant fixe doit être compris entre 0 et 1 000 000 FCFA.' using errcode = '22023';
  end if;
  if p_reduction is null or p_reduction < 0 or p_reduction > 50 then
    raise exception 'La réduction doit être comprise entre 0 et 50 %%.' using errcode = '22023';
  end if;
  update public.tv_agences set commission_pourcent = round(p_pourcent, 2), commission_fixe_fcfa = p_fixe,
         reduction_pourcent = round(p_reduction, 2), modifie_le = now()
  where id = p_id returning * into v_a;
  if not found then
    raise exception 'Agence introuvable.' using errcode = 'P0002';
  end if;
  return to_jsonb(v_a) - 'user_id';
end;
$$;
revoke all on function public.tv_admin_agence_conditions(uuid, numeric, integer, numeric) from public, anon;
grant execute on function public.tv_admin_agence_conditions(uuid, numeric, integer, numeric) to authenticated;
