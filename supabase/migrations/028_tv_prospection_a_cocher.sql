-- 028 — Liste de prospection à cocher sur le téléphone (demande de Frank, 19/11/2026) :
-- « quand j'envoie un message à une agence, je dois pouvoir cocher "validé" ».
-- Une page /prospection/<jeton> (lien secret envoyé à Frank sur Telegram, sans connexion) montre les compagnies à
-- contacter ; la case « Validé » passe la compagnie en « Contactée » (et la décoche la remet « À contacter »).
-- Le jeton est rangé dans tv_reglages (clé « prospection_jeton »), jamais dans le code.

create or replace function public.tv_prospection_ok(p_jeton text)
returns boolean language sql stable security definer set search_path = '' as $$
  select length(coalesce(p_jeton, '')) >= 24 and p_jeton = (select g.valeur #>> '{}' from public.tv_reglages g where g.cle = 'prospection_jeton');
$$;
revoke all on function public.tv_prospection_ok(text) from public;

create or replace function public.tv_prospection_liste(p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tv_prospection_ok(p_jeton) then raise exception 'Lien non valable'; end if;
  return jsonb_build_object(
    'conditions', public.tv_transport_conditions(),
    'compagnies', coalesce((select jsonb_agg(x order by x->>'pays', (x->>'sans_tarif')::int desc, x->>'nom') from (
      select jsonb_build_object(
        'id', o.id, 'pays', o.pays, 'nom', o.nom, 'mode', o.mode, 'telephone', o.telephone, 'whatsapp', o.whatsapp, 'partenaire', o.partenaire,
        'lignes', (select count(*) from public.tv_transport_lignes l where l.operateur_id = o.id),
        'sans_tarif', (select count(*) from public.tv_transport_lignes l where l.operateur_id = o.id and l.tarif_min is null),
        'statut', coalesce(p.statut, 'a_contacter'), 'contact_nom', p.contact_nom, 'contact_telephone', p.contact_telephone, 'contacte_le', p.contacte_le
      ) x
      from public.tv_transport_operateurs o left join public.tv_transport_prospection p on p.operateur_id = o.id
      where o.telephone is not null or o.whatsapp is not null or p.contact_telephone is not null
    ) t), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.tv_prospection_liste(text) to anon, authenticated;

-- Cocher « Validé » = message envoyé (Contactée). Décocher = À contacter. Une compagnie déjà plus loin (intéressée,
-- partenaire, refus) garde son étape.
create or replace function public.tv_prospection_cocher(p_jeton text, p_op uuid, p_fait boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_statut text;
begin
  if not public.tv_prospection_ok(p_jeton) then raise exception 'Lien non valable'; end if;
  insert into public.tv_transport_prospection (operateur_id, statut, contacte_le, maj_le)
  values (p_op, case when p_fait then 'contacte' else 'a_contacter' end, case when p_fait then now() end, now())
  on conflict (operateur_id) do update set
    statut = case when public.tv_transport_prospection.statut in ('interesse', 'partenaire', 'refus') then public.tv_transport_prospection.statut
                  when p_fait then 'contacte' else 'a_contacter' end,
    contacte_le = case when p_fait then coalesce(public.tv_transport_prospection.contacte_le, now()) else null end,
    maj_le = now()
  returning statut into v_statut;
  return v_statut;
end;
$$;
grant execute on function public.tv_prospection_cocher(text, uuid, boolean) to anon, authenticated;

-- Le lien personnel de la compagnie, pour le mettre dans le message WhatsApp.
create or replace function public.tv_prospection_lien(p_jeton text, p_op uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_j text;
begin
  if not public.tv_prospection_ok(p_jeton) then raise exception 'Lien non valable'; end if;
  select jeton into v_j from public.tv_transport_acces where operateur_id = p_op;
  if v_j is null then
    v_j := md5(gen_random_uuid()::text || clock_timestamp()::text) || substr(md5(gen_random_uuid()::text), 1, 8);
    insert into public.tv_transport_acces (operateur_id, jeton) values (p_op, v_j);
  end if;
  return v_j;
end;
$$;
grant execute on function public.tv_prospection_lien(text, uuid) to anon, authenticated;
