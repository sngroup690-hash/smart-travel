// Essai à l'écran de l'académie de langues, SANS compte : Edge sans fenêtre, format téléphone.
//   node scripts/regard-langues.mjs <adresse du site> <dossier des captures>
// Personne ne se connecte : une session de démonstration est posée dans le navigateur d'essai, et les appels
// à la base sont interceptés puis rendus par une copie locale des règles (mêmes formes que les fonctions tv_lg_*
// de supabase/migrations/004_tv_langues.sql), nourrie par les sujets de data/langues/sujets.
// Ce que cet essai prouve : les écrans (minuteur, navigation, correction, bilan, estimation).
// Ce qu'il ne prouve pas : la base elle-même, contrôlée à part en SQL avec un compte simulé puis annulé.

// Le profil temporaire d'Edge est créé sur le disque dur E: (jamais sur C:, toujours presque plein)
// et supprimé à la fin, comme dans scripts/regard.mjs : un essai ne laisse rien derrière lui.
// Les captures aussi vont de préférence sur E: (par exemple E:/travaux-claude/regard-travel/captures-langues/…).

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [site, dossier] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-langues.mjs <adresse du site> <dossier des captures>");
mkdirSync(dossier, { recursive: true });
const RACINE = new URL("../", import.meta.url);
const lire = (chemin) => JSON.parse(readFileSync(new URL(chemin, RACINE), "utf8"));

// ---------------------------------------------------------------- Copie locale des règles de la base
const fiches = lire("data/langues/fiches.json");
const sujets = readdirSync(new URL("data/langues/sujets/", RACINE))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => {
    const s = lire(`data/langues/sujets/${f}`);
    const textes = s.textes.map((t) => ({ ...t, id: randomUUID() }));
    return { ...s, id: randomUUID(), textes, questions: s.questions.map((q) => ({ ...q, id: randomUUID(), texteId: q.texte ? textes.find((t) => t.ordre === q.texte).id : null })) };
  });
const toutes = new Map(sujets.flatMap((s) => s.questions.map((q) => [q.id, { ...q, sujet: s }])));
const UTILISATEUR = randomUUID();
const passages = new Map();
const reglages = { acces: "ESSAI", secondesExamen: null };
const DESTINATION = "CA";

function bilanDe(p) {
  const lignes = p.questions.map((id) => ({ q: toutes.get(id), r: p.reponses.get(id) }));
  const grouper = (cle) => {
    const sortie = {};
    for (const { q, r } of lignes) {
      const k = String(q[cle] ?? "");
      sortie[k] ??= { total: 0, justes: 0 };
      sortie[k].total += 1;
      if (r?.juste) sortie[k].justes += 1;
    }
    return sortie;
  };
  return {
    total: lignes.length,
    repondues: lignes.filter((l) => l.r && l.r.choix !== "").length,
    justes: lignes.filter((l) => l.r?.juste).length,
    parNiveau: grouper("niveau"),
    parPartie: grouper("partie"),
    parCompetence: grouper("competence"),
  };
}

function clore(p) {
  if (p.termineLe) return;
  if (p.mode === "EXAMEN") for (const id of p.questions) if (!p.reponses.has(id)) p.reponses.set(id, { choix: "", juste: false, le: Date.now() });
  p.termineLe = new Date().toISOString();
  p.bilan = bilanDe(p);
}

function etatDe(p) {
  const fini = Boolean(p.termineLe);
  const lignes = p.questions.map((id) => toutes.get(id));
  const idsTextes = new Set(lignes.map((q) => q.texteId).filter(Boolean));
  return {
    id: p.id,
    mode: p.mode,
    examen: p.examen,
    epreuve: p.epreuve,
    partie: p.partie,
    sujet: p.sujet ? { numero: p.sujet.numero, titre: p.sujet.titre } : null,
    commenceLe: p.commenceLe,
    limiteLe: p.limiteLe,
    termineLe: p.termineLe,
    maintenant: new Date().toISOString(),
    termine: fini,
    bilan: p.bilan,
    textes: sujets.flatMap((s) => s.textes).filter((t) => idsTextes.has(t.id)).map((t) => ({ id: t.id, genre: t.genre ?? "", titre: t.titre ?? "", contenu: t.contenu })),
    questions: lignes.map((q, i) => {
      const r = p.reponses.get(q.id);
      return {
        id: q.id,
        numero: i + 1,
        partie: q.partie ?? 1,
        niveau: q.niveau,
        competence: q.competence ?? "",
        texteId: q.texteId,
        enonce: q.enonce,
        choix: q.choix,
        reponse: r && r.choix !== "" ? r.choix : null,
        correction: fini || (p.mode !== "EXAMEN" && r) ? { bonne: q.bonne, juste: Boolean(r?.juste), explication: q.explication, explications: q.explications } : null,
      };
    }),
  };
}

