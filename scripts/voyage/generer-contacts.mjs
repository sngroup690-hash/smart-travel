// Fabrique supabase/donnees/contacts.sql à partir de data/voyage/contacts-visas.json :
// sites officiels (immigration, e-visa, tourisme) et ambassades, chacun avec la page source lue.
// Une fiche venue d'un annuaire (pas d'un site officiel) est marquée « à vérifier ».
//
// Lancer : node scripts/voyage/generer-contacts.mjs

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const j = JSON.parse(readFileSync("data/voyage/contacts-visas.json", "utf8"));
const json = (v) => JSON.stringify(v).replace(/'/g, "''");
const url = (u) => (typeof u === "string" && /^https?:\/\/\S+$/.test(u) ? u : null);

const lignes = [];
for (const p of j.portails ?? []) {
  if (!url(p.url) || !url(p.source_url)) continue;
  lignes.push({
    arrivee: p.destination,
    depart: null,
    type: p.type,
    nom: p.nom,
    ville: null,
    adresse: null,
    telephone: null,
    whatsapp: null,
    site: p.url,
    frais_texte: p.frais_texte,
    note: p.note,
    source_url: p.source_url,
    verifie_le: p.lu_le ?? "2026-11-18",
  });
}
for (const a of j.ambassades ?? []) {
  if (!a.nom || !url(a.source_url)) continue;
  const tels = [a.telephone, ...(a.telephone_autres ?? [])].filter(Boolean);
  const notes = [a.fiabilite === "officiel" ? null : "Relevé sur un annuaire : à vérifier avant de vous déplacer.", a.email ? `E-mail : ${a.email}` : null, a.note].filter(Boolean);
  lignes.push({
    arrivee: a.destination,
    depart: a.pays_depart,
    type: "ambassade",
    nom: a.nom,
    ville: a.ville,
    adresse: a.adresse,
    telephone: tels.join(" / ") || null,
    whatsapp: a.whatsapp,
    site: url(a.site),
    frais_texte: null,
    note: notes.join(" ") || null,
    source_url: a.source_url,
    verifie_le: "2026-11-18",
  });
}
const uniques = [...new Map(lignes.map((l) => [`${l.arrivee}|${l.depart ?? ""}|${l.type}|${l.nom.toLowerCase()}`, l])).values()];

const sql = `-- Généré par scripts/voyage/generer-contacts.mjs : ${uniques.length} contacts.
insert into public.tv_visa_contacts (arrivee, depart, type, nom, ville, adresse, telephone, whatsapp, site, frais_texte, note, source_url, verifie_le)
select x->>'arrivee', x->>'depart', x->>'type', x->>'nom', x->>'ville', x->>'adresse', x->>'telephone', x->>'whatsapp', x->>'site', x->>'frais_texte', x->>'note', x->>'source_url', (x->>'verifie_le')::date
from jsonb_array_elements('${json(uniques)}'::jsonb) x
on conflict (arrivee, coalesce(depart, ''), type, lower(nom)) do update set ville = excluded.ville, adresse = excluded.adresse, telephone = excluded.telephone,
  whatsapp = excluded.whatsapp, site = excluded.site, frais_texte = excluded.frais_texte, note = excluded.note, source_url = excluded.source_url, verifie_le = excluded.verifie_le;
`;
mkdirSync("supabase/donnees", { recursive: true });
writeFileSync("supabase/donnees/contacts.sql", sql);
console.log(`${uniques.length} contacts.`);
