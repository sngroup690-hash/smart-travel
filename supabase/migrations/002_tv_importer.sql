-- SMART TRAVEL : versement du contenu vérifié (destinations, parcours, étapes, annuaire local).
-- Réservé à l'administrateur, au service (relais) et à l'accès direct à la base. Aucune clé, aucun accès public.

create or replace function public.tv_importer(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d jsonb;
  pr jsonb;
  e jsonb;
  x jsonb;
  pid uuid;
  v_pays text;
  n_dest integer := 0;
  n_proc integer := 0;
  n_etapes integer := 0;
  n_dem integer := 0;
  n_points integer := 0;
  n_vols integer := 0;
begin
  if not (
    coalesce((select auth.role()), '') = 'service_role'
    or public.tv_est_admin()
    or session_user in ('postgres', 'supabase_admin')
  ) then
    raise exception 'Import interdit.' using errcode = '42501';
  end if;

  for d in select * from jsonb_array_elements(coalesce(p -> 'destinations', '[]'::jsonb)) loop
    insert into public.tv_destinations (code, nom, devise, ordre, cv, portails, installation, points_incertains, verifie_le)
    values (d ->> 'code', d ->> 'nom', d ->> 'devise', coalesce((d ->> 'ordre')::integer, 0),
            coalesce(d -> 'cv', '{}'::jsonb), coalesce(d -> 'portails', '[]'::jsonb), coalesce(d -> 'installation', '[]'::jsonb),
            coalesce(d -> 'points_incertains', '[]'::jsonb), nullif(d ->> 'verifie_le', '')::date)
    on conflict (code) do update
       set nom = excluded.nom, devise = excluded.devise, ordre = excluded.ordre, cv = excluded.cv, portails = excluded.portails,
           installation = excluded.installation, points_incertains = excluded.points_incertains, verifie_le = excluded.verifie_le;
    n_dest := n_dest + 1;

    for pr in select * from jsonb_array_elements(coalesce(d -> 'parcours', '[]'::jsonb)) loop
      insert into public.tv_procedures (depart, destination, projet, nom_visa, resume, conditions, preuve_fonds, frais_visa, autres_frais,
                                        delai, test_langue, motifs_refus, conseils, arnaques, sources, verifie_le, maj_le)
      values (coalesce(pr ->> 'depart', 'CM'), d ->> 'code', pr ->> 'projet', coalesce(pr ->> 'nom_visa', ''), coalesce(pr ->> 'resume', ''),
              coalesce(pr -> 'conditions', '[]'::jsonb), nullif(pr -> 'preuve_fonds', 'null'::jsonb), nullif(pr -> 'frais_visa', 'null'::jsonb),
              coalesce(pr -> 'autres_frais', '[]'::jsonb), nullif(pr -> 'delai', 'null'::jsonb), coalesce(pr ->> 'test_langue', ''),
              coalesce(pr -> 'motifs_refus', '[]'::jsonb), coalesce(pr -> 'conseils', '[]'::jsonb), coalesce(pr -> 'arnaques', '[]'::jsonb),
              coalesce(pr -> 'sources', '[]'::jsonb), nullif(pr ->> 'verifie_le', '')::date, now())
      on conflict (depart, destination, projet) do update
         set nom_visa = excluded.nom_visa, resume = excluded.resume, conditions = excluded.conditions, preuve_fonds = excluded.preuve_fonds,
             frais_visa = excluded.frais_visa, autres_frais = excluded.autres_frais, delai = excluded.delai, test_langue = excluded.test_langue,
             motifs_refus = excluded.motifs_refus, conseils = excluded.conseils, arnaques = excluded.arnaques, sources = excluded.sources,
             verifie_le = excluded.verifie_le, maj_le = now()
      returning id into pid;
      n_proc := n_proc + 1;

      -- Les étapes gardent leur identité (même parcours, même rang) : l'avancement des personnes n'est pas perdu.
      delete from public.tv_etapes t
       where t.procedure_id = pid and t.ordre > jsonb_array_length(coalesce(pr -> 'etapes', '[]'::jsonb));
      for e in select * from jsonb_array_elements(coalesce(pr -> 'etapes', '[]'::jsonb)) loop
        insert into public.tv_etapes (procedure_id, ordre, titre, description, documents, ou, cout)
        values (pid, (e ->> 'ordre')::integer, e ->> 'titre', coalesce(e ->> 'description', ''), coalesce(e -> 'documents', '[]'::jsonb),
                coalesce(e ->> 'ou', ''), nullif(e -> 'cout', 'null'::jsonb))
        on conflict (procedure_id, ordre) do update
           set titre = excluded.titre, description = excluded.description, documents = excluded.documents, ou = excluded.ou, cout = excluded.cout;
        n_etapes := n_etapes + 1;
      end loop;
    end loop;
  end loop;

  if p ? 'local' then
    v_pays := p -> 'local' ->> 'pays';
    for x in select * from jsonb_array_elements(coalesce(p -> 'local' -> 'demarches', '[]'::jsonb)) loop
      insert into public.tv_demarches (pays, code, ordre, titre, description, cout, delai, pieces, ou, en_ligne, pieges, sources)
      values (v_pays, x ->> 'code', coalesce((x ->> 'ordre')::integer, 0), x ->> 'titre', coalesce(x ->> 'description', ''),
              nullif(x -> 'cout', 'null'::jsonb), coalesce(x ->> 'delai', ''), coalesce(x -> 'pieces', '[]'::jsonb), coalesce(x ->> 'ou', ''),
              coalesce(x ->> 'en_ligne', ''), coalesce(x -> 'pieges', '[]'::jsonb), coalesce(x -> 'sources', '[]'::jsonb))
      on conflict (pays, code) do update
         set ordre = excluded.ordre, titre = excluded.titre, description = excluded.description, cout = excluded.cout, delai = excluded.delai,
             pieces = excluded.pieces, ou = excluded.ou, en_ligne = excluded.en_ligne, pieges = excluded.pieges, sources = excluded.sources;
      n_dem := n_dem + 1;
    end loop;

    if p -> 'local' ? 'points' then
      delete from public.tv_points where pays = v_pays;
      for x in select * from jsonb_array_elements(coalesce(p -> 'local' -> 'points', '[]'::jsonb)) loop
        insert into public.tv_points (pays, ville, categorie, nom, adresse, latitude, longitude, telephone, site, horaires, note, pays_concernes, source)
        values (v_pays, coalesce(x ->> 'ville', ''), x ->> 'categorie', x ->> 'nom', coalesce(x ->> 'adresse', ''),
                (x ->> 'latitude')::double precision, (x ->> 'longitude')::double precision, coalesce(x ->> 'telephone', ''),
                coalesce(x ->> 'site', ''), coalesce(x ->> 'horaires', ''), coalesce(x ->> 'note', ''),
                coalesce((select array_agg(v) from jsonb_array_elements_text(coalesce(x -> 'pays_concernes', '[]'::jsonb)) v), '{}'),
                coalesce(x ->> 'source', ''));
        n_points := n_points + 1;
      end loop;
    end if;

    for x in select * from jsonb_array_elements(coalesce(p -> 'local' -> 'vols', '[]'::jsonb)) loop
      insert into public.tv_vols (pays, destination, depuis, prix_min, prix_max, devise, compagnies, note, source)
      select v_pays, x ->> 'destination', coalesce(x ->> 'depuis', ''), (x ->> 'prix_min')::numeric, (x ->> 'prix_max')::numeric,
             x ->> 'devise', coalesce(x -> 'compagnies', '[]'::jsonb), coalesce(x ->> 'note', ''), coalesce(x ->> 'source', '')
       where exists (select 1 from public.tv_destinations t where t.code = x ->> 'destination')
      on conflict (pays, destination) do update
         set depuis = excluded.depuis, prix_min = excluded.prix_min, prix_max = excluded.prix_max, devise = excluded.devise,
             compagnies = excluded.compagnies, note = excluded.note, source = excluded.source;
      n_vols := n_vols + 1;
    end loop;
  end if;

  return jsonb_build_object('destinations', n_dest, 'parcours', n_proc, 'etapes', n_etapes, 'demarches', n_dem, 'lieux', n_points, 'vols', n_vols);
end;
$$;

revoke all on function public.tv_importer(jsonb) from public, anon;
grant execute on function public.tv_importer(jsonb) to authenticated, service_role;
