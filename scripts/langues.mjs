// Académie de langues : prépare le versement des fiches de format et des sujets originaux dans la base.
//   node scripts/langues.mjs   → contrôle, puis écrit public/noprecache/semences-lg-<nom secret>/langues.json
//                                et recherche/ENVOIS-LANGUES.json (empreinte du fichier)
// Avant : `npm test` (les essais contrôlent chaque sujet : format exact, bonne réponse, explication par choix).
// L'import se fait ensuite côté base (fonction tv_lg_importer, administrateur seulement) : ce script n'écrit jamais en ligne.
// Les sujets contiennent les bonnes réponses : le dossier public/noprecache/ est tenu hors des mises en ligne
// (.vercelignore). On ne lève cette barrière que le temps de l'import, puis on supprime le dossier, on remet en ligne
// et on retire la mise en ligne intermédiaire (marche à suivre dans la mémoire smart-travel).

import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const RACINE = new URL("../", import.meta.url);
const DONNEES = new URL("data/langues/", RACINE);
const RECHERCHE = new URL("recherche/", RACINE);

const fiches = JSON.parse(await readFile(new URL("fiches.json", DONNEES), "utf8"));
const examens = fiches.examens.map((e) => ({
  code: e.code,
  nom: e.nom,
  langue: e.langue,
  pays: e.pays,
  ordre: e.ordre,
  epreuves: e.epreuves.map((p) => ({ code: p.code, nom: p.nom, competence: p.competence, questions: p.questions, duree: p.duree, ordre: p.ordre })),
}));

const sujets = [];
const defauts = [];
for (const fichier of (await readdir(new URL("sujets/", DONNEES))).filter((f) => f.endsWith(".json")).sort()) {
  const s = JSON.parse(await readFile(new URL(`sujets/${fichier}`, DONNEES), "utf8"));
  const epreuve = examens.find((e) => e.code === s.examen)?.epreuves.find((p) => p.code === s.epreuve);
  if (!epreuve) defauts.push(`${fichier} : épreuve ${s.examen} ${s.epreuve} absente des fiches.`);
  else if (s.publie && s.questions.length !== epreuve.questions) defauts.push(`${fichier} : ${s.questions.length} questions au lieu de ${epreuve.questions}.`);
  for (const q of s.questions) {
    const cles = q.choix.map((c) => c.cle);
    if (!cles.includes(q.bonne)) defauts.push(`${fichier}, question ${q.ordre} : bonne réponse hors des choix.`);
    for (const cle of cles) if (cle !== q.bonne && !q.explications?.[cle]) defauts.push(`${fichier}, question ${q.ordre} : explication du choix ${cle} manquante.`);
  }
  sujets.push({ examen: s.examen, epreuve: s.epreuve, numero: s.numero, titre: s.titre ?? "", publie: s.publie === true, textes: s.textes, questions: s.questions });
  console.log(`${fichier} : ${s.examen} ${s.epreuve} n° ${s.numero}, ${s.textes.length} textes, ${s.questions.length} questions, ${s.publie ? "à publier" : "brouillon"}`);
}
if (defauts.length) {
  console.log(defauts.join("\n"));
  throw new Error("Sujets à corriger avant tout versement.");
}

// Dossier public au nom impossible à deviner : la base vient y lire le fichier, puis le dossier est retiré du site.
let alea;
try {
  alea = (await readFile(new URL(".dossier-semences-langues", RECHERCHE), "utf8")).trim();
} catch {
  alea = randomBytes(16).toString("hex");
  await writeFile(new URL(".dossier-semences-langues", RECHERCHE), alea);
}
if (!/^[0-9a-f]{32}$/.test(alea)) throw new Error("nom de dossier de semences invalide");
// « noprecache » : l'application installable ne met jamais ce dossier dans sa copie hors connexion.
const dossier = `noprecache/semences-lg-${alea}`;
await mkdir(new URL(`public/${dossier}/`, RACINE), { recursive: true });

const json = JSON.stringify({ examens, sujets });
// L'empreinte sert à vérifier, côté base, que le fichier est arrivé intact avant de l'importer.
const empreinte = createHash("md5").update(json, "utf8").digest("hex");
await writeFile(new URL(`public/${dossier}/langues.json`, RACINE), json);
await writeFile(new URL("ENVOIS-LANGUES.json", RECHERCHE), JSON.stringify({ dossier, fichier: "langues.json", empreinte, octets: Buffer.byteLength(json, "utf8") }, null, 1));
console.log(`${examens.length} examens, ${examens.reduce((n, e) => n + e.epreuves.length, 0)} épreuves, ${sujets.length} sujets, ${Math.round(json.length / 1024)} Ko, empreinte ${empreinte}`);
console.log(`Fichier prêt : public/${dossier}/langues.json`);
