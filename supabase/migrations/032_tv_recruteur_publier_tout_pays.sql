-- Correctif de la 031 (19/11/2026) : tv_destinations ne contient que les pays de VOYAGE (ni le Cameroun ni le reste de
-- l'Afrique) et tv_offres n'a plus de lien vers elle (295 offres CM). La publication vérifie seulement le format du code pays.
create or replace function public.tv_recruteur_decider(p_id uuid, p_publier boolean, p_motif text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.tv_offres_deposees;
  nouvelle uuid;
  contact text;
begin
  perform public.tv_admin_exiger();
  select * into o from public.tv_offres_deposees where id = p_id for update;
  if o.id is null then raise exception 'Offre introuvable.'; end if;
  if not p_publier then
    update public.tv_offres_deposees set statut = 'refusee', motif = left(coalesce(p_motif, ''), 300), decide_le = now(), maj_le = now() where id = o.id;
    return jsonb_build_object('statut', 'refusee');
  end if;
  if o.statut <> 'payee' then raise exception 'Seule une offre payée peut être publiée.'; end if;
  if o.pays !~ '^([A-Z]{2}|REMOTE)$' then raise exception 'Pays illisible.'; end if;
  contact := concat_ws(' · ', nullif(o.postuler, ''), 'WhatsApp / téléphone : +' || ltrim(o.telephone, '+'), nullif(o.email, ''));
  insert into public.tv_offres as t (source, ref, destination, genre, titre, employeur, lieu, resume, url, image, langue, domaine, titre_n, mots, cles, visa, publiee_le, date_limite, vue_le, active)
  values ('entreprise-directe', o.id::text, o.pays, 'emploi', o.titre, o.entreprise, o.ville,
          left(o.description || E'\n\nPour postuler : ' || contact, 1200),
          coalesce(nullif(o.site, ''), 'https://travel.smartbookcm.com/recruteurs'), nullif(o.affiche, ''), 'fr', '',
          lower(o.titre), lower(concat_ws(' ', o.titre, o.entreprise, o.ville, o.description)), '{}', false, current_date, o.date_limite, now(), true)
  on conflict (source, ref) do update set titre = excluded.titre, resume = excluded.resume, active = true, vue_le = now()
  returning t.id into nouvelle;
  update public.tv_offres_deposees set statut = 'publiee', offre_id = nouvelle, decide_le = now(), maj_le = now() where id = o.id;
  return jsonb_build_object('statut', 'publiee', 'offre', nouvelle);
end;
$$;
revoke all on function public.tv_recruteur_decider(uuid, boolean, text) from public, anon;
grant execute on function public.tv_recruteur_decider(uuid, boolean, text) to authenticated;
