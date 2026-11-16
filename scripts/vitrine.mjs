// La vitrine des destinations (pages publiques /destinations) : contrôle, photos, fichier à verser.
//   node scripts/vitrine.mjs              → contrôle recherche/vitrine/*.json, prépare les photos dans public/destinations/,
//                                           écrit recherche/RAPPORT-VITRINE.md (à relire)
//   node scripts/vitrine.mjs --semence    → écrit en plus public/depot-vitrine-<nom neuf>/VITRINES.json et son empreinte dans
//                                           recherche/ENVOI-VITRINES.json (import côté base par tv_vitrine_importer)
// Règles (les mêmes que pour les parcours) : un chiffre sans source officielle est retiré, une opportunité sans source est retirée,
// une photo sans licence libre (CC0, domaine public, CC BY, CC BY-SA) n'est pas prise. Rien n'est inventé ni arrondi.

import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const RACINE = new URL("../", import.meta.url);
const DOSSIER = new URL("recherche/vitrine/", RACINE);
const PHOTOS = new URL("public/destinations/", RACINE);
const TYPES = ["travail", "etudes", "bourse", "apres_etudes", "langue", "voyage"];
const UNITES = ["mois", "an", "heure", "semaine", "jour", "total", "annees", "mois_duree"];
const LICENCES = /^(cc0|cc[- ]?0|domaine public|public domain|pd|cc[- ]by(?:[- ]sa)?[- ]?(?:[1-4]\.0|2\.5)?(?: [a-z]{2,})?)$/i;
const UA = "SmartTravel/1.0 (https://travel.smartbookcm.com; vitrine des destinations)";
const PREPOSITIONS = { CA: "au", DE: "en", FR: "en", BE: "en", LU: "au", IT: "en", GB: "au", AU: "en", TR: "en", CN: "en", PT: "au", ES: "en", CH: "en", NL: "aux", PL: "en", IE: "en", RU: "en", MA: "au", AE: "aux", JP: "au" };

