// Le « savoir » du conseiller : conseils pratiques, erreurs fréquentes et arnaques tirés des livres de Frank
// (fiches de recherche/gamma/fiches/). Les livres ne sont PAS une source officielle : leurs montants, délais et
// conditions se contredisent. Règle de tri, sans exception : toute phrase qui porte un chiffre, un nombre écrit en
// lettres, une monnaie, un pourcentage ou une règle de droit (apostille, heures de travail permises…) est écartée.
// Ce qui reste, ce sont des gestes et des mises en garde. Les chiffres, eux, viennent de la base (tv_procedures…).
//
//   node scripts/savoir.mjs            → écrit recherche/SAVOIR.json (à relire) et recherche/SAVOIR-RELECTURE.txt
//   node scripts/savoir.mjs --semence  → écrit en plus public/depot-savoir-<nom secret>/SAVOIR.json et son empreinte
//                                        dans recherche/ENVOI-SAVOIR.json (import côté base par tv_savoir_importer)

import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const RACINE = new URL("../", import.meta.url);
const FICHES = new URL("recherche/gamma/fiches/", RACINE);
const DESTINATIONS = ["CA", "DE", "FR", "BE", "LU", "IT", "GB", "AU", "TR", "CN"];
const PROJETS = ["ETUDES", "TRAVAIL", "LANGUE", "TOURISME"];
const TYPES = { conseils: "conseil", erreurs_frequentes: "erreur", arnaques: "arnaque" };

// Livres laissés de côté : méthodes de langue (l'académie de langues a ses propres contenus ; « Deutsch Facile »
// contient des fautes d'allemand).
const LIVRES_ECARTES = /deutsch facile|fran[çc]ais facile/i;

