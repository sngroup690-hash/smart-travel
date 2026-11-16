// Annuaire des agences de voyage (demande de Frank, 16/11/2026) : relit les fichiers de recherche
// recherche/agences/*.json (agences relevées sur des pages publiques, avec la page source), écarte ce qui n'est pas
// vérifiable, et écrit la requête qui les verse dans tv_agences avec le statut « repertoriee ».
//   node scripts/agences-annuaire.mjs [fichier de sortie .sql]
// La requête ne crée jamais de doublon (même nom dans la même ville) et ne touche jamais une agence inscrite.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const RACINE = new URL("../", import.meta.url);
const sortie = process.argv[2] ?? "E:/travaux-claude/agences-annuaire.sql";
const PAYS = { CM: "+237", CI: "+225", SN: "+221", CD: "+243", BJ: "+229", TG: "+228", ML: "+223", BF: "+226", GN: "+224", GA: "+241", CG: "+242", TD: "+235", NE: "+227", CF: "+236" };

const propre = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const rejets = [];
const gardees = [];
const vues = new Set();

for (const nom of readdirSync(new URL("recherche/agences/", RACINE)).filter((f) => f.endsWith(".json"))) {
  const brut = JSON.parse(readFileSync(new URL(`recherche/agences/${nom}`, RACINE), "utf8"));
  const verifie = /^\d{4}-\d{2}-\d{2}$/.test(brut.verifie_le ?? "") ? brut.verifie_le : null;
  for (const a of brut.agences ?? []) {
    const fiche = {
      nom: propre(a.nom, 120),
      pays: propre(a.pays ?? brut.pays, 2).toUpperCase(),
      ville: propre(a.ville, 80),
      adresse: propre(a.adresse, 160),
      telephone: propre(a.telephone, 20).replace(/[^\d+]/g, ""),
      email: propre(a.email, 160).toLowerCase(),
      site: propre(a.site, 200),
      iata: a.iata === true,
      compagnies: propre(a.compagnies, 300),
      source: propre(a.source, 500),
      note: propre(a.note, 500),
      verifie_le: verifie,
    };
    const raison = !fiche.nom
      ? "sans nom"
      : !PAYS[fiche.pays]
        ? `pays inconnu (${fiche.pays})`
        : fiche.ville.length < 2
          ? "sans ville"
          : fiche.adresse.length < 3
            ? "sans adresse"
            : !/^https?:\/\//.test(fiche.source)
              ? "sans page source"
              : null;
    if (raison) {
      rejets.push(`${fiche.nom || "?"} (${fiche.ville || "?"}) : ${raison}`);
      continue;
    }
    if (fiche.telephone && !(fiche.telephone.startsWith(PAYS[fiche.pays]) && /^\+\d{10,15}$/.test(fiche.telephone))) fiche.telephone = "";
    if (fiche.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fiche.email)) fiche.email = "";
    if (fiche.site && !/^https?:\/\//.test(fiche.site)) fiche.site = `https://${fiche.site}`;
    const cle = `${fiche.nom.toLowerCase()}|${fiche.ville.toLowerCase()}`;
    if (vues.has(cle)) {
      rejets.push(`${fiche.nom} (${fiche.ville}) : doublon`);
      continue;
    }
    vues.add(cle);
    gardees.push(fiche);
  }
}

const json = JSON.stringify(gardees).replace(/'/g, "''");
const sql = `-- Annuaire des agences : ${gardees.length} fiches (scripts/agences-annuaire.mjs)
insert into public.tv_agences (nom, pays, ville, quartier, telephone, email, site, iata, compagnies, message, source, verifie_le, statut)
select x.nom, x.pays, x.ville, x.adresse, nullif(x.telephone, ''), nullif(x.email, ''), nullif(x.site, ''), x.iata, nullif(x.compagnies, ''),
       nullif(x.note, ''), x.source, x.verifie_le::date, 'repertoriee'
from jsonb_to_recordset('${json}'::jsonb) as x(nom text, pays text, ville text, adresse text, telephone text, email text, site text, iata boolean, compagnies text, note text, source text, verifie_le text)
where not exists (select 1 from public.tv_agences a where a.statut <> 'repertoriee' and (lower(a.nom) = lower(x.nom) or (x.telephone <> '' and a.telephone = x.telephone)))
on conflict ((lower(nom)), (lower(ville))) where statut = 'repertoriee' do nothing;
`;
writeFileSync(sortie, sql);
const parVille = gardees.reduce((m, a) => ((m[`${a.pays} ${a.ville}`] = (m[`${a.pays} ${a.ville}`] ?? 0) + 1), m), {});
console.log(`${gardees.length} fiches gardées, ${rejets.length} écartées. Requête : ${sortie}`);
console.log(Object.entries(parVille).map(([v, n]) => `${v} ${n}`).join(" · "));
if (rejets.length) console.log(`Écartées :\n- ${rejets.join("\n- ")}`);