const texte = (v, max = 600) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const liste = (v) => (Array.isArray(v) ? v : []);
const lien = (v) => (typeof v === "string" && /^https:\/\/[^\s<>"']+$/i.test(v.trim()) ? v.trim() : "");
const nombre = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const echapper = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Mots qui promettent : refusés partout dans la vitrine (le visa reste la décision du consulat).
const PROMESSES = /\b(garanti\w*|assur[ée]e?s? d'obtenir|100 ?%|facile(ment)? (?:obtenu|d'obtenir)|sans refus|visa facile|accept[ée]e?s? automatiquement)\b/i;

function propre(code, d, alertes) {
  const verifie = /^\d{4}-\d{2}-\d{2}$/.test(texte(d.verifie_le)) ? d.verifie_le : null;
  if (!verifie) alertes.push("date de vérification absente");
  const promesse = (t, ou) => {
    if (PROMESSES.test(t)) {
      alertes.push(`${ou} : promesse retirée (« ${t.slice(0, 80)} »)`);
      return "";
    }
    return t;
  };
  const accroche = promesse(texte(d.accroche, 240), "accroche");
  if (/\d/.test(accroche)) alertes.push("accroche : contient un chiffre (à éviter)");
  const atouts = liste(d.atouts)
    .map((a, i) => ({ titre: texte(a?.titre, 80), texte: promesse(texte(a?.texte, 400), `atout ${i + 1}`), source: lien(a?.source) }))
    .filter((a) => a.titre && a.texte);
  atouts.forEach((a) => /\d/.test(a.texte) && !a.source && alertes.push(`atout « ${a.titre} » : chiffre sans source`));
  const opportunites = liste(d.opportunites)
    .map((o, i) => {
      const source = lien(o?.source);
      if (!source) {
        alertes.push(`opportunité ${i + 1} « ${texte(o?.titre, 60)} » : sans source officielle, retirée`);
        return null;
      }
      const c = o?.chiffre && typeof o.chiffre === "object" ? o.chiffre : null;
      let chiffre = null;
      if (c) {
        const valeur = nombre(c.valeur);
        if (valeur === null || !texte(c.libelle) || !UNITES.includes(texte(c.unite))) alertes.push(`opportunité « ${texte(o?.titre, 60)} » : chiffre incomplet, retiré`);
        else chiffre = { valeur, devise: texte(c.devise, 3).toUpperCase(), unite: texte(c.unite), libelle: texte(c.libelle, 80) };
      }
      return { type: TYPES.includes(o?.type) ? o.type : "travail", titre: texte(o?.titre, 90), texte: promesse(texte(o?.texte, 600), `opportunité ${i + 1}`), chiffre, source };
    })
    .filter((o) => o && o.titre && o.texte);
  if (opportunites.length < 3) alertes.push(`seulement ${opportunites.length} opportunité(s)`);
  const metiers = liste(d.metiers_recherches)
    .map((m) => ({ nom: texte(m?.nom, 60), source: lien(m?.source) }))
    .filter((m) => m.nom && m.source);
  const bourses = liste(d.bourses)
    .map((b) => ({ nom: texte(b?.nom, 120), organisme: texte(b?.organisme, 120), niveaux: liste(b?.niveaux).map((n) => texte(n, 20)).filter(Boolean), couvre: texte(b?.couvre, 400), periode: texte(b?.periode, 200), url: lien(b?.url) }))
    .filter((b) => b.nom && b.url);
  const prudence = liste(d.prudence).map((p) => texte(p, 500)).filter(Boolean);
  // Une porte fermée ou un danger réel s'annonce en haut de la page : texte « alerte » du fichier, sinon la mise en garde qui le dit.
  const alerte = texte(d.alerte, 400) || prudence.find((p) => /^(porte ferm[ée]e|visas? (longs? )?ferm[ée]s|ferm[ée]|suspendu)/i.test(p)) || "";
  if (alerte) alertes.push(`(info) bandeau d'avertissement : ${alerte.slice(0, 90)}`);
  return {
    ville_phare: texte(d.ville_phare, 60),
    alerte,
    accroche,
    atouts,
    opportunites,
    metiers_recherches: metiers,
    bourses,
    prudence,
    verifie_le: verifie,
  };
}

/** Télécharge une photo de Wikimedia Commons (version réduite d'abord : plus légère) et prépare ses trois formats. */
async function preparerPhoto(code, n, p, nom, alertes, deja) {
  const fichier = lien(p?.fichier);
  const licence = texte(p?.licence, 60);
  if (!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(fichier)) {
    alertes.push(`photo ${n} : pas une adresse de Wikimedia Commons, écartée`);
    return null;
  }
  if (!LICENCES.test(licence)) {
    alertes.push(`photo ${n} : licence « ${licence || "absente"} » non libre, écartée`);
    return null;
  }
  const c = code.toLowerCase();
  const sortie = { grande: new URL(`${c}-${n}.webp`, PHOTOS), petite: new URL(`${c}-${n}-800.webp`, PHOTOS), og: new URL(`${c}-og.jpg`, PHOTOS) };
  let tampon = null;
  if (deja?.[fichier] && existsSync(sortie.grande) && existsSync(sortie.petite)) {
    tampon = null; // déjà préparée lors d'un passage précédent
  } else {
    // https://upload.wikimedia.org/wikipedia/commons/a/ab/Nom.jpg → …/commons/thumb/a/ab/Nom.jpg/1920px-Nom.jpg
    const m = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+)$/.exec(fichier);
    const essais = m && /\.(jpe?g|png|webp|tiff?)$/i.test(m[4]) ? [`${m[1]}/thumb/${m[2]}/${m[3]}/${m[4]}/1920px-${m[4]}`, fichier] : [fichier];
    for (const adresse of essais) {
      const r = await fetch(adresse, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
      if (r?.ok && /^image\//.test(r.headers.get("content-type") ?? "")) {
        tampon = Buffer.from(await r.arrayBuffer());
        break;
      }
    }
    if (!tampon) {
      alertes.push(`photo ${n} : téléchargement impossible (${fichier.slice(0, 90)})`);
      return null;
    }
    const image = sharp(tampon, { failOn: "none" }).rotate();
    const info = await image.metadata();
    if ((info.width ?? 0) < 1200) alertes.push(`photo ${n} : seulement ${info.width} pixels de large`);
    await image.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 72 }).toFile(fileURLToPath(sortie.grande));
    await image.clone().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 66 }).toFile(fileURLToPath(sortie.petite));
    if (n === 1) {
      // Image d'aperçu des liens partagés (WhatsApp, Facebook) : 1 200 × 630, nuit verte, titre en blanc.
      const titre = `Partir ${PREPOSITIONS[code] ?? "en"} ${nom}`;
      const calque = Buffer.from(
        `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="#040a07" stop-opacity="0"/><stop offset="0.62" stop-color="#040a07" stop-opacity="0.55"/><stop offset="1" stop-color="#040a07" stop-opacity="0.96"/></linearGradient></defs>` +
          `<rect width="1200" height="630" fill="url(#g)"/><rect x="60" y="430" width="10" height="120" rx="5" fill="#3fe08e"/>` +
          `<text x="92" y="500" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="700" fill="#ffffff">${echapper(titre)}</text>` +
          `<text x="94" y="548" font-family="Segoe UI, Arial, sans-serif" font-size="32" fill="#cfe9da">Smart TRAVEL · les vraies démarches, les opportunités réelles</text></svg>`,
      );
      await image.clone().resize(1200, 630, { fit: "cover", position: "attention" }).composite([{ input: calque }]).jpeg({ quality: 80, mozjpeg: true }).toFile(fileURLToPath(sortie.og));
    }
  }
  const meta = await sharp(await readFile(sortie.grande)).metadata();
  return {
    src: `/destinations/${c}-${n}.webp`,
    src_petit: `/destinations/${c}-${n}-800.webp`,
    largeur: meta.width,
    hauteur: meta.height,
    og: n === 1 && existsSync(sortie.og) ? `/destinations/${c}-og.jpg` : "",
    auteur: texte(p?.auteur, 160),
    licence,
    page: lien(p?.page),
    description: texte(p?.description, 200),
    fichier,
  };
}

