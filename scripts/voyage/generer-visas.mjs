// Fabrique le fichier SQL des règles de visa (supabase/donnees/visas.sql) à coller dans l'éditeur SQL de Supabase.
//   1. La liste ouverte Passport Index (fichier GitHub imorte/passport-index-data) donne, pour chaque pays de départ
//      du site, la règle de chaque destination : elle sert à REPÉRER, chaque ligne est marquée « à confirmer ».
//   2. Les règles vérifiées sur une source officielle (data/voyage/visas-officiels.json) les remplacent.
//   3. Les portails officiels et frais lus (data/voyage/portails.json) complètent les fiches.
// Les lignes déjà vérifiées à la main dans la base ne sont jamais écrasées (« on conflict … where not officiel »).
//
// Lancer : node scripts/voyage/generer-visas.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const LISTE_URL = "https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso2.csv";
const LISTE_PAGE = "https://github.com/imorte/passport-index-data";
const DEPARTS = ["CM", "CI", "SN", "CD", "BJ", "TG", "ML", "BF", "GN", "GA", "CG", "TD", "NE", "CF", "GQ", "MG", "RW", "BI", "DJ", "KM", "MR", "MA", "TN", "DZ", "SC", "MU"];

export function regimeDeListe(v) {
  if (/^\d+$/.test(v)) return { regime: "libre", duree: Number(v) };
  if (v === "visa free") return { regime: "libre", duree: null };
  if (v === "visa on arrival") return { regime: "arrivee", duree: null };
  if (v === "e-visa") return { regime: "evisa", duree: null };
  if (v === "eta") return { regime: "ave", duree: null };
  if (v === "visa required") return { regime: "obligatoire", duree: null };
  return null; // « -1 » (son propre pays), « no admission »…
}

export async function lireListe() {
  const r = await fetch(LISTE_URL);
  if (!r.ok) throw new Error(`Liste ouverte illisible (${r.status})`);
  return (await r.text())
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(","))
    .filter((x) => x.length === 3);
}

const q = (v) => (v === null || v === undefined || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);

async function principal() {
  const lignes = await lireListe();
  const officiels = JSON.parse(readFileSync("data/voyage/visas-officiels.json", "utf8")).regles;
  // Portails officiels lus (immigration / e-visa) : on garde le lien, les frais restent affichés dans les contacts.
  const portails = {};
  if (existsSync("data/voyage/contacts-visas.json")) {
    for (const p of JSON.parse(readFileSync("data/voyage/contacts-visas.json", "utf8")).portails ?? []) {
      if ((p.type === "evisa" || p.type === "immigration") && String(p.url ?? "").startsWith("https://") && !portails[p.destination]) portails[p.destination] = { portail_url: p.url };
    }
  }
  const sortie = new Map();

  for (const [depart, arrivee, valeur] of lignes) {
    if (!DEPARTS.includes(depart) || depart === arrivee) continue;
    const r = regimeDeListe(valeur);
    if (!r) continue;
    const p = portails[arrivee] ?? {};
    sortie.set(`${depart}-${arrivee}`, {
      depart,
      arrivee,
      regime: r.regime,
      duree_jours: r.duree,
      frais_texte: null,
      papiers: null,
      portail_url: p.portail_url ?? null,
      note: null,
      source_nom: "Liste ouverte Passport Index (mise à jour de mars 2026) : à confirmer",
      source_url: LISTE_PAGE,
      officiel: false,
      verifie_le: "2026-11-18",
      liste_regime: valeur,
    });
  }

  for (const regle of officiels) {
    const departs = regle.departs === "*" ? DEPARTS : regle.departs.filter((d) => DEPARTS.includes(d));
    for (const depart of departs) {
      for (const arrivee of regle.arrivees) {
        if (depart === arrivee) continue;
        const avant = sortie.get(`${depart}-${arrivee}`);
        sortie.set(`${depart}-${arrivee}`, {
          depart,
          arrivee,
          regime: regle.regime,
          duree_jours: regle.duree_jours ?? avant?.duree_jours ?? null,
          frais_texte: regle.frais_texte ?? null,
          papiers: regle.papiers ?? null,
          portail_url: regle.portail_url ?? avant?.portail_url ?? null,
          note: regle.duree_jours == null && avant?.duree_jours ? `${regle.note ?? ""} La liste ouverte indique ${avant.duree_jours} jours (à confirmer).`.trim() : (regle.note ?? null),
          source_nom: regle.source_nom,
          source_url: regle.source_url,
          officiel: regle.officiel !== false,
          verifie_le: regle.verifie_le,
          liste_regime: avant?.liste_regime ?? null,
        });
      }
    }
  }

  // Sortie compacte : les champs qui se répètent (source, frais, papiers…) sont rangés une fois dans « profils »,
  // chaque règle ne garde que [départ, arrivée, régime, durée, valeur de la liste, n° de profil].
  const profils = [];
  const cles = new Map();
  const regles = [];
  for (const l of sortie.values()) {
    const p = [l.frais_texte, l.papiers, l.portail_url, l.note, l.source_nom, l.source_url, l.officiel, l.verifie_le];
    const k = JSON.stringify(p);
    if (!cles.has(k)) { cles.set(k, profils.length); profils.push(p); }
    regles.push([l.depart, l.arrivee, l.regime, l.duree_jours, l.liste_regime, cles.get(k)]);
  }
  const json = (v) => JSON.stringify(v).replace(/'/g, "''");
  const sql = `-- Généré par scripts/voyage/generer-visas.mjs le ${new Date().toISOString().slice(0, 10)} : ${regles.length} règles, ${profils.length} profils.
with p as (
  select (o - 1)::int as n, x->>0 as frais_texte, x->>1 as papiers, x->>2 as portail_url, x->>3 as note, x->>4 as source_nom, x->>5 as source_url, (x->>6)::boolean as officiel, (x->>7)::date as verifie_le
  from jsonb_array_elements('${json(profils)}'::jsonb) with ordinality as t(x, o)
), r as (
  select x->>0 as depart, x->>1 as arrivee, x->>2 as regime, (x->>3)::int as duree_jours, x->>4 as liste_regime, (x->>5)::int as n
  from jsonb_array_elements('${json(regles)}'::jsonb) x
)
insert into public.tv_visa_regles (depart, arrivee, regime, duree_jours, frais_texte, papiers, portail_url, note, source_nom, source_url, officiel, verifie_le, liste_regime)
select r.depart, r.arrivee, r.regime, r.duree_jours, p.frais_texte, p.papiers, p.portail_url, p.note, p.source_nom, p.source_url, p.officiel, p.verifie_le, r.liste_regime
from r join p using (n)
on conflict (depart, arrivee) do update set
  regime = excluded.regime, duree_jours = excluded.duree_jours, frais_texte = excluded.frais_texte, papiers = excluded.papiers,
  portail_url = excluded.portail_url, note = excluded.note, source_nom = excluded.source_nom, source_url = excluded.source_url,
  officiel = excluded.officiel, verifie_le = excluded.verifie_le, liste_regime = excluded.liste_regime, a_reverifier = false
where not public.tv_visa_regles.officiel or excluded.officiel;
`;
  mkdirSync("supabase/donnees", { recursive: true });
  writeFileSync("supabase/donnees/visas.sql", sql);
  const officielsN = [...sortie.values()].filter((l) => l.officiel).length;
  console.log(`${regles.length} règles écrites (${officielsN} confirmées par une source officielle).`);
}

principal();
