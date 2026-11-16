// Essai à l'écran du jeu de langues (« Apprendre en jouant »), SANS compte : Edge sans fenêtre, format téléphone.
//   node scripts/langues-regard-jeu.mjs <adresse du site> <dossier des captures> [langue : de, en, fr ou it]
// Même principe que scripts/regard-langues.mjs : une session de démonstration est posée dans le navigateur d'essai,
// et les appels à la base sont interceptés puis rendus par une copie locale des règles de
// supabase/migrations/009_tv_langues_jeu.sql. Le robot joue pour de bon : il lit l'écran et répond avec le lexique.
// Ce que cet essai prouve : les écrans (questionnaire, cinq mini-jeux, fin de mission, vidéos, passeport, limite du jour).
// Ce qu'il ne prouve pas : la base elle-même, contrôlée à part en SQL avec un compte simulé puis annulé.
// Le profil d'Edge est créé sur E: et supprimé à la fin ; les captures vont de préférence sur E: aussi.

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [site, dossier, langueVoulue = "de"] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/langues-regard-jeu.mjs <adresse du site> <dossier des captures> [langue]");
mkdirSync(dossier, { recursive: true });
const RACINE = new URL("../", import.meta.url);
const lire = (chemin) => JSON.parse(readFileSync(new URL(chemin, RACINE), "utf8"));

// ---------------------------------------------------------------- Le lexique, pour que le robot sache répondre
const NOMS_LANGUES = { de: "Allemand", en: "Anglais", fr: "Français", it: "Italien" };
const DESTINATIONS = { de: "DE", en: "GB", fr: "FR", it: "IT" };
const ARTICLES = {
  de: /^(der|die|das) /i,
  en: /^(to|the|an|a) /i,
  fr: /^(le |la |les |l['’]|un |une |des |se |s['’])/i,
  it: /^(il |lo |la |i |gli |le |l['’]|un |una |uno |un['’])/i,
};
const brut = lire(`data/langues/jeu/lexique-${langueVoulue}.json`);
const MOTS = [];
const DIALOGUES = [];
const AFFIRMATIONS = [];
for (const contenu of Object.values(brut.themes)) {
  for (const m of contenu.mots) MOTS.push({ mot: m[1], sens: m[2], phrase: m[3], phraseSens: m[4] });
  for (const d of contenu.dialogues) DIALOGUES.push({ titre: d.titre, bonne: d.bonne[0] });
  for (const a of contenu.affirmations) AFFIRMATIONS.push({ texte: a[1], vrai: a[2] === "V" });
}
const coeurDe = (mot) => mot.replace(ARTICLES[langueVoulue], "");
const articleDe = (mot) => (mot.match(ARTICLES[langueVoulue])?.[0] ?? "").trim().toLowerCase();
function jetons(phrase) {
  const sortie = [];
  for (const j of phrase.trim().split(/\s+/).filter(Boolean)) {
    if (sortie.length && (/^[?!:;»…]+$/.test(j) || sortie.at(-1) === "«")) sortie[sortie.length - 1] += `\u00a0${j}`;
    else sortie.push(j);
  }
  return sortie;
}

// ---------------------------------------------------------------- Copie locale des règles de la base
const UTILISATEUR = randomUUID();
const jourDe = (decalage = 0) => new Date(Date.now() + 3600000 + decalage * 86400000).toISOString().slice(0, 10);
const base = {
  complet: true,
  jour: jourDe(),
  gouts: null,
  joueur: { miles: 0, serie: 0, record: 0, dernierJour: null, jokers: 1, missions: 0, parfaites: 0, videos: 0, objectifs: 0 },
  missions: [],
  videos: [],
  mots: new Map(),
  tampons: [],
  genres: new Set(),
};
const objectifDe = (minutes) => (minutes >= 15 ? 7 : minutes >= 10 ? 5 : 3);
const ecart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function etatDe() {
  const j = base.joueur;
  const vivant = j.dernierJour && (ecart(j.dernierJour, base.jour) <= 1 || (ecart(j.dernierJour, base.jour) === 2 && j.jokers > 0));
  return {
    profil: true,
    complet: base.complet,
    destination: DESTINATIONS[langueVoulue],
    projet: "ETUDES",
    jour: base.jour,
    gouts: base.gouts,
    objectif: base.gouts ? objectifDe(base.gouts.minutes) : 0,
    miles: j.miles,
    serie: vivant ? j.serie : 0,
    joueAujourdhui: j.dernierJour === base.jour,
    jokerEnJeu: Boolean(j.dernierJour) && ecart(j.dernierJour, base.jour) === 2 && j.jokers > 0,
    record: j.record,
    jokers: j.jokers,
    missions: j.missions,
    parfaites: j.parfaites,
    videos: j.videos,
    objectifs: j.objectifs,
    quotaMissions: base.complet ? null : 1,
    quotaVideos: base.complet ? null : 1,
    aujourdhui: { missions: base.missions.filter((m) => m.jour === base.jour).map(({ jour, ...m }) => m), videos: base.videos.filter((v) => v.jour === base.jour).map((v) => v.ressource) },
    semaine: Array.from({ length: 7 }, (_, n) => {
      const jour = new Date(Date.parse(base.jour) - (6 - n) * 86400000).toISOString().slice(0, 10);
      return { jour, missions: base.missions.filter((m) => m.jour === jour).length, videos: base.videos.filter((v) => v.jour === jour).length };
    }),
    mots: [...base.mots.entries()].filter(([cle]) => cle.startsWith(`${base.gouts?.langue}/`)).map(([cle, m]) => ({ cle, ...m })),
    videosVues: [...new Set(base.videos.map((v) => v.ressource))],
    tampons: base.tampons,
  };
}