// Pays nommés dans une phrase : sert à ranger les phrases des livres « plusieurs pays ».
const PAYS = {
  CA: /\b(canada|canadien(ne)?s?|qu[ée]bec(ois)?)\b/i,
  DE: /\b(allemagne|allemande?s?)\b/i,
  FR: /^france\b|\b(en france|la france|[ée]tudes en france)\b/i,
  BE: /\b(belgique|belges?)\b/i,
  LU: /\bluxembourg(eois)?\b/i,
  IT: /\b(italie|italien(ne)?s?)\b/i,
  GB: /\b(royaume[- ]uni|angleterre|britanniques?|uk)\b/i,
  CN: /\b(chine|chinois(e)?)\b/i,
  AU: /\baustralie(n(ne)?s?)?\b/i,
  TR: /\b(turquie|turcs?|t[üu]rkiye)\b/i,
};
const AUTRES_PAYS = /\b(suisse|pays[- ]bas|autriche|irlande|espagne|portugal|nouvelle[- ]z[ée]lande|[ée]tats[- ]unis|usa|am[ée]ricain|russie|maroc|pologne|japon|singapour|gr[èe]ce|bi[ée]lorussie|s[ée]n[ée]gal|c[ôo]te d'ivoire|dv lottery|loterie)\b/i;

// --- Le tri : ce qui écarte une phrase ---------------------------------------------------------------------
const REFUS = [
  [/\d/, "chiffre"],
  [/\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent|cents|mille|millions?|milliers?|dizaines?|centaines?|douzaines?|moiti[ée]|double|triple|quart|tiers)\b/i, "nombre en lettres"],
  [/€|\$|£|¥|\b(euros?|fcfa|francs?|dollars?|livres? sterling|yuans?|rmb|cad|usd|gbp|xaf|xof|chf|aud)\b/i, "monnaie"],
  [/%|\bpour ?cent\b|\bpourcentage\b/i, "pourcentage"],
  // Règles de droit ou d'administration : elles changent, et les livres se trompent (apostille pour le Cameroun…).
  [/\b(apostilles?|convention de la haye|heures? par semaine|temps partiel|temps plein|plein temps|droit de travailler|autoris[ée]e?s? [àa] travailler|travailler pendant (tes|vos|ses|les) [ée]tudes|job [ée]tudiant|salaire minimum|smic|regroupement familial|nationalit[ée]|naturalisation|r[ée]sidence permanente|carte bleue|chancenkarte|bar[èe]me|points|quotas?|obligatoires?|obligatoirement|suffit|passible|prison|crime|interdiction|interdite?s? de (postuler|territoire|s[ée]jour))\b/i, "règle de droit"],
  [/\bbourses?\b[^.]{0,60}\b(couvre|inclut|comprend|prend en charge)\b/i, "règle de droit"],
  // Promesses et affirmations absolues : le conseiller ne promet jamais, et « refus automatique » est une condition.
  [/\b(garanti[es]?s?|assur[ée]e?s? d'(avoir|obtenir)|[àa] coup s[ûu]r|sans risque|facile(ment)? (d'obtenir|[àa] obtenir)|plus facilement|toujours accept[ée]|jamais refus[ée]|automatiques?|automatiquement|refus imm[ée]diat|rejet imm[ée]diat|entra[îi]ne un refus|(pr[ée]sent[ée]e?|d[ée]crite?) comme)\b/i, "promesse"],
  // Coûts annoncés sans chiffre (« gratuit », « pas cher ») : c'est encore un montant.
  [/\b(gratuite?s?|gratuitement|pas ch[èe]re?s?|moins ch[èe]re?s?|plus ch[èe]re?s?|bon march[ée]|sans frais|aucun frais|rembours[ée]e?s?|co[ûu]t de (la )?vie|financi[èe]rement)\b/i, "coût annoncé"],
  [/\b(mois|semaines?|jours?|ans|ann[ée]es?) (avant|apr[èe]s|[àa] l'avance|plus t[ôo]t|maximum|minimum)\b/i, "délai"],
  [/whatsapp|t[ée]l[ée]gram|nextlevel|smart life|\bfrank\b|\b(ce|le|du|au) (guide|livre)\b|chapitre|page suivante|correctif|en annexe/i, "renvoi au livre"],
];
// Phrases écartées à la main après relecture (début de la phrase, sans tenir compte de la casse).
const ECARTEES = (await readFile(new URL("recherche/gamma/SAVOIR-ECARTEES.txt", RACINE), "utf8").catch(() => ""))
  .split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#"));

const propre = (t) => String(t ?? "").replace(/\s+/g, " ").replace(/[“”]/g, "\"").trim();
const cle = (t) => propre(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

const gardes = [];
const ecartes = [];
const vus = new Set();
for (const fichier of (await readdir(FICHES)).filter((f) => f.endsWith(".json")).sort()) {
  const f = JSON.parse(await readFile(new URL(fichier, FICHES), "utf8"));
  const titre = propre(f.titre);
  if (LIVRES_ECARTES.test(titre)) continue;
  const pays = (Array.isArray(f.pays) ? f.pays : []).filter((p) => /^[A-Z]{2}$/.test(p));
  const seul = pays.length === 1 ? pays[0] : null;
  if (seul && !DESTINATIONS.includes(seul)) continue; // pays que la plateforme ne couvre pas encore
  // Le premier projet de la fiche est le sujet du livre. Un livre d'études sert aussi au séjour linguistique s'il le dit ;
  // un livre sur le travail ne sert pas à un étudiant (ses conseils parlent d'employeur et de salaire).
  const tous = (Array.isArray(f.projets) ? f.projets : []).filter((p) => PROJETS.includes(p));
  const projets = tous.length ? [tous[0], ...(tous[0] === "ETUDES" && tous.includes("LANGUE") ? ["LANGUE"] : [])] : [];
  for (const [champ, type] of Object.entries(TYPES)) {
    for (const brut of Array.isArray(f[champ]) ? f[champ] : []) {
      const texte = propre(brut);
      if (texte.length < 25 || texte.length > 320) { ecartes.push({ fichier, raison: "longueur", texte }); continue; }
      const refus = REFUS.find(([regle]) => regle.test(texte));
      if (refus) { ecartes.push({ fichier, raison: refus[1], texte }); continue; }
      if (ECARTEES.some((d) => texte.toLowerCase().startsWith(d))) { ecartes.push({ fichier, raison: "relecture", texte }); continue; }
      let destination = seul;
      if (!seul) {
        const nommes = DESTINATIONS.filter((c) => PAYS[c].test(texte));
        if (AUTRES_PAYS.test(texte) || nommes.length > 1) { ecartes.push({ fichier, raison: "autre pays", texte }); continue; }
        destination = nommes[0] ?? null;
      }
      const k = `${destination ?? ""}|${type}|${cle(texte).slice(0, 60)}`;
      if (vus.has(k)) continue;
      vus.add(k);
      gardes.push({ type, destination, projets, texte, livre: titre.slice(0, 120) });
    }
  }
}

// Conseils valables partout, écrits à la main à partir de la synthèse des livres (sans aucun chiffre).
const PARTOUT = [
  ["conseil", "Faites vos démarches vous-même sur les sites officiels : l'information y est publique. Vérifiez toujours l'adresse du site avant de saisir quoi que ce soit."],
  ["conseil", "Lancez d'abord les pièces les plus longues à obtenir : passeport, reconnaissance du diplôme, légalisations, traductions, casier judiciaire."],
  ["conseil", "Écrivez votre nom exactement comme sur le passeport, sur toutes les pièces et sur tous les sites."],
  ["conseil", "Preuve de fonds : de l'argent déposé peu à peu, dont on peut suivre l'origine. Un gros dépôt de dernière minute fait douter le consulat."],
  ["conseil", "Demandez le montant exigé au consulat ou sur son site, jamais sur un forum ou dans un groupe."],
  ["conseil", "Scannez tout, gardez des copies sur papier et en ligne, tous les reçus et tous les numéros de dossier, avec une seule adresse e-mail pour tout le projet."],
  ["conseil", "Lettre de motivation ou projet d'études : une histoire cohérente (pourquoi ce pays, pourquoi cette école ou cet emploi, et après), jamais un texte copié."],
  ["conseil", "Préparez l'entretien à voix haute : une courte présentation, des exemples concrets, et des réponses qui disent la même chose que votre dossier."],
  ["conseil", "Un refus n'est pas une fin : lisez le motif écrit, corrigez ce point précis, puis redéposez un dossier plus solide."],
  ["conseil", "Tenez un calendrier de toutes les dates limites, et un tableau de suivi de chaque candidature envoyée."],
  ["erreur", "Acheter le billet d'avion avant d'avoir le visa."],
  ["erreur", "Partir avec un visa de touriste en pensant régulariser sur place : le bon visa s'obtient avant le départ, au consulat."],
  ["erreur", "Faire faire trop tôt les pièces qui ont une durée de validité courte, comme le casier judiciaire ou l'examen médical."],
  ["erreur", "Déposer un dossier où les dates, les noms ou les montants ne sont pas les mêmes d'une pièce à l'autre."],
  ["arnaque", "Quelqu'un qui promet un visa, un emploi ou une bourse contre de l'argent : la décision appartient au consulat, à l'employeur ou à l'école, jamais à un intermédiaire."],
  ["arnaque", "Une offre d'emploi qui demande de payer pour être embauché : c'est l'employeur qui lance et qui paie la procédure de recrutement."],
  ["arnaque", "Un logement à réserver en versant une caution sans visite et sans contrat écrit."],
  ["arnaque", "Un faux site qui imite celui d'une ambassade ou d'un centre de visas : vérifiez l'adresse, et passez par le lien donné par la source officielle."],
];
for (const [type, texte] of PARTOUT) gardes.push({ type, destination: null, projets: [], texte, livre: "Synthèse des guides" });

gardes.forEach((g, i) => (g.ordre = i + 1));
const compte = {};
for (const g of gardes) compte[`${g.destination ?? "partout"} ${g.type}`] = (compte[`${g.destination ?? "partout"} ${g.type}`] ?? 0) + 1;

await writeFile(new URL("recherche/SAVOIR.json", RACINE), JSON.stringify({ savoir: gardes }, null, 1));
await writeFile(
  new URL("recherche/SAVOIR-RELECTURE.txt", RACINE),
  gardes.map((g) => `${String(g.ordre).padStart(3, "0")} ${g.destination ?? "--"} ${g.type.slice(0, 3)} ${g.projets.map((p) => p[0]).join("") || "*"} | ${g.texte}`).join("\n"),
);
const raisons = {};
for (const e of ecartes) raisons[e.raison] = (raisons[e.raison] ?? 0) + 1;
console.log(`${gardes.length} phrases gardées, ${ecartes.length} écartées`, JSON.stringify(raisons));
console.log(JSON.stringify(compte));

// Le fichier à verser est posé seul dans un dossier public au nom impossible à deviner (un nom neuf à chaque fois), le temps
// d'une mise en ligne : la base vient le lire elle-même (tv_savoir_importer), puis le dossier est supprimé et le site remis
// en ligne. Rien à changer dans .vercelignore, et les autres fichiers d'import (public/semences-…) restent hors ligne.
if (process.argv.includes("--semence")) {
  const alea = randomBytes(16).toString("hex");
  const dossier = new URL(`public/depot-savoir-${alea}/`, RACINE);
  await mkdir(dossier, { recursive: true });
  const json = JSON.stringify({ savoir: gardes.map(({ type, destination, projets, texte, livre, ordre }) => ({ type, destination, projets, texte, livre, ordre })) });
  const empreinte = createHash("md5").update(json, "utf8").digest("hex");
  await writeFile(new URL("SAVOIR.json", dossier), json);
  await writeFile(new URL("recherche/ENVOI-SAVOIR.json", RACINE), JSON.stringify({ dossier: `depot-savoir-${alea}`, fichier: "SAVOIR.json", empreinte, octets: Buffer.byteLength(json, "utf8"), phrases: gardes.length }, null, 1));
  console.log(`fichier à verser écrit : public/depot-savoir-…/SAVOIR.json, ${Math.round(json.length / 1024)} Ko, empreinte ${empreinte}`);
}
