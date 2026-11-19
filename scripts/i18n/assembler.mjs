// Assemble le dictionnaire de la version anglaise : data/i18n/en-*.json (textes du site traduits)
// + noms de tous les pays (français → anglais) → public/i18n/en.json, lu par lib/i18n/traduire.ts.
//
// Lancer : node scripts/i18n/assembler.mjs

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const dico = {};
// en-extra.json (corrections à la main) passe en dernier : il a le dernier mot.
const fichiers = readdirSync("data/i18n")
  .filter((f) => /^en(-\d+|-extra)?\.json$/.test(f))
  .sort((a, b) => Number(a.includes("extra")) - Number(b.includes("extra")) || a.localeCompare(b));
for (const f of fichiers) Object.assign(dico, JSON.parse(readFileSync(`data/i18n/${f}`, "utf8")));

// Noms des pays : les pages les écrivent en français (Intl), le dictionnaire les met en anglais.
const fr = new Intl.DisplayNames(["fr"], { type: "region" });
const en = new Intl.DisplayNames(["en"], { type: "region" });
for (const f of readdirSync("public/drapeaux")) {
  const code = f.replace(".svg", "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) continue;
  try {
    const a = fr.of(code)?.replace("’", "'");
    const b = en.of(code);
    if (a && b && a !== code && !(a in dico)) dico[a] = b;
  } catch {
    // code inconnu
  }
}
for (const k of Object.keys(dico)) if (typeof dico[k] !== "string" || !dico[k].trim() || dico[k] === k) delete dico[k];

mkdirSync("public/i18n", { recursive: true });
writeFileSync("public/i18n/en.json", JSON.stringify(dico));
console.log(`${Object.keys(dico).length} traductions dans public/i18n/en.json.`);
