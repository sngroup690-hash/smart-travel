// Essai à l'écran de l'onglet « En attendant » (espace emploi) et de son admin, SANS compte : Edge sans fenêtre,
// format téléphone (390 puis 360 points) puis ordinateur pour l'admin.
//   node scripts/regard-opportunites.mjs <adresse du site> <dossier des captures>
// Une session de démonstration est posée dans le navigateur d'essai ; les appels à la base sont interceptés et
// rendus par une copie locale des fonctions de supabase/migrations/020_tv_opportunites.sql, nourrie par les fiches
// recherche/opportunites/*.json (les mêmes qui remplissent la base) et par nos formations telles que la base les rend.
// Ce que l'essai prouve : les écrans (nos formations en premier, opportunités du pays puis de toute l'Afrique, filtres,
// liens officiels, petit téléphone, admin : aperçu, ajout, retrait). Ce qu'il ne prouve pas : la règle de la base,
// contrôlée à part en SQL. Le profil d'Edge est créé sur E: et supprimé à la fin.

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [site, dossier] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-opportunites.mjs <adresse du site> <dossier des captures>");
mkdirSync(dossier, { recursive: true });
const RACINE = new URL("../", import.meta.url);

// ---------------------------------------------------------------- Copie locale des fonctions de la base
const aujourdhui = new Date().toISOString().slice(0, 10);
const FICHES = new URL("recherche/opportunites/", RACINE);
const TOUTES = [];
for (const f of readdirSync(FICHES).filter((n) => /^[A-Z]+\.json$/.test(n))) {
  const brut = JSON.parse(readFileSync(new URL(f, FICHES), "utf8"));
  const pays = f === "AFRIQUE.json" ? "AF" : f.replace(".json", "");
  (brut.opportunites ?? []).forEach((o, i) => {
    if (!/^https:\/\//.test(o.url ?? "") || (o.date_limite && o.date_limite < aujourdhui)) return;
    TOUTES.push({ id: randomUUID(), cle: `${pays}:${i}`, pays, pays_concernes: o.pays_concernes ?? [], type: o.type, titre: o.titre, organisme: o.organisme ?? "", texte: o.texte ?? "", public: o.public ?? "", gratuit: o.gratuit ?? null, lieu: o.lieu ?? "", etat: o.etat ?? "recurrent", periode: o.periode ?? "", date_limite: o.date_limite ?? null, url: o.url, source: o.source ?? o.url, preuve: o.preuve ?? "", nous: false, ordre: (i + 1) * 10, publie: true, origine: "import", retouche: false, verifie_le: brut.verifie_le ?? null });
  });
}
if (!TOUTES.some((o) => o.pays === "CM")) throw new Error("Aucune fiche pour le Cameroun dans recherche/opportunites/");

// Nos formations, telles que tv_opportunites_nous les rend (valeurs relevées en base le 16/11/2026).
const NOUS = [
  { genre: "atelier", titre: "Crée et vends ton premier produit digital avec l'IA", nomCourt: "Atelier Smart Gain IA", debut: "2026-12-18T18:00:00+00:00", jours: 3, gratuit: true, lieu: "En ligne, en direct, depuis votre téléphone", url: "https://www.smartgainia.tech/atelier", image: "https://www.smartgainia.tech/atelier/opengraph-image" },
  { genre: "presentiel", titre: "Comment faire du montage vidéo et du motion design avec Claude", nomCourt: "formation montage vidéo", debut: "2026-11-18T16:00:00+00:00", duree: "1 mois · 3 séances par semaine · 17 h – 19 h", prixFcfa: 37000, places: 8, gratuit: false, lieu: "Logpom, carrefour Express (Douala)", url: "https://www.smartbookcm.com/formation/montage-motion-design-claude", image: "https://www.smartbookcm.com/formations/montage-motion-design-claude.jpg" },
  { genre: "presentiel", titre: "Comment créer un SaaS avec Claude", nomCourt: "formation SaaS avec Claude", debut: "2026-11-19T16:00:00+00:00", duree: "1 mois · 3 séances par semaine · 17 h – 19 h", prixFcfa: 37000, places: 8, gratuit: false, lieu: "Logpom, carrefour Express (Douala)", url: "https://www.smartbookcm.com/formation/creer-saas-claude", image: "https://www.smartbookcm.com/formations/creer-saas-claude.jpg" },
];
const ORDRE_ETAT = { ouvert: 0, permanent: 1, recurrent: 2 };
const etat = { pays: "CM" };
const recus = {};
const visibles = (pays) =>
  TOUTES.filter((o) => o.publie && !o.nous && (!o.date_limite || o.date_limite >= aujourdhui) && (o.pays === pays || (o.pays === "AF" && (!o.pays_concernes.length || o.pays_concernes.includes(pays)))))
    .sort((a, b) => ORDRE_ETAT[a.etat] - ORDRE_ETAT[b.etat] || Number(b.pays === pays) - Number(a.pays === pays) || a.ordre - b.ordre)
    .map((o) => ({ id: o.id, local: o.pays === pays, type: o.type, titre: o.titre, organisme: o.organisme, texte: o.texte, public: o.public, gratuit: o.gratuit, lieu: o.lieu, etat: o.etat, periode: o.periode, dateLimite: o.date_limite, url: o.url, source: o.source, verifieLe: o.verifie_le }));
const erreur = (message, code = "22023") => ({ erreur: { code, message, details: null, hint: null } });

const regles = {
  tv_est_admin: () => true,
  tv_opportunites_pour_moi: () => ({ profil: true, pays: etat.pays, ville: etat.pays === "CM" ? "Douala" : "Dakar", nous: NOUS, opportunites: visibles(etat.pays), verifieLe: "2026-11-16" }),
  tv_admin_opportunites_nous: () => NOUS,
  tv_admin_opportunites: (p) => {
    const lignes = TOUTES.filter((o) => (!p.p_pays || o.pays === p.p_pays) && (!p.p_type || o.type === p.p_type) && (p.p_etat !== "retiree" || !o.publie)).map((o) => ({ ...o, passee: false }));
    const pays = {};
    for (const o of TOUTES) if (o.publie) pays[o.pays] = (pays[o.pays] ?? 0) + 1;
    return { total: lignes.length, compte: { total: TOUTES.length, enLigne: TOUTES.filter((o) => o.publie).length, retirees: TOUTES.filter((o) => !o.publie).length, passees: 0, nous: 0, pays, verifieLe: "2026-11-16" }, lignes: lignes.slice(p.p_decalage ?? 0, (p.p_decalage ?? 0) + (p.p_limite ?? 50)) };
  },
  tv_admin_opportunite_enregistrer: ({ p }) => {
    recus.fiche = p;
    if (!/^https:\/\/\S+$/.test(p.url ?? "")) return erreur("Le lien doit commencer par https:// (page officielle du programme).");
    const ligne = { ...p, id: p.id ?? randomUUID(), cle: `admin:${randomUUID()}`, publie: true, origine: "admin", retouche: true, verifie_le: aujourdhui, passee: false, preuve: "" };
    TOUTES.unshift(ligne);
    return ligne;
  },
  tv_admin_opportunite_retirer: ({ p_id, p_retirer }) => {
    const o = TOUTES.find((x) => x.id === p_id);
    if (!o) return erreur("Cette opportunité n'existe plus.");
    o.publie = !p_retirer;
    o.retouche = true;
    return { id: o.id, publie: o.publie };
  },
  tv_offres_pour_moi: () => ({ profil: true, complet: true, destination: "CA", domaine: "Informatique", metier: "", sansDiplome: false, motsCles: [], alertes: true, parEmail: false, total: 0, offres: [] }),
};

const UTILISATEUR = randomUUID();
const PROFIL = () => ({
  user_id: UTILISATEUR, nom: "Essai", telephone: etat.pays === "CM" ? "+237600000000" : "+221770000000", projet: "TRAVAIL", pays_depart: etat.pays, ville_depart: etat.pays === "CM" ? "Douala" : "Dakar", destination: "CA", diplome: "LICENCE", domaine: "Informatique",
  experience_ans: 3, langues: ["Français"], passeport: true, passeport_expire: null, situation: "CELIBATAIRE", enfants: 0, capital: 3000000, devise: "XAF", capital_eur: 4573, duree_sejour: null,
  essai_fin: new Date(Date.now() + 5 * 86400000).toISOString(), cree_le: new Date().toISOString(), maj_le: new Date().toISOString(),
});

function repondreALaBase(url, methode, corps) {
  const chemin = new URL(url).pathname;
  if (methode === "OPTIONS") return { code: 204, corps: "" };
  const rpc = chemin.match(/\/rest\/v1\/rpc\/(\w+)$/);
  if (rpc && regles[rpc[1]]) {
    const r = regles[rpc[1]](corps ? JSON.parse(corps) : {});
    return r && r.erreur ? { code: 400, corps: JSON.stringify(r.erreur) } : { code: 200, corps: JSON.stringify(r) };
  }
  if (chemin.endsWith("/rest/v1/tv_profils")) return { code: 200, corps: JSON.stringify([PROFIL()]) };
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
const profil = mkdtempSync(join(dossierProfils, "profil-opportunites-"));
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
  const texte = async () => String((await evaluer(`document.querySelector("main")?.innerText ?? document.body.innerText`)) ?? "").replace(/[\u00a0\u202f]/g, " ");
  const capturer = async (nom, large = 390) => {
    await attendre(600);
    const hauteur = Math.min(9000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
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
  const voir = (morceau, ms) => attendreQue(`(document.querySelector("main")?.innerText ?? "").replace(/[\\u00a0\\u202f]/g, " ").includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
  const toucher = async (morceau, zone = "main") => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("${zone} button, ${zone} a")].find((x) => x.innerText.replace(/\\s+/g, " ").trim() === ${JSON.stringify(morceau)} || x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(400);
    return ok;
  };
  const ouvrir = async (adresse) => {
    await envoyer("Page.navigate", { url: `${site}${adresse}` });
    await attendre(1500);
  };
  const largeurTenue = async (quoi, largeur) => {
    const debord = await evaluer(`document.documentElement.scrollWidth`);
    const blocs = await evaluer(`[...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > ${largeur} + 1 && getComputedStyle(e).position !== "fixed").length`);
    noter(debord <= largeur && blocs === 0, `${quoi} : rien ne dépasse en largeur (${debord} points pour ${largeur}, ${blocs} bloc(s) hors écran)`);
  };
  const ecrire = async (libelle, valeur) => {
    const ok = await evaluer(`(() => {
      const l = [...document.querySelectorAll("main label")].find((x) => x.innerText.trim().startsWith(${JSON.stringify(libelle)}));
      const champ = l?.querySelector("input, textarea, select");
      if (!champ) return false;
      const proto = champ.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : champ.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(champ, ${JSON.stringify(valeur)});
      champ.dispatchEvent(new Event(champ.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
      return true;
    })()`);
    if (!ok) noter(false, `champ introuvable : « ${libelle} »`);
    await attendre(150);
  };

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Log.enable");
  await envoyer("Network.enable");
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await ouvrir("/hors-ligne");
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);
  // La fenêtre « Bienvenue » de l'essai (Garde.tsx) a déjà été vue : elle ne couvre pas les captures.
  await evaluer(`localStorage.setItem(${JSON.stringify(`tv-annonce-essai:${UTILISATEUR}`)}, "1")`);

  // 1. L'onglet existe dans l'espace emploi et s'ouvre d'un geste.
  await ouvrir("/emploi");
  if (await voir("En attendant")) {
    noter(true, "espace emploi : l'onglet « En attendant » est dans la barre des rubriques");
    await toucher("En attendant");
    if (await voir("Ce que je peux faire en attendant les offres d'emploi")) noter(true, "l'onglet s'ouvre : « Ce que je peux faire en attendant les offres d'emploi »");
  }

  // 2. Lien direct, Cameroun : nos formations en premier.
  await ouvrir("/emploi?onglet=attente");
  if (await voir("Nos formations, avec Frank Simo")) {
    await voir("Les autres opportunités au Cameroun");
    const t = await texte();
    const iNous = t.indexOf("Nos formations, avec Frank Simo");
    const iAutres = t.indexOf("Les autres opportunités au Cameroun");
    noter(iNous >= 0 && iNous < iAutres, "nos formations viennent avant toutes les autres opportunités");
    const iAtelier = t.indexOf("Atelier Smart Gain IA");
    const iSaas = t.indexOf("Comment créer un SaaS avec Claude");
    noter(iAtelier > iNous && iAtelier < iSaas && iSaas < iAutres, "ordre : l'atelier Smart Gain IA, puis les formations en présentiel");
    noter(t.includes("Du vendredi 18 au dimanche 20 décembre 2026, chaque soir à 19 h (heure de Douala)"), "atelier : vraies dates (18 au 20 décembre 2026, 19 h, heure de Douala)");
    noter(t.includes("Début le jeudi 19 novembre 2026 à 17 h") && t.includes("37 000 FCFA") && t.includes("Logpom, carrefour Express (Douala)"), "présentiel : vraie date, vrai prix, vrai lieu");
    noter(/Je m.inscris gratuitement/.test(t) && t.includes("Je réserve ma place"), "boutons : « Je m'inscris gratuitement » (atelier) et « Je réserve ma place » (présentiel)");
    noter(!/SN GROUP/i.test(t), "aucune mention de SN GROUP");
    const liensNous = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll("section[aria-labelledby=nos-formations] a")].map((a) => [a.href, a.target]))`));
    noter(liensNous.length === 3 && liensNous[0][0] === "https://www.smartgainia.tech/atelier" && liensNous.every(([h, cible]) => h.startsWith("https://") && cible === "_blank"), `nos formations : 3 liens, le premier vers l'atelier, ouverts dans un nouvel onglet`);
    const rognees = await evaluer(`[...document.querySelectorAll("section[aria-labelledby=nos-formations] img")].filter((i) => getComputedStyle(i).objectFit !== "contain").length`);
    noter(rognees === 0, "affiches de nos formations montrées entières (jamais rognées)");
    const premiereFormation = await evaluer(`(() => { const t = document.querySelector("main").innerText; return t.indexOf("Nos formations, avec Frank Simo") < t.search(/\\nFormation\\n/) || t.search(/\\nFormation\\n/) < 0; })()`);
    noter(premiereFormation === true, "aucune autre formation n'apparaît avant les nôtres");

    const locales = TOUTES.filter((o) => o.pays === "CM" && o.publie).length;
    const afrique = visibles("CM").length - locales;
    if (locales) noter(t.includes("Cameroun") && (await evaluer(`document.querySelectorAll("main article").length`)) === visibles("CM").length, `opportunités : ${locales} au Cameroun et ${afrique} pour toute l'Afrique, toutes affichées`);
    // Les titres de section sont écrits en majuscules par le style : on compare sans tenir compte de la casse.
    if (afrique) noter(t.toLowerCase().includes("ouvert à toute l'afrique et en ligne"), "section « Ouvert à toute l'Afrique et en ligne »");
    const liens = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll("main article a")].map((a) => [a.href, a.target, a.innerText.trim()]))`));
    noter(liens.length === visibles("CM").length && liens.every(([h, c, l]) => h.startsWith("https://") && c === "_blank" && l.startsWith("Voir la page officielle")), "chaque opportunité a son lien vers la page officielle (https, nouvel onglet)");
    noter(t.includes("méfiez-vous de quiconque vous demande de l'argent"), "mise en garde contre les demandes d'argent");
    await capturer("01-en-attendant-cameroun");

    // 3. Filtre par type.
    const types = [...new Set(visibles("CM").map((o) => o.type))];
    const choix = types.includes("bourse") ? ["bourse", "Bourses"] : types.includes("concours") ? ["concours", "Concours"] : null;
    if (choix) {
      await toucher(choix[1]);
      const n = visibles("CM").filter((o) => o.type === choix[0]).length;
      noter((await evaluer(`document.querySelectorAll("main article").length`)) === n, `filtre « ${choix[1]} » : ${n} carte(s), rien d'autre`);
      noter((await texte()).includes("Nos formations, avec Frank Simo"), "avec un filtre, nos formations restent en tête");
      await toucher("Tout (");
    }
  }

  // 4. Petit téléphone (360 points).
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  await ouvrir("/emploi?onglet=attente");
  if (await voir("Nos formations, avec Frank Simo")) {
    await attendre(800);
    await largeurTenue("petit téléphone (360 points), onglet « En attendant »", 360);
    await capturer("02-petit-telephone", 360);
  }

  // 5. Une personne du Sénégal : nos formations toujours en premier, puis le Sénégal.
  etat.pays = "SN";
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await ouvrir("/emploi?onglet=attente");
  if (await voir("Les autres opportunités au Sénégal")) {
    const t = await texte();
    noter(t.indexOf("Atelier Smart Gain IA") < t.indexOf("Les autres opportunités au Sénégal"), "Sénégal : l'atelier en premier, puis les opportunités du Sénégal");
    await capturer("03-en-attendant-senegal");
  }
  etat.pays = "CM";

  // 6. Admin (ordinateur) : aperçu de nos formations, liste, ajout, retrait.
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await ouvrir("/admin/contenu#opportunites");
  if (await voir("Nos formations : toujours en premier")) {
    noter(true, "admin : onglet « Opportunités » avec l'aperçu de nos formations");
    await voir("Atelier Smart Gain IA");
    const t = await texte();
    noter(t.includes("Smart Book → Admin → Formations") && t.includes("Smart Book → Admin → Smart Gain IA"), "admin : liens pour modifier nos formations dans Smart Book");
    noter((await evaluer(`document.querySelectorAll("main li").length`)) > TOUTES.length / 2, "admin : la liste des opportunités s'affiche");
    await capturer("04-admin", 1280);
    await toucher("Ajouter une opportunité");
    if (await voir("Nouvelle opportunité")) {
      await ecrire("Titre", "Formation essai aux métiers du numérique");
      await ecrire("Organisme", "Organisme d'essai");
      await ecrire("Lien de la page officielle", "https://exemple.invalid/programme");
      await ecrire("Date limite", "2027-01-31");
      await toucher("Ajouter et mettre en ligne");
      if (await voir("est ajoutée et en ligne")) {
        noter(recus.fiche?.titre === "Formation essai aux métiers du numérique" && recus.fiche?.pays === "CM" && recus.fiche?.type === "formation" && recus.fiche?.date_limite === "2027-01-31", "admin : l'ajout envoie le bon titre, le pays, le type et la date limite");
      }
    }
    const avant = TOUTES.filter((o) => !o.publie).length;
    await toucher("Retirer");
    if (await voir("est retirée")) noter(TOUTES.filter((o) => !o.publie).length === avant + 1, "admin : « Retirer » retire bien une opportunité");
    await capturer("05-admin-apres", 1280);
  }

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