function pointer() {
  const j = base.joueur;
  if (j.dernierJour === base.jour) return { premiere: false, prime: 0, jokerUtilise: false, jokerGagne: false };
  const e = j.dernierJour ? ecart(j.dernierJour, base.jour) : 99;
  let utilise = false;
  if (e === 1) j.serie += 1;
  else if (e === 2 && j.jokers > 0) {
    j.serie += 1;
    j.jokers -= 1;
    utilise = true;
  } else j.serie = 1;
  let gagne = false;
  if (j.serie % 7 === 0 && j.jokers < 2) {
    j.jokers += 1;
    gagne = true;
  }
  const prime = 5 * Math.min(j.serie, 7);
  j.record = Math.max(j.record, j.serie);
  j.dernierJour = base.jour;
  j.miles += prime;
  return { premiere: true, prime, jokerUtilise: utilise, jokerGagne: gagne };
}

function tamponner(genre, justes) {
  const j = base.joueur;
  const connus = [...base.mots.entries()].filter(([cle, m]) => cle.includes("/m/") && m.boite >= 3).length;
  const merites = [
    [j.missions >= 1, "DECOLLAGE"], [j.serie >= 3, "SERIE_3"], [j.serie >= 7, "SERIE_7"], [j.serie >= 14, "SERIE_14"], [j.serie >= 30, "SERIE_30"],
    [j.parfaites >= 5, "SANS_FAUTE_5"], [j.parfaites >= 25, "SANS_FAUTE_25"], [connus >= 25, "MOTS_25"], [connus >= 100, "MOTS_100"], [connus >= 250, "MOTS_250"],
    [base.genres.size >= 5, "TOUCHE_A_TOUT"], [genre === "CHRONO" && justes >= 12, "ECLAIR"], [j.videos >= 1, "SPECTATEUR"], [j.videos >= 10, "CINEPHILE"],
    [j.objectifs >= 1, "JOURNEE_PLEINE"], [j.objectifs >= 7, "SEMAINE_PLEINE"], [j.miles >= 1000, "MILLE_MILES"], [j.miles >= 5000, "GRAND_VOYAGEUR"],
  ];
  const nouveaux = merites.filter(([ok, code]) => ok && !base.tampons.some((t) => t.code === code)).map(([, code]) => code);
  for (const code of nouveaux) base.tampons.push({ code, gagneLe: new Date().toISOString() });
  return nouveaux;
}

const refus = (message, code = "42501") => ({ erreur: { code, message, details: null, hint: null } });
const vide = { justes: 0, total: 0, miles: 0, parfait: false, primeSerie: 0, primeObjectif: 0, premiereDuJour: false, jokerUtilise: false, jokerGagne: false, tampons: [] };

