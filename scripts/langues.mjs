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
  epreuves: e.epreuves.map((p) => ({
    code: p.code,
    nom: p.nom,
    competence: p.competence,
    questions: p.questions,
    duree: p.duree,
    ordre: p.ordre,
    // Lue par le relais pour corriger l'écrit et l'oral sur la grille officielle.
    grille: p.production ? { production: p.production, notation: p.notation, criteres: p.criteres ?? [], parties: p.parties } : null,
  })),
}));
const ficheEpreuve = (examen, epreuve) => fiches.examens.find((e) => e.code === examen)?.epreuves.find((p) => p.code === epreuve);

// La transcription d'une écoute : une ligne par réplique (« — » quand la voix change). Même règle que lib/travel/langues/controle.ts.
function transcription(t) {
  if (!t.audio) return t.contenu ?? "";
  const lignes = t.audio.repliques.map((r) => r.texte.trim()).filter(Boolean);
  return new Set(t.audio.repliques.map((r) => r.voix)).size > 1 ? lignes.map((l) => `— ${l}`).join("\n") : lignes.join("\n");
}

const sujets = [];
const defauts = [];
for (const fichier of (await readdir(new URL("sujets/", DONNEES))).filter((f) => f.endsWith(".json")).sort()) {
  const s = JSON.parse(await readFile(new URL(`sujets/${fichier}`, DONNEES), "utf8"));
  const fiche = ficheEpreuve(s.examen, s.epreuve);
  const taches = s.taches ?? [];
  if (!fiche) defauts.push(`${fichier} : épreuve ${s.examen} ${s.epreuve} absente des fiches.`);
  else if (s.publie && (fiche.production ? taches.length : s.questions.length) !== fiche.questions) defauts.push(`${fichier} : nombre de questions ou de tâches différent de la fiche (${fiche.questions}).`);
  for (const q of s.questions) {
    const cles = q.choix.map((c) => c.cle);
    if (!cles.includes(q.bonne)) defauts.push(`${fichier}, question ${q.ordre} : bonne réponse hors des choix.`);
    for (const cle of cles) if (cle !== q.bonne && !q.explications?.[cle]) defauts.push(`${fichier}, question ${q.ordre} : explication du choix ${cle} manquante.`);
  }
  // Nombre d'écoutes d'un enregistrement : celui de la partie de sa première question, sinon celui de l'épreuve.
  const textes = s.textes.map((t) => {
    if (!t.audio) return t;
    const premiere = s.questions.find((q) => q.texte === t.ordre);
    const partie = fiche?.parties.find((p) => p.numero === (premiere?.partie ?? 1));
    return { ...t, contenu: transcription(t), ecoutes: partie?.ecoutes ?? fiche?.ecoutes ?? 1 };
  });
  sujets.push({ examen: s.examen, epreuve: s.epreuve, numero: s.numero, titre: s.titre ?? "", publie: s.publie === true, textes, questions: s.questions, taches });
  console.log(`${fichier} : ${s.examen} ${s.epreuve} n° ${s.numero}, ${textes.length} textes (${textes.filter((t) => t.audio).length} écoutes), ${s.questions.length} questions, ${taches.length} tâches, ${s.publie ? "à publier" : "brouillon"}`);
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