function erreursDe(examen, epreuve) {
  const derniere = new Map();
  for (const p of passages.values()) {
    if (p.examen !== examen || p.epreuve !== epreuve) continue;
    for (const [id, r] of p.reponses) if (!derniere.has(id) || derniere.get(id).le <= r.le) derniere.set(id, r);
  }
  return [...derniere].filter(([, r]) => !r.juste).sort((a, b) => a[1].le - b[1].le).map(([id]) => id);
}

const refus = (message, code = "42501") => ({ erreur: { code, message, details: null, hint: null } });

const regles = {
  tv_lg_catalogue() {
    return {
      profil: true,
      acces: reglages.acces,
      destination: DESTINATION,
      projet: "TRAVAIL",
      testLangue: "Français : TEF Canada ou TCF Canada, les quatre épreuves (texte de démonstration de l'essai à l'écran).",
      entrainementJour: 10,
      examensApresEssai: 0,
      faitesAujourdhui: 0,
      epreuves: fiches.examens.flatMap((e) =>
        e.epreuves
          .filter((ep) => sujets.some((s) => s.examen === e.code && s.epreuve === ep.code && s.publie))
          .map((ep) => {
            const miens = [...passages.values()].filter((p) => p.examen === e.code && p.epreuve === ep.code);
            return {
              examen: e.code,
              epreuve: ep.code,
              sujets: sujets.filter((s) => s.examen === e.code && s.epreuve === ep.code && s.publie).length,
              erreurs: erreursDe(e.code, ep.code).length,
              enCours: miens.filter((p) => !p.termineLe).map((p) => ({ id: p.id, mode: p.mode, partie: p.partie, commenceLe: p.commenceLe, limiteLe: p.limiteLe, total: p.questions.length, repondues: p.reponses.size })),
              resultats: miens.filter((p) => p.termineLe && p.mode === "EXAMEN").reverse().slice(0, 5).map((p) => ({ id: p.id, termineLe: p.termineLe, bilan: p.bilan })),
            };
          }),
      ),
    };
  },
  tv_lg_commencer({ p_examen, p_epreuve, p_mode, p_partie = null }) {
    const epreuve = fiches.examens.find((e) => e.code === p_examen)?.epreuves.find((e) => e.code === p_epreuve);
    if (!epreuve) return refus("Épreuve introuvable.", "P0002");
    const partie = p_mode === "ENTRAINEMENT" ? p_partie : null;
    const ouvert = [...passages.values()].find((p) => p.examen === p_examen && p.epreuve === p_epreuve && p.mode === p_mode && !p.termineLe && p.partie === partie);
    if (ouvert && p_mode !== "REVISION") return etatDe(ouvert);
    if (ouvert) clore(ouvert);
    if (reglages.acces === "EXPIRE" && p_mode === "EXAMEN") return refus("L'examen blanc est réservé aux abonnés.");
    let ids;
    let sujet = null;
    if (p_mode === "REVISION") {
      ids = erreursDe(p_examen, p_epreuve).slice(0, 20);
      if (!ids.length) return refus("Aucune erreur à revoir pour cette épreuve.", "P0002");
    } else {
      sujet = sujets.find((s) => s.examen === p_examen && s.epreuve === p_epreuve && s.publie);
      if (!sujet) return refus("Aucun sujet n'est encore ouvert pour cette épreuve.", "P0002");
      ids = sujet.questions.filter((q) => p_mode === "EXAMEN" || partie === null || (q.partie ?? 1) === partie).sort((a, b) => a.ordre - b.ordre).map((q) => q.id);
    }
    const duree = reglages.secondesExamen ?? epreuve.duree * 60;
    const p = { id: randomUUID(), mode: p_mode, examen: p_examen, epreuve: p_epreuve, partie, sujet, questions: ids, reponses: new Map(), commenceLe: new Date().toISOString(), limiteLe: p_mode === "EXAMEN" ? new Date(Date.now() + duree * 1000).toISOString() : null, termineLe: null, bilan: null };
    passages.set(p.id, p);
    return etatDe(p);
  },
  tv_lg_repondre({ p_passage, p_question, p_choix }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (p.termineLe) return { termine: true, etat: etatDe(p) };
    const q = toutes.get(p_question);
    if (!q || !p.questions.includes(p_question) || !q.choix.some((c) => c.cle === p_choix)) return refus("Choix inconnu.", "22023");
    if (p.mode === "EXAMEN") {
      if (Date.now() > new Date(p.limiteLe).getTime() + 20000) {
        clore(p);
        return { termine: true, etat: etatDe(p) };
      }
      p.reponses.set(q.id, { choix: p_choix, juste: p_choix === q.bonne, le: Date.now() });
      return { termine: false, question: q.id, reponse: p_choix };
    }
    if (!p.reponses.has(q.id)) p.reponses.set(q.id, { choix: p_choix, juste: p_choix === q.bonne, le: Date.now() });
    const r = p.reponses.get(q.id);
    return { termine: false, question: q.id, reponse: r.choix, correction: { bonne: q.bonne, juste: r.juste, explication: q.explication, explications: q.explications } };
  },
  tv_lg_terminer({ p_passage, p_reponses = null }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (!p.termineLe) {
      if (p.mode === "EXAMEN" && p_reponses && Date.now() <= new Date(p.limiteLe).getTime() + 20000) {
        for (const [id, choix] of Object.entries(p_reponses)) {
          const q = toutes.get(id);
          if (q && p.questions.includes(id) && q.choix.some((c) => c.cle === choix)) p.reponses.set(id, { choix, juste: choix === q.bonne, le: Date.now() });
        }
      }
      clore(p);
    }
    return etatDe(p);
  },
  tv_lg_passage({ p_passage }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (!p.termineLe && p.mode === "EXAMEN" && Date.now() > new Date(p.limiteLe).getTime() + 20000) clore(p);
    return etatDe(p);
  },
};

