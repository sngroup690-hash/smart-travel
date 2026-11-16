// Séries, chaînes et vidéos du jeu de langues : composition du catalogue et contrôle des liens.
//   node scripts/langues-ressources.mjs --composer <dossier des relevés>   lit les relevés (catalogue-*.json), ouvre chaque
//        adresse depuis ce poste, ne garde que celles qui répondent, écrit data/langues/jeu/ressources.json
//   node scripts/langues-ressources.mjs --verifier                         rouvre chaque adresse du catalogue en place
//        (à relancer de temps en temps : un lien mort se voit tout de suite ; sortie 1 s'il y en a un)
// Seules des sources officielles entrent ici (site de l'éditeur ou sa chaîne officielle). Rien n'est copié :
// le jeu ne garde qu'un titre, une adresse et une activité à faire en regardant.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RACINE = new URL("../", import.meta.url);
const SORTIE = new URL("data/langues/jeu/ressources.json", RACINE);
const BILAN = new URL("data/langues/jeu/RESSOURCES-CONTROLE.md", RACINE);
const THEMES = JSON.parse(readFileSync(new URL("data/langues/jeu/themes.json", RACINE), "utf8"));
const CODES_THEMES = [...THEMES.gouts, ...THEMES.situations].map((t) => t.code);
const LANGUES = THEMES.langues.map((l) => l.code);
const NIVEAUX = ["A1", "A2", "B1", "B2", "C1"];
const GENRES = ["serie", "chaine", "emission", "cours_video", "podcast_video"];
// L'activité proposée dépend de ce qu'on regarde (voir lib/travel/langues/jeu/ressources.ts).
const ACTIVITES = { serie: "PARI", chaine: "BINGO", emission: "TROIS_MOTS", cours_video: "ACTEUR", podcast_video: "TROIS_MOTS" };
const NAVIGATEUR = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
  Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
  Cookie: "CONSENT=YES+1; SOCS=CAI",
};

/** Pages qui refusent les robots, ouvertes et lues dans un vrai navigateur depuis Douala (adresse : date). */
const VUES_AU_NAVIGATEUR = {
  "https://www.goethe.de/prj/mwd/fr/index.html": "2026-11-16",
  "https://www.goethe.de/prj/mwd/fr/deu/ewd.html": "2026-11-16",
  "https://www.goethe.de/prj/mwd/fr/idl/vlo.html": "2026-11-16",
};

const [mode, dossier] = process.argv.slice(2);
if (!["--composer", "--verifier"].includes(mode) || (mode === "--composer" && !dossier)) {
  console.error("usage : node scripts/langues-ressources.mjs --composer <dossier des relevés> | --verifier");
  process.exit(2);
}

function nomCourt(texte) {
  return texte
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function ouvrir(url, essai = 1) {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 25000);
  try {
    const r = await fetch(url, { headers: NAVIGATEUR, redirect: "follow", signal: controle.signal });
    const texte = r.ok ? await r.text() : "";
    return { code: r.status, texte, adresse: r.url };
  } catch (e) {
    if (essai < 3) {
      await new Promise((ok) => setTimeout(ok, 1500 * essai));
      return ouvrir(url, essai + 1);
    }
    return { code: 0, texte: "", adresse: url, erreur: String(e?.cause?.code ?? e?.name ?? e) };
  } finally {
    clearTimeout(minuteur);
  }
}