const regles = {
  tv_lg_jeu_etat: () => etatDe(),
  tv_lg_jeu_gouts: (p) => {
    base.gouts = { langue: p.p_langue, niveau: p.p_niveau, minutes: p.p_minutes, gouts: [...new Set(p.p_gouts)] };
    return etatDe();
  },
  tv_lg_jeu_valider: (p) => {
    if (!base.gouts) return refus("Choisissez d'abord votre langue et vos goûts.", "22023");
    const duJour = base.missions.filter((m) => m.jour === base.jour);
    if (duJour.some((m) => m.rang === p.p_rang)) return { ...vide, dejaFaite: true, etat: etatDe() };
    if (!base.complet && duJour.length >= 1) return refus("Vos missions gratuites du jour sont faites. Revenez demain, ou abonnez-vous pour jouer sans limite.");
    const total = p.p_resultats.length;
    const justes = p.p_resultats.filter((r) => r.juste === true).length;
    if (total < 1 || total > 40) return refus("Cette mission n'existe pas.", "22023");
    const parfait = justes === total && total >= 3;
    const miles = (p.p_genre === "CHRONO" ? 5 : 10) * justes + (parfait ? 15 : 0);
    const pointage = pointer();
    base.missions.push({ jour: base.jour, rang: p.p_rang, genre: p.p_genre, justes, total, miles });
    base.genres.add(p.p_genre);
    const parCle = new Map();
    for (const r of p.p_resultats) parCle.set(r.cle, (parCle.get(r.cle) ?? true) && r.juste === true);
    for (const [cle, juste] of parCle) {
      if (!/^(de|en|fr|it)\/[a-z]{2,12}\/[mdv]\/[a-z0-9-]{1,48}$/.test(cle) || !cle.startsWith(`${base.gouts.langue}/`)) continue;
      const m = base.mots.get(cle);
      if (!m) base.mots.set(cle, { boite: juste ? 2 : 1, justes: juste ? 1 : 0, fautes: juste ? 0 : 1, creeLe: base.jour, vuLe: base.jour });
      else base.mots.set(cle, { ...m, boite: !juste ? 1 : m.vuLe === base.jour ? m.boite : Math.min(m.boite + 1, 5), justes: m.justes + (juste ? 1 : 0), fautes: m.fautes + (juste ? 0 : 1), vuLe: base.jour });
    }
    const primeObjectif = duJour.length + 1 === objectifDe(base.gouts.minutes) ? 30 : 0;
    const j = base.joueur;
    j.miles += miles + primeObjectif;
    j.missions += 1;
    j.parfaites += parfait ? 1 : 0;
    j.objectifs += primeObjectif ? 1 : 0;
    const tampons = tamponner(p.p_genre, justes);
    return { dejaFaite: false, justes, total, miles, parfait, primeSerie: pointage.prime, primeObjectif, premiereDuJour: pointage.premiere, jokerUtilise: pointage.jokerUtilise, jokerGagne: pointage.jokerGagne, tampons, etat: etatDe() };
  },
  tv_lg_jeu_video: (p) => {
    const duJour = base.videos.filter((v) => v.jour === base.jour);
    if (duJour.some((v) => v.ressource === p.p_ressource)) return { ...vide, dejaFaite: true, etat: etatDe() };
    if (!base.complet && duJour.length >= 1) return refus("Votre activité vidéo gratuite du jour est faite. Revenez demain, ou abonnez-vous pour continuer.");
    const miles = duJour.length < 3 ? 20 : 0;
    const pointage = pointer();
    base.videos.push({ jour: base.jour, ressource: p.p_ressource });
    base.joueur.miles += miles;
    base.joueur.videos += 1;
    return { ...vide, dejaFaite: false, miles, primeSerie: pointage.prime, premiereDuJour: pointage.premiere, jokerUtilise: pointage.jokerUtilise, jokerGagne: pointage.jokerGagne, tampons: tamponner(null, 0), etat: etatDe() };
  },
  // L'accueil de l'académie (tests officiels) lit aussi son catalogue.
  tv_lg_catalogue: () => ({ profil: true, acces: base.complet ? "ESSAI" : "EXPIRE", destination: DESTINATIONS[langueVoulue], projet: "ETUDES", testLangue: "", entrainementJour: 10, examensApresEssai: 0, faitesAujourdhui: 0, epreuves: [] }),
};

const PROFIL = {
  user_id: UTILISATEUR, nom: "Essai", telephone: "+237600000000", projet: "ETUDES", pays_depart: "CM", ville_depart: "Douala", destination: DESTINATIONS[langueVoulue], diplome: "LICENCE", domaine: "Informatique",
  experience_ans: 3, langues: ["Français"], passeport: true, passeport_expire: null, situation: "CELIBATAIRE", enfants: 0, capital: 3000000, devise: "XAF", capital_eur: 4573, duree_sejour: null,
  essai_fin: new Date(Date.now() + 5 * 86400000).toISOString(), cree_le: new Date().toISOString(), maj_le: new Date().toISOString(),
};

function repondreALaBase(url, methode, corps) {
  const chemin = new URL(url).pathname;
  if (methode === "OPTIONS") return { code: 204, corps: "" };
  const rpc = chemin.match(/\/rest\/v1\/rpc\/(\w+)$/);
  if (rpc && regles[rpc[1]]) {
    const r = regles[rpc[1]](corps ? JSON.parse(corps) : {});
    return r && r.erreur ? { code: 400, corps: JSON.stringify(r.erreur) } : { code: 200, corps: JSON.stringify(r) };
  }
  if (chemin.endsWith("/rest/v1/tv_profils")) return { code: 200, corps: JSON.stringify([{ ...PROFIL, essai_fin: base.complet ? PROFIL.essai_fin : new Date(Date.now() - 86400000).toISOString() }]) };
  if (chemin.startsWith("/auth/v1/")) return { code: 200, corps: JSON.stringify(SESSION.user) };
  return { code: 200, corps: "[]" };
}

