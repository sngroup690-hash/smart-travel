// Fabrique supabase/donnees/transports.sql à partir des relevés data/voyage/transports-*.json
// (chaque opérateur, lieu et ligne avec la page source lue). À coller dans l'éditeur SQL de Supabase.
// Ré-exécutable : les mêmes lignes sont mises à jour, jamais doublées.
//
// Lancer : node scripts/voyage/generer-transports.mjs

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const DOSSIER = "data/voyage";
const AUJ = new Date().toISOString().slice(0, 10);
const json = (v) => JSON.stringify(v).replace(/'/g, "''");
const ok = (u) => typeof u === "string" && /^https?:\/\/\S+$/.test(u);

const ops = [];
const lieux = [];
const lignes = [];
for (const f of readdirSync(DOSSIER).filter((f) => /^transports-.*\.json$/.test(f))) {
  const j = JSON.parse(readFileSync(`${DOSSIER}/${f}`, "utf8"));
  for (const o of j.operateurs ?? []) if (o.nom && ok(o.source_url)) ops.push({ ...o, site: ok(o.site) ? o.site : null, verifie_le: o.verifie_le ?? AUJ });
  for (const l of j.lieux ?? []) if (l.nom && l.ville && ok(l.source_url)) lieux.push({ ...l, verifie_le: l.verifie_le ?? AUJ });
  for (const l of j.lignes ?? []) if (l.de && l.vers && ok(l.source_url)) lignes.push({ ...l, verifie_le: l.verifie_le ?? AUJ });
}

// Un même opérateur, lieu ou ligne en double ferait échouer l'insertion : on garde le dernier relevé.
const unique = (liste, cle) => [...new Map(liste.map((x) => [cle(x).toLowerCase(), x])).values()];
const nomsOps = new Set(ops.map((o) => `${o.pays}|${o.nom}`));
const opsU = unique(ops, (o) => `${o.pays}|${o.nom}`);
const lieuxU = unique(lieux, (l) => `${l.pays}|${l.ville}|${l.nom}`);
const lignesU = unique(lignes, (l) => `${l.pays}|${nomsOps.has(`${l.pays}|${l.operateur}`) ? l.operateur : ""}|${l.mode}|${l.de}|${l.vers}`);
ops.splice(0, ops.length, ...opsU);
lieux.splice(0, lieux.length, ...lieuxU);
lignes.splice(0, lignes.length, ...lignesU);

const sql = `-- Généré par scripts/voyage/generer-transports.mjs le ${AUJ} : ${ops.length} opérateurs, ${lieux.length} lieux, ${lignes.length} lignes.
insert into public.tv_transport_operateurs (pays, nom, mode, site, telephone, whatsapp, note, source_url, verifie_le)
select x->>'pays', x->>'nom', x->>'mode', x->>'site', x->>'telephone', x->>'whatsapp', x->>'note', x->>'source_url', (x->>'verifie_le')::date
from jsonb_array_elements('${json(ops)}'::jsonb) x
on conflict (pays, nom) do update set mode = excluded.mode, site = excluded.site, telephone = excluded.telephone, whatsapp = excluded.whatsapp,
  note = excluded.note, source_url = excluded.source_url, verifie_le = excluded.verifie_le;

insert into public.tv_transport_lieux (pays, operateur_id, type, ville, nom, adresse, telephone, source_url, verifie_le)
select x->>'pays', o.id, x->>'type', x->>'ville', x->>'nom', x->>'adresse', x->>'telephone', x->>'source_url', (x->>'verifie_le')::date
from jsonb_array_elements('${json(lieux)}'::jsonb) x
left join public.tv_transport_operateurs o on o.pays = x->>'pays' and o.nom = x->>'operateur'
on conflict (pays, lower(ville), lower(nom)) do update set operateur_id = excluded.operateur_id, type = excluded.type, adresse = excluded.adresse,
  telephone = excluded.telephone, source_url = excluded.source_url, verifie_le = excluded.verifie_le;

insert into public.tv_transport_lignes (pays, operateur_id, mode, compagnies, de, vers, duree, horaires, tarif_min, tarif_max, devise, tarif_texte, tarif_date, source_url, verifie_le)
select x->>'pays', o.id, x->>'mode', case when o.id is null then x->>'operateur' end, x->>'de', x->>'vers', x->>'duree', x->>'horaires',
  (x->>'tarif_min')::numeric, (x->>'tarif_max')::numeric, x->>'devise', x->>'tarif_texte', x->>'tarif_date', x->>'source_url', (x->>'verifie_le')::date
from jsonb_array_elements('${json(lignes)}'::jsonb) x
left join public.tv_transport_operateurs o on o.pays = x->>'pays' and o.nom = x->>'operateur'
on conflict (pays, coalesce(operateur_id, '00000000-0000-0000-0000-000000000000'::uuid), mode, lower(de), lower(vers)) do update set
  compagnies = excluded.compagnies, duree = excluded.duree, horaires = excluded.horaires, tarif_min = excluded.tarif_min, tarif_max = excluded.tarif_max,
  devise = excluded.devise, tarif_texte = excluded.tarif_texte, tarif_date = excluded.tarif_date, source_url = excluded.source_url, verifie_le = excluded.verifie_le;

insert into public.tv_maj_journal (quoi, detail) values ('transports_charges', '${json({ operateurs: ops.length, lieux: lieux.length, lignes: lignes.length })}'::jsonb);
`;
mkdirSync("supabase/donnees", { recursive: true });
writeFileSync("supabase/donnees/transports.sql", sql);
console.log(`${ops.length} opérateurs, ${lieux.length} lieux, ${lignes.length} lignes.`);