/** Dit si une adresse répond vraiment. YouTube : la liste ou la vidéo doit exister, la chaîne doit s'afficher. */
async function controler(url) {
  let adresse;
  try {
    adresse = new URL(url);
  } catch {
    return { ok: false, detail: "adresse illisible" };
  }
  if (adresse.protocol !== "https:") return { ok: false, detail: "adresse non sécurisée" };
  const youtube = /(^|\.)youtube\.com$/.test(adresse.hostname) || adresse.hostname === "youtu.be";
  if (youtube && (adresse.pathname === "/playlist" || adresse.pathname === "/watch" || adresse.hostname === "youtu.be")) {
    const r = await ouvrir(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (r.code !== 200) return { ok: false, detail: `YouTube ne connaît pas cette liste ou cette vidéo (${r.code || r.erreur})` };
    try {
      return { ok: true, detail: `YouTube : « ${JSON.parse(r.texte).title} »` };
    } catch {
      return { ok: false, detail: "réponse de YouTube illisible" };
    }
  }
  const r = await ouvrir(url);
  if (youtube) {
    if (r.code !== 200) return { ok: false, detail: `chaîne YouTube : réponse ${r.code || r.erreur}` };
    if (/consent\.(youtube|google)\.com/.test(r.adresse)) return { ok: false, detail: "page de consentement : chaîne non vérifiée" };
    const titre = r.texte.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
    return titre && /"channelId"|"externalId"/.test(r.texte) ? { ok: true, detail: `chaîne YouTube : « ${titre} »` } : { ok: false, detail: "page sans chaîne" };
  }
  if (r.code === 200) {
    const titre = r.texte.match(/<title[^>]*>([^<]{1,120})/i)?.[1]?.replace(/\s+/g, " ").trim() ?? "";
    if (/page (not found|introuvable)|erreur 404|404 not found/i.test(titre)) return { ok: false, detail: `page d'erreur : « ${titre} »` };
    return { ok: true, detail: `page : « ${titre.slice(0, 80)} »` };
  }
  // Quelques sites refusent les robots (réponse 403) mais s'ouvrent dans un vrai navigateur : ils ne sont gardés que
  // s'ils figurent dans la liste ci-dessous, avec la date où la page a été ouverte et lue à la main.
  if (r.code === 403 && VUES_AU_NAVIGATEUR[url]) return { ok: true, detail: `refuse les robots ; ouverte dans un navigateur le ${VUES_AU_NAVIGATEUR[url]}` };
  return { ok: false, detail: `réponse ${r.code || r.erreur}` };
}

async function parLots(liste, taille, travail) {
  const sortie = [];
  for (let i = 0; i < liste.length; i += taille) sortie.push(...(await Promise.all(liste.slice(i, i + taille).map(travail))));
  return sortie;
}

const aujourdhui = new Date().toISOString().slice(0, 10);

if (mode === "--verifier") {
  const catalogue = JSON.parse(readFileSync(SORTIE, "utf8"));
  const bilans = await parLots(catalogue.ressources, 6, async (r) => ({ r, ...(await controler(r.url)) }));
  const morts = bilans.filter((b) => !b.ok);
  for (const b of bilans) console.log(`${b.ok ? "OK   " : "MORT "} ${b.r.id} — ${b.detail}`);
  console.log(`\n${bilans.length - morts.length} liens répondent sur ${bilans.length}.`);
  process.exit(morts.length ? 1 : 0);
}

// ---------------------------------------------------------------- Composer
const fichiers = readdirSync(dossier).filter((f) => /^catalogue-.*\.json$/.test(f)).sort();
if (!fichiers.length) throw new Error(`aucun relevé (catalogue-*.json) dans ${dossier}`);
const releves = fichiers.flatMap((f) => JSON.parse(readFileSync(join(dossier, f), "utf8")).map((r) => ({ ...r, releve: f })));
// Le catalogue en place garde ses retouches faites à la main (phrase « pourquoi », activité, thèmes, niveaux).
const enPlace = existsSync(SORTIE) ? new Map(JSON.parse(readFileSync(SORTIE, "utf8")).ressources.map((r) => [r.id, r])) : new Map();

const ecartes = [];
const candidates = [];
const vus = new Set();
for (const r of releves) {
  const refus = (raison) => ecartes.push({ titre: r.titre ?? "(sans titre)", langue: r.langue, url: r.url, raison });
  if (!LANGUES.includes(r.langue)) { refus("langue hors du jeu"); continue; }
  if (!r.titre || !r.url || !r.editeur) { refus("fiche incomplète"); continue; }
  if (!GENRES.includes(r.genre)) { refus(`genre inconnu : ${r.genre}`); continue; }
  const niveaux = (r.niveaux ?? []).filter((n) => NIVEAUX.includes(n));
  const themes = (r.themes ?? []).filter((t) => CODES_THEMES.includes(t));
  if (!niveaux.length || !themes.length) { refus("sans niveau ou sans thème reconnu"); continue; }
  const id = `${r.langue}-${nomCourt(r.titre)}`.slice(0, 60).replace(/-+$/, "");
  if (vus.has(id) || vus.has(r.url)) { refus("doublon"); continue; }
  vus.add(id);
  vus.add(r.url);
  candidates.push({ id, langue: r.langue, titre: r.titre.trim(), editeur: r.editeur.trim(), genre: r.genre, url: r.url.trim(), niveaux, themes, pourquoi: (r.pourquoi ?? "").trim(), activite: ACTIVITES[r.genre] });
}

const bilans = await parLots(candidates, 6, async (c) => ({ c, ...(await controler(c.url)) }));
const gardees = [];
for (const b of bilans) {
  console.log(`${b.ok ? "OK   " : "ÉCART"} ${b.c.id} — ${b.detail}`);
  if (!b.ok) {
    ecartes.push({ titre: b.c.titre, langue: b.c.langue, url: b.c.url, raison: b.detail });
    continue;
  }
  const retouche = enPlace.get(b.c.id);
  gardees.push({ ...b.c, ...(retouche ? { pourquoi: retouche.pourquoi, activite: retouche.activite, themes: retouche.themes, niveaux: retouche.niveaux, titre: retouche.titre, editeur: retouche.editeur } : {}), verifieLe: aujourdhui });
}
gardees.sort((a, b) => a.langue.localeCompare(b.langue) || NIVEAUX.indexOf(a.niveaux[0]) - NIVEAUX.indexOf(b.niveaux[0]) || a.titre.localeCompare(b.titre));

writeFileSync(SORTIE, `${JSON.stringify({ verifieLe: aujourdhui, ressources: gardees }, null, 2)}\n`);
const parLangue = (l) => gardees.filter((r) => r.langue === l).length;
writeFileSync(
  BILAN,
  [
    "# Séries et vidéos du jeu de langues : contrôle des liens",
    "",
    `Contrôle du ${aujourdhui}, fait depuis le poste de Douala : chaque adresse a été ouverte ; seules celles qui répondent sont gardées.`,
    "",
    `Gardées : ${gardees.length} (${LANGUES.map((l) => `${l} ${parLangue(l)}`).join(", ")}). Écartées : ${ecartes.length}.`,
    "",
    "## Écartées",
    ...(ecartes.length ? ecartes.map((e) => `- [${e.langue}] ${e.titre} — ${e.raison} — ${e.url}`) : ["- aucune"]),
    "",
    "Pour recontrôler plus tard : `node scripts/langues-ressources.mjs --verifier`.",
    "",
  ].join("\n"),
);
console.log(`\n${gardees.length} ressources gardées (${LANGUES.map((l) => `${l} ${parLangue(l)}`).join(", ")}), ${ecartes.length} écartées. Bilan : data/langues/jeu/RESSOURCES-CONTROLE.md`);