const base64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const expire = Math.floor(Date.now() / 1000) + 3600;
const SESSION = {
  access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: UTILISATEUR, role: "authenticated", aud: "authenticated", exp: expire, email: "essai@exemple.invalid" })}.simulation`,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expire,
  refresh_token: "simulation",
  user: { id: UTILISATEUR, aud: "authenticated", role: "authenticated", email: "essai@exemple.invalid", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
};

// ---------------------------------------------------------------- Edge sans fenêtre
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9300 + Math.floor(Math.random() * 400);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profil = mkdtempSync(join(dossierProfils, "profil-jeu-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];
const chemin = EDGE.find((c) => existsSync(c));
if (!chemin) throw new Error("Edge introuvable");
const edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--window-size=390,844", "about:blank"], { stdio: "ignore" });

const constats = [];
const erreursPage = [];
const noter = (ok, quoi) => {
  constats.push(`${ok ? "OK   " : "ÉCHEC"} ${quoi}`);
  console.log(constats.at(-1));
};

try {
  let cible;
  for (let i = 0; i < 40 && !cible; i++) {
    await attendre(500);
    try {
      cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((c) => c.type === "page");
    } catch {
      // Edge démarre encore.
    }
  }
  if (!cible) throw new Error("Edge ne répond pas");
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, echec) => {
    ws.onopen = ok;
    ws.onerror = echec;
  });
  let numero = 0;
  const attentes = new Map();
  const envoyer = (method, params = {}) => new Promise((ok) => {
    const id = ++numero;
    attentes.set(id, ok);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const appels = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && attentes.has(d.id)) {
      attentes.get(d.id)(d.result ?? d.error);
      attentes.delete(d.id);
    } else if (d.method === "Fetch.requestPaused") {
      const { requestId, request } = d.params;
      const r = repondreALaBase(request.url, request.method, request.postData);
      appels.push(`${request.method} ${new URL(request.url).pathname} → ${r.code}`);
      void envoyer("Fetch.fulfillRequest", {
        requestId,
        responseCode: r.code,
        responseHeaders: [
          { name: "Content-Type", value: "application/json; charset=utf-8" },
          { name: "Access-Control-Allow-Origin", value: "*" },
          { name: "Access-Control-Allow-Headers", value: "*" },
          { name: "Access-Control-Allow-Methods", value: "GET,POST,PATCH,DELETE,OPTIONS" },
        ],
        body: Buffer.from(r.corps, "utf8").toString("base64"),
      });
    } else if (d.method === "Runtime.exceptionThrown") {
      erreursPage.push(d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text ?? "erreur");
    } else if (d.method === "Log.entryAdded" && d.params.entry.level === "error") {
      erreursPage.push(`${d.params.entry.text} ${d.params.entry.url ?? ""}`);
    }
  };
  const evaluer = async (expression) => (await envoyer("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const texte = async () => String((await evaluer(`document.querySelector("main")?.innerText ?? document.body.innerText`)) ?? "").replace(/\u00a0/g, " ");
  const lireTexte = async (expression) => String((await evaluer(expression)) ?? "").replace(/\u00a0/g, " ");
  const capturer = async (nom, large = 390) => {
    await attendre(450);
    const hauteur = Math.min(7000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
    const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: large, height: hauteur, scale: 1 } });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const attendreQue = async (expression, quoi, ms = 25000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if ((await evaluer(expression)) === true) return true;
      await attendre(200);
    }
    noter(false, `attente dépassée : ${quoi}`);
    console.log(`      page : ${await evaluer("location.pathname")} | ${(await texte()).replace(/\s+/g, " ").slice(0, 300)}`);
    console.log(`      derniers appels : ${appels.slice(-5).join(" ; ")}`);
    await capturer(`attente-depassee-${constats.length}`);
    return false;
  };
  const voir = (morceau, ms) => attendreQue(`(document.querySelector("main")?.innerText ?? "").includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
  /** Touche, dans la page, le premier bouton ou lien actif dont le texte (ou l'étiquette) correspond. */
  const toucher = async (morceau, { exact = false, silencieux = false } = {}) => {
    const ok = await evaluer(`(() => {
      const propre = (t) => (t ?? "").replace(/\\s+/g, " ").trim();
      const voulu = ${JSON.stringify(morceau)};
      const e = [...document.querySelectorAll("main button, main a")].find((x) => !x.disabled && (${exact} ? (propre(x.innerText) === voulu || x.getAttribute("aria-label") === voulu) : (propre(x.innerText).includes(voulu) || (x.getAttribute("aria-label") ?? "").includes(voulu))));
      if (!e) return false; e.click(); return true; })()`);
    if (!ok && !silencieux) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(260);
    return ok;
  };
  const ouvrir = async (adresse) => {
    await envoyer("Page.navigate", { url: `${site}${adresse}` });
    await attendre(1200);
  };
  const largeurTenue = async (quoi, largeur) => {
    const debord = await evaluer(`document.documentElement.scrollWidth`);
    noter(debord <= largeur, `${quoi} : rien ne dépasse en largeur (${debord} points pour ${largeur})`);
  };

  // ---------------------------------------------------------------- Le robot joueur
  /** Joue la mission affichée, jusqu'à l'écran de fin. `faute` : une erreur volontaire, pour voir le retour. */
  async function jouerMission(nom, { faute = false, capture = true } = {}) {
    let genre = "";
    let fautesFaites = 0;
    let vues = 0;
    let decouvertes = 0;
    for (let tour = 0; tour < 400; tour++) {
      const t = await texte();
      if (/miles\n|Mission rejouée|mission gratuite du jour est faite/.test(t) && /vol du jour|Voir les formules/i.test(t) && !/Mission \d+ ·/.test(t)) break;
      if (t.includes("Découvrez avant de jouer")) {
        if (capture && decouvertes === 0) await capturer(`${nom}-decouverte`);
        decouvertes += 1;
        (await toucher("Mot suivant", { silencieux: true })) || (await toucher("Compris, je joue"));
        continue;
      }
      if (t.includes("Voir mes miles")) {
        if (capture) await capturer(`${nom}-chrono-bilan`);
        await toucher("Voir mes miles");
        await attendre(500);
        continue;
      }
      // Un retour est affiché : on passe à la suite.
      if (await toucher("Terminer", { exact: true, silencieux: true })) { await attendre(500); continue; }
      if ((await toucher("Mot suivant", { exact: true, silencieux: true })) || (await toucher("Phrase suivante", { exact: true, silencieux: true })) || (await toucher("Dialogue suivant", { exact: true, silencieux: true })) || (await toucher("Suivante", { exact: true, silencieux: true }))) continue;

      if (t.includes("Je suis prêt")) {
        genre = "CHRONO";
        if (capture) await capturer(`${nom}-chrono-depart`);
        await toucher("Je suis prêt");
        continue;
      }
      if (/der, die ou das \?|Que veut dire…/.test(t)) {
        genre = "CHRONO";
        const q = await lireTexte(`[...document.querySelectorAll("main p")].find((p) => p.className.includes("text-[26px]"))?.innerText ?? ""`);
        let reponse = "";
        if (q.startsWith("___ ")) reponse = articleDe(MOTS.find((m) => coeurDe(m.mot) === q.slice(4))?.mot ?? "");
        else reponse = MOTS.find((m) => m.mot === q)?.sens ?? "";
        if (capture && vues === 0) { await capturer(`${nom}-chrono`); vues = 1; }
        // Une faute volontaire de temps en temps : on doit voir la bonne réponse s'afficher.
        if (faute && fautesFaites < 1) {
          fautesFaites += 1;
          await evaluer(`(() => { const b = [...document.querySelectorAll('main [role="group"][aria-label="Réponses"] button')].find((x) => x.innerText.trim() !== ${JSON.stringify(reponse)}); b?.click(); })()`);
          await attendre(1000);
        } else {
          const ok = await evaluer(`(() => { const b = [...document.querySelectorAll('main [role="group"][aria-label="Réponses"] button')].find((x) => !x.disabled && x.innerText.trim() === ${JSON.stringify(reponse)}); if (!b) return false; b.click(); return true; })()`);
          if (!ok) await attendre(150);
          else await attendre(260);
        }
        continue;
      }
      if (t.includes("Situation\n")) {
        genre = "DIALOGUE";
        const d = DIALOGUES.find((x) => t.includes(x.titre));
        if (!d) { noter(false, `${nom} : dialogue inconnu à l'écran`); break; }
        if (capture && vues === 0) { await capturer(`${nom}-dialogue`); vues = 1; }
        if (faute && fautesFaites < 1) {
          fautesFaites += 1;
          await evaluer(`(() => { const b = [...document.querySelectorAll('main [role="group"][aria-label="Répliques proposées"] button')].find((x) => !x.innerText.includes(${JSON.stringify(d.bonne)})); b?.click(); })()`);
          await attendre(400);
          if (capture) await capturer(`${nom}-dialogue-faute`);
        } else await toucher(d.bonne);
        continue;
      }
      if (/Affirmation \d+ sur \d+/.test(t)) {
        genre = "VRAI_FAUX";
        const enonce = await lireTexte(`[...document.querySelectorAll("main p")].find((p) => p.className.includes("text-[20px]"))?.innerText ?? ""`);
        const a = AFFIRMATIONS.find((x) => x.texte === enonce);
        let vrai;
        if (a) vrai = a.vrai;
        else {
          const m = enonce.match(/^« (.+) » veut dire : (.+)\.$/s);
          vrai = Boolean(m && MOTS.some((x) => x.mot === m[1] && x.sens === m[2]));
        }
        if (capture && vues === 0) { await capturer(`${nom}-vrai-faux`); vues = 1; }
        const dit = faute && fautesFaites < 1 ? !vrai : vrai;
        if (dit !== vrai) fautesFaites += 1;
        await toucher(dit ? "Vrai" : "Faux", { exact: true });
        continue;
      }
      if (t.includes("Touchez les mots dans l'ordre") || (await evaluer(`Boolean(document.querySelector('main [aria-label="Mots à placer"]'))`))) {
        genre = "ORDRE";
        const idee = await lireTexte(`[...document.querySelectorAll("main p")].find((p) => p.className.includes("text-[20px]"))?.innerText ?? ""`);
        const m = MOTS.find((x) => x.phraseSens === idee);
        if (!m) { noter(false, `${nom} : phrase inconnue à l'écran (${idee})`); break; }
        if (capture && vues === 0) { await capturer(`${nom}-ordre`); vues = 1; }
        const morceaux = jetons(m.phrase);
        const ordre = faute && fautesFaites < 1 && morceaux.length > 2 ? [morceaux[1], morceaux[0], ...morceaux.slice(2)] : morceaux;
        // On vide la réponse en cours (deuxième essai), puis on pose les mots un à un.
        await evaluer(`(() => { for (let i = 0; i < 12; i++) { const b = document.querySelector('main [aria-label="Votre phrase"] button'); if (!b) break; b.click(); } })()`);
        await attendre(200);
        for (const mot of ordre) {
          await evaluer(`(() => { const b = [...document.querySelectorAll('main [aria-label="Mots à placer"] button')].find((x) => !x.disabled && x.innerText.replace(/\u00a0/g, " ") === ${JSON.stringify(mot.replace(/\u00a0/g, " "))}); b?.click(); })()`);
          await attendre(90);
        }
        if (ordre !== morceaux) {
          fautesFaites += 1;
          await toucher("Vérifier", { exact: true });
          if (capture) await capturer(`${nom}-ordre-presque`);
          continue;
        }
        await toucher("Vérifier", { exact: true });
        continue;
      }
      if (await evaluer(`Boolean(document.querySelector('main [role="group"][aria-label="Lettres"]'))`)) {
        genre = "MOT";
        const sens = await lireTexte(`[...document.querySelectorAll("main p")].find((p) => p.className.includes("text-[24px]"))?.innerText ?? ""`);
        const trou = await lireTexte(`document.querySelector("main p.rounded-champ")?.innerText ?? ""`);
        const m = MOTS.find((x) => x.sens === sens && (!trou || trou.replace("_____", coeurDe(x.mot)) === x.phrase)) ?? MOTS.find((x) => x.sens === sens);
        if (!m) { noter(false, `${nom} : mot inconnu à l'écran (${sens})`); break; }
        if (capture && vues === 0) { await capturer(`${nom}-mot`); vues = 1; }
        const lettres = coeurDe(m.mot).split("").filter((c) => /[A-Za-zÀ-ÖØ-öø-ÿŒœ]/.test(c)).map((c) => c.toLocaleLowerCase());
        if (faute && fautesFaites < 1) {
          fautesFaites += 1;
          await evaluer(`(() => { const b = [...document.querySelectorAll('main [aria-label="Lettres"] button')].find((x) => !x.disabled && x.innerText !== ${JSON.stringify(lettres[0])}); b?.click(); })()`);
          await attendre(350);
          if (capture) await capturer(`${nom}-mot-faute`);
        }
        for (const l of lettres) {
          await evaluer(`(() => { const b = [...document.querySelectorAll('main [aria-label="Lettres"] button')].find((x) => !x.disabled && x.innerText === ${JSON.stringify(l)}); b?.click(); })()`);
          await attendre(70);
        }
        await attendre(250);
        if (capture && vues === 1) { await capturer(`${nom}-mot-trouve`); vues = 2; }
        continue;
      }
      await attendre(250);
    }
    return genre;
  }

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Log.enable");
  await envoyer("Network.enable");
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  await ouvrir("/hors-ligne");
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);

  // 1. L'entrée du jeu sur l'accueil de l'académie : les tests officiels restent à leur place.
  await ouvrir("/langues");
  if (await voir("Apprendre en jouant")) noter((await texte()).includes("Préparez votre test de langue"), "accueil de l'académie : l'entrée « Apprendre en jouant » est là, les tests aussi");
  await capturer("01-academie");

  // 2. Le questionnaire de goûts, en quatre questions.
  await ouvrir("/langues/jeu");
  if (await voir("Quelle langue voulez-vous apprendre ?")) {
    const t = await texte();
    noter(t.includes("Question 1 sur 4") && t.includes("Conseillée"), "questionnaire : première question, langue conseillée d'après la destination");
    await capturer("02-gouts-langue");
    await toucher(NOMS_LANGUES[langueVoulue]);
    await toucher("Continuer", { exact: true });
    await voir("Où en êtes-vous ?");
    await toucher(langueVoulue === "fr" ? "Je me débrouille" : "Je débute");
    await capturer("03-gouts-niveau");
    await toucher("Continuer", { exact: true });
    await voir("Qu'est-ce qui vous plaît ?");
    for (const g of ["Sport", "Musique", "Séries et films"]) await toucher(g);
    await capturer("04-gouts-centres");
    await toucher("Continuer", { exact: true });
    await voir("Combien de temps par jour ?");
    await toucher("10 minutes");
    await capturer("05-gouts-minutes");
    await toucher("Commencer à jouer");
  }

  // 3. Le vol du jour : cinq escales pour dix minutes, la première à jouer.
  if (await voir("Votre vol du jour")) {
    const t = await texte();
    noter(base.gouts?.langue === langueVoulue && base.gouts.gouts.length === 3 && base.gouts.minutes === 10, `goûts enregistrés : ${JSON.stringify(base.gouts)}`);
    noter(t.includes("Les escales du jour") && t.includes("Escale 5") && !t.includes("Escale 6") && t.includes("Mot mystère"), "vol du jour : cinq escales, le mot mystère en premier pour découvrir les mots");
    await capturer("06-vol-du-jour");
    await largeurTenue("vol du jour", 390);
  }

  // 4. Les cinq missions du jour, jouées pour de bon (une faute volontaire dans chacune, sauf la première).
  const genresJoues = [];
  for (let rang = 1; rang <= 5; rang++) {
    await ouvrir(`/langues/jeu/mission/${rang}`);
    await voir(`Mission ${rang} ·`, 30000);
    const genre = await jouerMission(`1${rang}-mission`, { faute: rang > 1 });
    genresJoues.push(genre);
    const fini = await voir("miles", 20000);
    const t = await texte();
    const faite = base.missions.find((m) => m.jour === base.jour && m.rang === rang);
    noter(fini && Boolean(faite), `mission ${rang} (${genre}) : jouée jusqu'au bout, ${faite?.justes} sur ${faite?.total}, +${faite?.miles} miles`);
    if (rang === 1) noter(t.includes("Sans aucune faute") && t.includes("Décollage") && t.includes("Premier jour de votre série") && t.includes("Mission suivante (2 sur 5)"), "fin de la mission 1 : sans faute, tampon « Décollage », série lancée, mission suivante proposée");
    if (rang === 5) noter(t.includes("Objectif du jour atteint") && t.includes("Journée pleine") && t.includes("mission bonus"), "fin de la mission 5 : objectif du jour atteint, tampon « Journée pleine », mission bonus proposée");
    await capturer(`1${rang}-mission-fin`);
  }
  noter(new Set(genresJoues).size === 5, `les cinq sortes de missions ont été jouées dans la journée : ${genresJoues.join(", ")}`);
  noter(base.tampons.some((t) => t.code === "TOUCHE_A_TOUT"), "tampon « Touche-à-tout » gagné");

  // 5. Le vol du jour après la journée : tout est coché, la série a commencé.
  await ouvrir("/langues/jeu");
  if ((await voir("Votre vol du jour")) && (await voir("Vos thèmes"))) {
    const t = await texte();
    noter(t.includes("Objectif du jour atteint") && t.includes("Jouer une mission bonus") && t.includes("Vos thèmes") && /mots? vus/.test(t), "vol du jour après cinq missions : objectif atteint, mission bonus, avancement des thèmes");
    await capturer("20-vol-du-jour-fait");
  }

  // 6. Rejouer une mission faite : permis, sans nouveaux miles.
  await ouvrir("/langues/jeu/mission/1");
  await voir("Mission 1 ·", 30000);
  const milesAvant = base.joueur.miles;
  await jouerMission("21-rejouer", { capture: false });
  if (await voir("Mission rejouée")) noter(base.joueur.miles === milesAvant, "mission rejouée : aucun mile de plus");

  // 7. Le passeport de langue.
  await ouvrir("/langues/jeu/passeport");
  if (await voir("Mon passeport de langue")) {
    const t = await texte();
    noter(t.includes("Votre statut") && t.includes("Mes tampons") && t.includes("Gagné le") && t.includes("À gagner") && t.includes("Billets flexibles"), "passeport : statut, tampons gagnés et à gagner, billets flexibles");
    await capturer("22-passeport");
  }

  // 8. Séries et vidéos : la liste, puis une activité faite.
  await ouvrir("/langues/jeu/videos");
  if (await voir("Séries et vidéos")) {
    const t = await texte();
    const catalogue = lire("data/langues/jeu/ressources.json").ressources.filter((r) => r.langue === langueVoulue);
    if (!catalogue.length) noter(t.includes("arrive bientôt"), "vidéos : aucun lien encore pour cette langue, message clair");
    else {
      noter(t.includes("Regarder") && t.includes("L'activité") && t.includes("Liens ouverts et contrôlés le"), `vidéos : ${catalogue.length} ressources dans cette langue, lien « Regarder » et activité sur chaque carte`);
      const liens = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll('main a[target="_blank"]')].map((a) => [a.href, a.rel]))`));
      noter(liens.length > 0 && liens.every(([href, rel]) => href.startsWith("https://") && rel.includes("noopener")), `vidéos : ${liens.length} liens affichés, tous sécurisés et ouverts à part`);
      await capturer("23-videos");
      await toucher("L'activité", { exact: true });
      await attendre(400);
      const a = await texte();
      if (a.includes("Bingo d'écoute")) {
        await evaluer(`(() => { [...document.querySelectorAll('main [aria-label="Grille de mots"] button')].slice(0, 3).forEach((b) => b.click()); })()`);
      } else if (a.includes("Trois mots attrapés")) {
        for (let n = 1; n <= 3; n++) {
          await evaluer(`(() => { const e = document.querySelector('main input[aria-label="Mot ${n}"]'); const pose = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; pose.call(e, "mot ${n}"); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
        }
      } else if (a.includes("Le pari")) {
        await evaluer(`(() => { const e = document.querySelector('main textarea'); const pose = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; pose.call(e, "une rencontre"); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
        await toucher("J'avais vu juste");
      } else if (a.includes("Faites l'acteur")) {
        await toucher("3e fois");
      }
      await capturer("24-videos-activite");
      await toucher("J'ai fini l'activité");
      if (await voir("+20 miles")) noter(base.videos.length === 1 && (await texte()).includes("Spectateur"), "activité vidéo : notée, 20 miles, tampon « Spectateur »");
      await capturer("25-videos-fait");
    }
  }

  // 9. Le lendemain, essai terminé : une mission par jour, les autres réservées aux abonnés.
  base.complet = false;
  base.jour = jourDe(1);
  await ouvrir("/langues/jeu");
  if (await voir("Votre vol du jour")) {
    const t = await texte();
    noter(t.includes("Ouverte aux abonnés") && t.includes("Jouer"), "sans accès complet : une escale à jouer, les autres marquées « Ouverte aux abonnés »");
    await capturer("30-libre-vol-du-jour");
  }
  await ouvrir("/langues/jeu/mission/1");
  await voir("Mission 1 ·", 30000);
  const genreLibre = await jouerMission("31-libre-mission", { capture: false });
  if (await voir("Votre mission gratuite du jour est faite")) {
    const t = await texte();
    noter(t.includes("2 jours de suite") && t.includes("Voir les formules"), `sans accès complet (${genreLibre}) : la mission du jour compte, la série passe à 2 jours, l'abonnement est proposé`);
    await capturer("31-libre-fin");
  }
  await ouvrir("/langues/jeu/mission/2");
  if (await voir("Votre mission gratuite du jour est faite")) noter(base.missions.filter((m) => m.jour === base.jour).length === 1, "sans accès complet : la deuxième mission ne s'ouvre pas");
  await ouvrir("/langues/jeu/videos");
  if (await voir("Séries et vidéos")) await capturer("32-libre-videos");

  // 10. Changer ses goûts : le questionnaire revient, déjà rempli.
  await ouvrir("/langues/jeu/gouts");
  if (await voir("Quelle langue voulez-vous apprendre ?")) {
    for (let n = 0; n < 3; n++) await toucher("Continuer", { exact: true });
    noter((await texte()).includes("Enregistrer"), "changer ses goûts : questionnaire déjà rempli, bouton « Enregistrer »");
  }

  // 11. Petit téléphone (360 points) : rien ne dépasse.
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  base.complet = true;
  base.jour = jourDe(2);
  await ouvrir("/langues/jeu");
  if (await voir("Votre vol du jour")) {
    await largeurTenue("petit téléphone, vol du jour", 360);
    await capturer("40-petit-vol-du-jour", 360);
  }
  await ouvrir("/langues/jeu/mission/1");
  if (await voir("Mission 1 ·", 30000)) {
    await attendre(600);
    await largeurTenue("petit téléphone, mission", 360);
    await capturer("41-petit-mission", 360);
  }
  await ouvrir("/langues/jeu/passeport");
  if (await voir("Mon passeport de langue")) await largeurTenue("petit téléphone, passeport", 360);
  await ouvrir("/langues/jeu/videos");
  if (await voir("Séries et vidéos")) await largeurTenue("petit téléphone, vidéos", 360);

  writeFileSync(join(dossier, "appels.txt"), appels.join("\n"));
  await Promise.race([envoyer("Browser.close"), attendre(2000)]);
  ws.close();
} finally {
  const nomProfil = basename(profil);
  const arreterEdge = () => {
    if (process.platform !== "win32") return edge.kill();
    if (edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
    if (/^[A-Za-z0-9-]+$/.test(nomProfil)) {
      spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*${nomProfil}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: "ignore" });
    }
  };
  let raison = "";
  for (let essai = 0; essai < 10 && existsSync(profil); essai++) {
    arreterEdge();
    await attendre(1000);
    try {
      rmSync(profil, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
    } catch (e) {
      raison = e instanceof Error ? e.message : String(e);
    }
  }
  if (existsSync(profil)) console.log(`Profil d'essai non supprimé, à retirer à la main : ${profil} (${raison})`);
}

if (erreursPage.length) console.log(`Erreurs vues dans la page :\n${[...new Set(erreursPage)].join("\n")}`);
const echecs = constats.filter((c) => c.startsWith("ÉCHEC")).length;
console.log(`\n${constats.length - echecs} constats bons sur ${constats.length}.`);
process.exitCode = echecs ? 1 : 0;