const PROFIL = {
  user_id: UTILISATEUR, nom: "Essai", telephone: "+237600000000", projet: "TRAVAIL", pays_depart: "CM", ville_depart: "Douala", destination: DESTINATION, diplome: "LICENCE", domaine: "Informatique",
  experience_ans: 3, langues: ["Français"], passeport: true, passeport_expire: null, situation: "CELIBATAIRE", enfants: 0, capital: 3000000, devise: "XAF", capital_eur: 4573, duree_sejour: null,
  essai_fin: new Date(Date.now() + 5 * 86400000).toISOString(), cree_le: new Date().toISOString(), maj_le: new Date().toISOString(),
};

/** Ce que la « base » d'essai répond à une requête interceptée. */
function repondreALaBase(url, methode, corps) {
  const chemin = new URL(url).pathname;
  if (methode === "OPTIONS") return { code: 204, corps: "" };
  const rpc = chemin.match(/\/rest\/v1\/rpc\/(\w+)$/);
  if (rpc && regles[rpc[1]]) {
    const r = regles[rpc[1]](corps ? JSON.parse(corps) : {});
    return r && r.erreur ? { code: 400, corps: JSON.stringify(r.erreur) } : { code: 200, corps: JSON.stringify(r) };
  }
  if (chemin.endsWith("/rest/v1/tv_profils")) return { code: 200, corps: JSON.stringify([{ ...PROFIL, essai_fin: reglages.acces === "EXPIRE" ? new Date(Date.now() - 86400000).toISOString() : PROFIL.essai_fin }]) };
  if (chemin.endsWith("/rest/v1/tv_abonnements")) return { code: 200, corps: "[]" };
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
const profil = mkdtempSync(join(dossierProfils, "profil-langues-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Sans ces réglages, un profil neuf télécharge en arrière-plan des centaines de Mo de composants inutiles ici.
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];
let edge;
for (const chemin of EDGE) {
  try {
    edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--window-size=390,844", "about:blank"], { stdio: "ignore" });
    break;
  } catch {
    edge = undefined;
  }
}
if (!edge) throw new Error("Edge introuvable");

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
  const texte = () => evaluer(`document.body.innerText`);
  const attendreQue = async (expression, quoi, ms = 20000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if ((await evaluer(expression)) === true) return true;
      await attendre(250);
    }
    noter(false, `attente dépassée : ${quoi}`);
    // Pour comprendre : ce que la page montrait à ce moment-là, et une capture.
    console.log(`      page : ${await evaluer("location.pathname")} | ${String(await evaluer("document.body.innerText")).replace(/\s+/g, " ").slice(0, 260)}`);
    console.log(`      derniers appels : ${appels.slice(-6).join(" ; ")}`);
    const image = await envoyer("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(dossier, `attente-depassee-${constats.length}.png`), Buffer.from(image.data, "base64"));
    return false;
  };
  const voir = (morceau, ms) => attendreQue(`document.body.innerText.includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
  /** Touche le premier bouton ou lien dont le texte contient le morceau donné. */
  const toucher = async (morceau) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("button, a")].find((x) => !x.disabled && x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(350);
    return ok;
  };
  const choisir = async (cle) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll('[role="radio"]')].find((x) => x.querySelector("span")?.innerText.trim() === ${JSON.stringify(cle)}); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `choix introuvable : ${cle}`);
    await attendre(200);
    return ok;
  };
  const capturer = async (nom, large = 390) => {
    await attendre(500);
    const hauteur = Math.min(7000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
    const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: large, height: hauteur, scale: 1 } });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const capturerEcran = async (nom) => {
    await attendre(400);
    const image = await envoyer("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const ouvrir = async (chemin) => {
    await envoyer("Page.navigate", { url: `${site}${chemin}` });
    await attendre(1200);
  };

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Log.enable");
  await envoyer("Network.enable");
  // Le navigateur d'essai ne passe pas par le cache de l'application installable : chaque appel est vu.
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // Session de démonstration : posée avant le premier affichage, dans ce navigateur d'essai seulement.
  await ouvrir("/hors-ligne");
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);

  // 1. Accueil de l'académie : le module de la destination (Canada) en premier.
  await ouvrir("/langues");
  await voir("Préparez votre test de langue");
  await voir("Pour votre projet : Canada");
  await voir("Ouvert");
  let t = await texte();
  noter(t.indexOf("Français pour le Canada") !== -1 && t.indexOf("Français pour le Canada") < t.indexOf("Allemand"), "accueil : le module du Canada passe avant les autres");
  noter(/TCF Canada\s*Ouvert/.test(t) && /TEF Canada\s*À venir/.test(t), "accueil : TCF Canada « Ouvert », TEF Canada « À venir »");
  noter(t.includes("Langues") && t.includes("Profil") && t.includes("Démarches"), "barre d'onglets : six onglets, dont « Langues »");
  await capturer("01-academie");
  await capturerEcran("02-academie-ecran");

  // 2. Page du TCF Canada.
  await toucher("TCF Canada");
  await voir("Comment il est noté");
  await voir("Commencer l'examen blanc");
  t = await texte();
  noter(t.includes("39 questions") && t.includes("60 minutes"), "TCF Canada, compréhension écrite : 39 questions, 60 minutes");
  noter(t.includes("Les enregistrements audio sont en préparation") && t.includes("La correction de vos textes sur la grille officielle est en préparation"), "épreuves orales et écrites annoncées « à venir », sans fausse fonction");
  noter(t.includes("Exemples officiels d'épreuves du TCF") && t.includes("453 à 498"), "liens officiels et table NCLC affichés");
  await capturer("03-tcf-canada");

  // 3. Examen blanc complet : 39 questions.
  await toucher("Commencer l'examen blanc");
  await attendreQue(`location.pathname.startsWith("/langues/passage/")`, "ouverture du passage");
  await voir("Question 1 sur 39");
  t = await texte();
  noter(/59:\d\d|1:00:00/.test(t), "minuteur lancé sur 60 minutes");
  noter(!t.includes("La bonne réponse"), "aucune correction visible pendant l'examen");
  await capturer("04-examen-question-1");
  const sujetTcf = sujets.find((s) => s.examen === "TCF_CANADA");
  // Profil joué : tout juste jusqu'à la question 18, puis des erreurs, et deux questions laissées sans réponse.
  const fausses = new Set([19, 27, 28, 29, 32, 33, 34, 35, 36, 37]);
  const sansReponse = new Set([38, 39]);
  for (const q of sujetTcf.questions) {
    await voir(`Question ${q.ordre} sur 39`, 8000);
    if (!sansReponse.has(q.ordre)) await choisir(fausses.has(q.ordre) ? q.choix.find((c) => c.cle !== q.bonne).cle : q.bonne);
    if (q.ordre === 20) {
      await toucher("Toutes les questions");
      await capturer("05-examen-grille");
      await toucher("Toutes les questions");
    }
    if (q.ordre === 30) await capturer("06-examen-question-30");
    if (q.ordre < 39) await toucher("Suivante");
  }
  // Retour en arrière par la grille des questions, puis de nouveau jusqu'à la dernière.
  await toucher("Toutes les questions");
  await evaluer(`[...document.querySelectorAll('button[aria-label^="Question 19,"]')][0]?.click()`);
  await voir("Question 19 sur 39");
  await toucher("Suivante");
  await voir("Question 20 sur 39");
  for (let i = 20; i < 39; i++) await toucher("Suivante");
  await voir("Question 39 sur 39");
  await toucher("Terminer");
  await voir("Terminer l'examen blanc ?");
  t = await texte();
  noter(t.includes("Vous avez répondu à 37 questions sur 39") && t.includes("Les 2 questions sans réponse compteront comme fausses"), "confirmation : 37 réponses sur 39, 2 questions sans réponse annoncées");
  await capturer("07-examen-confirmation");
  await toucher("Terminer et voir ma correction");
  await voir("Votre résultat");
  await voir("Estimation de votre score");
  t = await texte();
  noter(/27\s*\/ 39 bonnes réponses/.test(t), "bilan : 27 bonnes réponses sur 39");
  noter(t.includes("2 sans réponse"), "bilan : 2 questions sans réponse");
  noter(t.includes("entre 425 et 485 sur 699"), "estimation en fourchette : entre 425 et 485 sur 699");
  noter(t.includes("Niveau B2") && t.includes("NCLC 6 à 7"), "niveau CECRL (B2) et NCLC (6 à 7) d'après la table officielle");
  noter(t.includes("Le niveau NCLC 7 est dans votre fourchette, sans être assuré"), "objectif NCLC 7 situé par rapport à la fourchette");
  noter(t.includes("pas un score officiel"), "mention « estimation, pas un score officiel »");
  noter(t.includes("Mes erreurs (12)"), "correction : 12 erreurs listées");
  await capturer("08-bilan-examen");
  await toucher("Question 19");
  await voir("Pourquoi les autres réponses sont fausses");
  t = await texte();
  noter(t.includes("Votre réponse.") && t.includes("La bonne réponse : B"), "correction d'une erreur : bonne réponse et explication de chaque autre choix");
  await capturer("09-correction-question-19");

  // 4. Révision des erreurs : les questions ratées reviennent.
  await toucher("Revoir mes erreurs maintenant");
  await voir("Révision des erreurs");
  await voir("1 sur 12");
  const q19 = sujetTcf.questions.find((q) => q.ordre === 19);
  t = await texte();
  noter(t.includes(q19.enonce), "révision : la première erreur (question 19) revient");
  await choisir(q19.bonne);
  await toucher("Valider ma réponse");
  await voir("Bonne réponse");
  await capturer("10-revision");
  await toucher("Arrêter ici et voir mon bilan");
  await voir("Votre résultat");
  noter(/1\s*\/ 12 bonnes réponses/.test(await texte()), "bilan de révision : 1 bonne réponse sur 12, sans score d'examen");
  noter(regles.tv_lg_catalogue().epreuves.find((e) => e.examen === "TCF_CANADA").erreurs === 11, "après la révision : il reste 11 erreurs à revoir");

  // 5. Allemand : entraînement corrigé, Teil 1.
  await ouvrir("/langues/goethe-a1");
  await voir("Goethe-Zertifikat A1 : Start Deutsch 1");
  await voir("Teil 1");
  await capturer("11-goethe-a1");
  await toucher("Teil 1");
  await attendreQue(`location.pathname.startsWith("/langues/passage/")`, "ouverture de l'entraînement");
  await voir("1 sur 5");
  const sujetGoethe = sujets.find((s) => s.examen === "GOETHE_A1");
  await choisir("R");
  await toucher("Valider ma réponse");
  await voir("Ce n'est pas la bonne réponse");
  t = await texte();
  noter(t.includes("La bonne réponse : F (Falsch)") && t.includes("Pourquoi l'autre réponse est fausse") && t.includes("seit zwei Wochen"), "allemand : correction immédiate, avec l'explication du mauvais choix");
  await capturer("12-entrainement-allemand");
  for (const q of sujetGoethe.questions.filter((x) => x.partie === 1).slice(1)) {
    await toucher("Question suivante");
    await voir(`${q.ordre} sur 5`);
    await choisir(q.bonne);
    await toucher("Valider ma réponse");
    await voir("Bonne réponse");
  }
  await toucher("Voir mon bilan");
  await voir("Votre résultat");
  t = await texte();
  noter(/4\s*\/ 5 bonnes réponses/.test(t) && t.includes("Un entraînement ne donne pas de score d'examen"), "bilan d'entraînement : 4 sur 5, pas de score d'examen");
  await capturer("13-bilan-entrainement");

  // 6. Allemand : examen blanc dont le temps s'écoule (durée raccourcie à 12 secondes pour l'essai).
  reglages.secondesExamen = 12;
  await ouvrir("/langues/goethe-a1");
  await voir("Commencer l'examen blanc");
  await toucher("Commencer l'examen blanc");
  await voir("Question 1 sur 15");
  for (const q of sujetGoethe.questions.slice(0, 3)) {
    await choisir(q.bonne);
    await toucher("Suivante");
  }
  await voir("Votre résultat", 30000);
  t = await texte();
  noter(/3\s*\/ 15 bonnes réponses/.test(t) && t.includes("12 sans réponse"), "temps écoulé : l'examen se termine seul, 3 bonnes réponses sur 15, 12 sans réponse");
  noter(t.includes("entre 3,3 et 6,6 points sur 24,9") && t.includes("en dessous du seuil de réussite du niveau A1"), "estimation Goethe en points : entre 3,3 et 6,6 sur 24,9, sous le seuil");
  await capturer("14-temps-ecoule");
  reglages.secondesExamen = null;

  // 7. Essai terminé : entraînement limité, examen blanc réservé aux abonnés.
  reglages.acces = "EXPIRE";
  await ouvrir("/langues");
  await voir("Votre essai est terminé");
  await voir("questions par jour");
  t = await texte();
  noter(t.includes("10 questions par jour") && t.includes("Les examens blancs minutés sont réservés aux abonnés"), "essai terminé : 10 questions par jour, examens blancs réservés aux abonnés");
  await capturer("15-essai-termine");
  await ouvrir("/langues/tcf-canada");
  await voir("Réservé aux abonnés : s'abonner");
  await capturer("16-tcf-essai-termine");
  reglages.acces = "ESSAI";

  // 8. Barre d'onglets sur un petit téléphone (360 points de large).
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  await ouvrir("/langues");
  await voir("Préparez votre test de langue");
  const onglets = await evaluer(`JSON.stringify([...document.querySelectorAll('nav[aria-label="Onglets"] a')].map((a) => { const s = a.lastElementChild; const r = s.getBoundingClientRect(); return [s.innerText, Math.round(r.left), Math.round(r.right)]; }))`);
  const places = JSON.parse(onglets || "[]");
  const chevauche = places.some((o, i) => i > 0 && o[1] < places[i - 1][2]);
  noter(places.length === 6 && !chevauche && places.at(-1)[2] <= 360, `petit téléphone (360) : six noms d'onglets entiers, sans chevauchement (${places.map((o) => o[0]).join(", ")})`);
  await capturerEcran("17-onglets-360");

  writeFileSync(join(dossier, "appels.txt"), appels.join("\n"));
  // On demande d'abord à Edge de se fermer lui-même : il arrête ainsi tous ses processus.
  await Promise.race([envoyer("Browser.close"), attendre(2000)]);
  ws.close();
} finally {
  // Edge lance plusieurs processus, et certains survivent à l'arrêt du premier (constaté le 16/11 : le service
  // de stockage gardait le profil ouvert). On arrête donc aussi tout Edge lancé sur CE profil, reconnu à son nom.
  const nomProfil = basename(profil);
  const arreterEdge = () => {
    if (process.platform !== "win32") return edge.kill();
    if (edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
    if (/^[A-Za-z0-9-]+$/.test(nomProfil)) {
      spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*${nomProfil}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: "ignore" });
    }
  };
  // Le profil est supprimé dès qu'Edge a tout lâché : on insiste une vingtaine de secondes au plus.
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