await mkdir(PHOTOS, { recursive: true });
const registre = new URL("recherche/vitrine/.photos.json", RACINE);
const deja = existsSync(registre) ? JSON.parse(await readFile(registre, "utf8")) : {};
const fichiers = (await readdir(DOSSIER)).filter((f) => /^[A-Z]{2}\.json$/.test(f)).sort();
const vitrines = [];
const rapport = [`# Rapport de la vitrine`, ``, `Fait le ${new Date().toISOString().slice(0, 16).replace("T", " ")}.`, ``];
for (const f of fichiers) {
  const code = f.slice(0, 2);
  const alertes = [];
  try {
    const d = JSON.parse(await readFile(new URL(f, DOSSIER), "utf8"));
    if (texte(d.code).toUpperCase() !== code) throw new Error(`le code du fichier (${texte(d.code)}) ne correspond pas`);
    const contenu = propre(code, d, alertes);
    const photos = [];
    for (const p of liste(d.photos).slice(0, 3)) {
      const photo = await preparerPhoto(code, photos.length + 1, p, texte(d.nom, 60) || code, alertes, deja);
      if (photo) {
        deja[photo.fichier] = { code, quand: new Date().toISOString().slice(0, 10) };
        delete photo.fichier;
        photos.push(photo);
      }
      if (photos.length === 2) break;
    }
    if (!photos.length) alertes.push("AUCUNE photo retenue");
    contenu.photos = photos;
    vitrines.push({ code, contenu });
    const bilan = `${contenu.atouts.length} atouts, ${contenu.opportunites.length} opportunités (${contenu.opportunites.filter((o) => o.chiffre).length} avec chiffre), ${contenu.metiers_recherches.length} métiers, ${contenu.bourses.length} bourses, ${contenu.prudence.length} mises en garde, ${photos.length} photo(s)`;
    console.log(`${code} : ${bilan}${alertes.length ? `, ${alertes.length} remarque(s)` : ""}`);
    rapport.push(`## ${code}`, ``, `${bilan}.`, ``, ...alertes.map((a) => `- ${a}`), ``);
  } catch (e) {
    console.log(`${code} : ÉCHEC ${e.message}`);
    rapport.push(`## ${code}`, ``, `ÉCHEC : ${e.message}`, ``);
  }
}
await writeFile(registre, JSON.stringify(deja, null, 1));
await writeFile(new URL("recherche/RAPPORT-VITRINE.md", RACINE), rapport.join("\n"));

if (process.argv.includes("--semence")) {
  const alea = randomBytes(16).toString("hex");
  const dossier = new URL(`public/depot-vitrine-${alea}/`, RACINE);
  await mkdir(dossier, { recursive: true });
  const json = JSON.stringify({ vitrines });
  const empreinte = createHash("md5").update(json, "utf8").digest("hex");
  await writeFile(new URL("VITRINES.json", dossier), json);
  await writeFile(new URL("recherche/ENVOI-VITRINES.json", RACINE), JSON.stringify({ dossier: `depot-vitrine-${alea}`, fichier: "VITRINES.json", empreinte, octets: Buffer.byteLength(json, "utf8"), vitrines: vitrines.length }, null, 1));
  console.log(`fichier à verser écrit : public/depot-vitrine-…/VITRINES.json, ${Math.round(json.length / 1024)} Ko, empreinte ${empreinte}`);
}
