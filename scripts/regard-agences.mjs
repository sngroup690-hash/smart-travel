// Essai à l'écran des agences partenaires, SANS compte : Edge sans fenêtre, format téléphone puis ordinateur.
//   node scripts/regard-agences.mjs <adresse du site> <dossier des captures>
// Une session de démonstration est posée dans le navigateur d'essai ; les appels à la base sont interceptés et
// rendus par une copie locale des fonctions de supabase/migrations/018_tv_agences.sql (mêmes règles, même calcul
// de commission). Ce que l'essai prouve : les écrans (inscription, demande de billet, espace agence, admin, liens
// posés sur les pages qui parlent de vols). Ce qu'il ne prouve pas : la règle de la base, contrôlée à part en SQL
// avec des comptes simulés puis annulés. Le profil d'Edge est créé sur E: et supprimé à la fin.

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [site, dossier] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-agences.mjs <adresse du site> <dossier des captures>");
mkdirSync(dossier, { recursive: true });

// ---------------------------------------------------------------- Copie locale des fonctions de la base
const TAUX = 3;
const FIXE = 0;
const VERSEMENT = "La commission due se règle chaque mois par Mobile Money à Smart TRAVEL.";
const etat = { connecte: false, admin: false, profil: false };
const agences = [
  // Deux fiches d'annuaire simulées (dans la vraie base : agences relevées sur des pages publiques).
  { id: randomUUID(), nom: "Annuaire Voyages Bonanjo", pays: "CM", ville: "Douala", quartier: "Bonanjo, rue Essai", telephone: "+237677000077", email: null, statut: "repertoriee", reduction_pourcent: 0, commission_pourcent: 0, commission_fixe_fcfa: 0, user_id: null, source: "https://exemple.invalid/annuaire", verifie_le: "2026-11-16", cree_le: new Date().toISOString(), destinations: [] },
  { id: randomUUID(), nom: "Annuaire Tours Bastos", pays: "CM", ville: "Yaoundé", quartier: "Bastos", telephone: null, email: null, statut: "repertoriee", reduction_pourcent: 0, commission_pourcent: 0, commission_fixe_fcfa: 0, user_id: null, source: "https://exemple.invalid/annuaire2", verifie_le: "2026-11-16", cree_le: new Date().toISOString(), destinations: [] },
];
const demandes = [];
const recus = {};
const UTILISATEUR = randomUUID();
const EMAIL = "agence-essai@exemple.invalid";
const erreur = (message, code = "22023") => ({ erreur: { code, message, details: null, hint: null } });
const commission = (prix, p, f, passagers) => Math.round((prix * p) / 100) + f * Math.max(1, passagers);
const publique = (a) => ({ id: a.id, nom: a.nom, pays: a.pays, ville: a.ville, quartier: a.quartier, iata: a.iata, compagnies: a.compagnies, destinations: a.destinations, reduction_pourcent: a.reduction_pourcent });
const totaux = (liste) => ({
  demandes: liste.length,
  nouvelles: liste.filter((d) => d.statut === "nouvelle").length,
  billets: liste.filter((d) => d.statut === "billet_emis").length,
  ventes_fcfa: liste.filter((d) => d.statut === "billet_emis").reduce((n, d) => n + d.prix_fcfa, 0),
  commission_due: liste.filter((d) => d.statut === "billet_emis" && !d.commission_payee_le).reduce((n, d) => n + d.commission_fcfa, 0),
  commission_payee: liste.filter((d) => d.statut === "billet_emis" && d.commission_payee_le).reduce((n, d) => n + d.commission_fcfa, 0),
  sans_agence: liste.filter((d) => !d.agence_id && d.statut !== "annulee").length,
});
const monAgence = () => agences.find((a) => a.user_id === UTILISATEUR) ?? null;

const regles = {
  tv_agences_conditions: () => ({ commission_pourcent: TAUX, commission_fixe_fcfa: FIXE, reduction_minimum: 0, versement: VERSEMENT, agences: agences.filter((a) => a.statut === "validee").length }),
  tv_agences_annuaire: () => agences.filter((a) => a.statut === "repertoriee").map((a) => ({ id: a.id, nom: a.nom, pays: a.pays, ville: a.ville, adresse: a.quartier, site: null, source: a.source, verifie_le: a.verifie_le, iata: null })),
  tv_agences_publiques: () => agences.filter((a) => a.statut === "validee").map(publique),
  tv_agence_inscrire: ({ p }) => {
    recus.inscription = p;
    if (!etat.connecte) return erreur("permission denied for function tv_agence_inscrire", "42501");
    if (!p.accepte) return erreur("Acceptez les conditions du partenariat pour envoyer votre inscription.");
    if (!/^\+[0-9]{10,15}$/.test(p.telephone)) return erreur("Écrivez un numéro WhatsApp avec l'indicatif du pays (exemple : +237 6 77 12 34 56).");
    const reduction = Number(String(p.reduction ?? "").replace(",", "."));
    if (!(reduction > 0) || reduction > 50) return erreur("Indiquez la réduction que vous accordez aux voyageurs Smart TRAVEL (en % du prix du billet, plus de 0).");
    const a = { id: randomUUID(), ...p, reduction_pourcent: reduction, email: EMAIL, statut: "en_attente", motif: "", commission_pourcent: TAUX, commission_fixe_fcfa: FIXE, user_id: UTILISATEUR, cree_le: new Date().toISOString(), valide_le: null };
    agences.push(a);
    return { id: a.id, nom: a.nom, statut: a.statut, email: a.email };
  },
  tv_billet_demander: ({ p }) => {
    recus.demande = p;
    if (!/^\+[0-9]{10,15}$/.test(p.telephone)) return erreur("Écrivez votre numéro WhatsApp avec l'indicatif du pays (exemple : +237 6 77 12 34 56).");
    const a = p.agence ? agences.find((x) => x.id === p.agence && x.statut === "validee") : null;
    if (p.agence && !a) return erreur("Cette agence n'est plus disponible. Choisissez-en une autre.", "P0002");
    const d = {
      id: randomUUID(), reference: `ST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, agence_id: a?.id ?? null, nom: p.nom, telephone: p.telephone, email: p.email || null,
      depart_pays: p.depart_pays, depart_ville: p.depart_ville, destination: p.destination, ville_arrivee: p.ville_arrivee, date_depart: p.date_depart || null, date_retour: p.date_retour || null,
      passagers: p.passagers, message: p.message, statut: "nouvelle", prix_fcfa: null, commission_fcfa: null, commission_pourcent: null, commission_fixe_fcfa: null, billet_emis_le: null,
      commission_payee_le: null, note_agence: null, cree_le: new Date().toISOString(),
    };
    demandes.unshift(d);
    return { reference: d.reference, agence: a ? { nom: a.nom, ville: a.ville, telephone: a.telephone } : null };
  },
  tv_agence_mon_espace: () => {
    const a = monAgence();
    if (!a) return { email: EMAIL, agence: null };
    const liste = demandes.filter((d) => d.agence_id === a.id);
    return { email: EMAIL, agence: { ...a }, versement: VERSEMENT, demandes: liste, totaux: totaux(liste) };
  },
  tv_agence_demande_maj: ({ p_id, p_statut, p_prix, p_note }) => {
    const a = monAgence();
    const d = demandes.find((x) => x.id === p_id && x.agence_id === a?.id);
    if (!a || a.statut !== "validee") return erreur("Votre agence doit être validée par Smart TRAVEL pour traiter des demandes.", "42501");
    if (!d) return erreur("Demande introuvable.", "P0002");
    recus.maj = { p_statut, p_prix };
    if (p_statut === "billet_emis") {
      if (!(p_prix > 0)) return erreur("Écrivez le prix total payé pour le billet, en FCFA.");
      Object.assign(d, { statut: p_statut, prix_fcfa: p_prix, commission_pourcent: a.commission_pourcent, commission_fixe_fcfa: a.commission_fixe_fcfa, commission_fcfa: commission(p_prix, a.commission_pourcent, a.commission_fixe_fcfa, d.passagers), billet_emis_le: new Date().toISOString(), note_agence: p_note });
    } else Object.assign(d, { statut: p_statut, prix_fcfa: null, commission_fcfa: null, billet_emis_le: null });
    return d;
  },
  tv_est_admin: () => etat.admin,
  tv_admin_agences: () => ({
    agences: agences.map((a) => {
      const l = demandes.filter((d) => d.agence_id === a.id);
      const t = totaux(l);
      return { ...a, demandes: t.demandes, billets: t.billets, ventes_fcfa: t.ventes_fcfa, commission_due: t.commission_due, commission_payee: t.commission_payee };
    }),
    demandes: demandes.map((d) => ({ ...d, agence_nom: agences.find((a) => a.id === d.agence_id)?.nom ?? null })),
    totaux: totaux(demandes),
    reglages: [
      { cle: "agences_reduction_minimum_pourcent", valeur: 0, note: "" },
      { cle: "agences_commission_fixe_fcfa", valeur: FIXE, note: "" },
      { cle: "agences_commission_pourcent", valeur: TAUX, note: "" },
      { cle: "agences_versement", valeur: VERSEMENT, note: "" },
    ],
  }),
  tv_admin_agence_statut: ({ p_id, p_statut, p_motif }) => {
    const a = agences.find((x) => x.id === p_id);
    if (!a) return erreur("Agence introuvable.", "P0002");
    if (p_statut === "validee" && !a.user_id) return erreur("Cette agence ne s'est pas encore inscrite : envoyez-lui le lien travel.smartbookcm.com/agences.", "42501");
    Object.assign(a, { statut: p_statut, motif: p_motif ?? "", valide_le: p_statut === "validee" ? new Date().toISOString() : a.valide_le });
    return a;
  },
  tv_admin_demande_attribuer: ({ p_id, p_agence }) => {
    const d = demandes.find((x) => x.id === p_id);
    Object.assign(d, { agence_id: p_agence, statut: "nouvelle" });
    return d;
  },
};

const PROFIL = () => ({
  user_id: UTILISATEUR, nom: "Awa Voyageuse", telephone: "+237699000002", projet: "ETUDES", pays_depart: "CM", ville_depart: "Douala", destination: "CA", diplome: "LICENCE", domaine: "Informatique",
  experience_ans: 1, langues: ["Français"], passeport: true, passeport_expire: null, situation: "CELIBATAIRE", enfants: 0, capital: 3000000, devise: "XAF", capital_eur: 4573, duree_sejour: null,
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
  if (chemin.endsWith("/rest/v1/tv_profils")) return { code: 200, corps: JSON.stringify(etat.profil ? [PROFIL()] : []) };
  if (chemin.startsWith("/auth/v1/")) return etat.connecte ? { code: 200, corps: JSON.stringify(SESSION.user) } : { code: 401, corps: "{}" };
  return { code: 200, corps: "[]" };
}

const base64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const expire = Math.floor(Date.now() / 1000) + 3600;
const SESSION = {
  access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: UTILISATEUR, role: "authenticated", aud: "authenticated", exp: expire, email: EMAIL })}.simulation`,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expire,
  refresh_token: "simulation",
  user: { id: UTILISATEUR, aud: "authenticated", role: "authenticated", email: EMAIL, app_metadata: {}, user_metadata: { nom: "Jean Essai" }, created_at: new Date().toISOString() },
};

// ---------------------------------------------------------------- Edge sans fenêtre
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9300 + Math.floor(Math.random() * 400);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profil = mkdtempSync(join(dossierProfils, "profil-agences-"));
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
    } else if (d.method === "Log.entryAdded" && d.params.entry.level === "error" && !/status of 40[01]/.test(d.params.entry.text)) {
      erreursPage.push(`${d.params.entry.text} ${d.params.entry.url ?? ""}`);
    }
  };
  const evaluer = async (expression) => (await envoyer("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const texte = async () => String((await evaluer(`document.body.innerText`)) ?? "").replace(/[\u00a0\u202f]/g, " ");
  let largeurEcran = 390;
  const capturer = async (nom) => {
    await attendre(500);
    const hauteur = Math.min(9000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
    const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: largeurEcran, height: hauteur, scale: 1 } });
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
  const voir = (morceau, ms) => attendreQue(`document.body.innerText.replace(/[\\u00a0\\u202f]/g, " ").includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
  const toucher = async (morceau) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("button, a, summary")].filter((x) => x.offsetParent !== null).find((x) => x.innerText.replace(/\\s+/g, " ").trim() === ${JSON.stringify(morceau)}) ?? [...document.querySelectorAll("button, a, summary")].filter((x) => x.offsetParent !== null).find((x) => x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(400);
    return ok;
  };
  /** Remplit le champ dont l'étiquette commence par `libelle` (comme le ferait une personne). */
  const remplir = async (libelle, valeur) => {
    const ok = await evaluer(`(() => {
      const l = [...document.querySelectorAll("label")].find((x) => x.innerText.replace(/\\s+/g, " ").trim().startsWith(${JSON.stringify(libelle)}));
      const e = l && (document.getElementById(l.htmlFor) || l.querySelector("input, select, textarea"));
      if (!e) return false;
      const proto = e.tagName === "SELECT" ? HTMLSelectElement.prototype : e.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(e, ${JSON.stringify(valeur)});
      e.dispatchEvent(new Event(e.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
      return true;
    })()`);
    if (!ok) noter(false, `champ introuvable : « ${libelle} »`);
    await attendre(150);
  };
  const cocher = async (morceau) => {
    const ok = await evaluer(`(() => { const l = [...document.querySelectorAll("label")].find((x) => x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); const c = l?.querySelector("input"); if (!c) return false; c.click(); return true; })()`);
    if (!ok) noter(false, `case introuvable : « ${morceau} »`);
    await attendre(150);
  };
  const ouvrir = async (adresse) => {
    await envoyer("Page.navigate", { url: `${site}${adresse}` });
    await attendre(1500);
  };
  const largeurTenue = async (quoi) => {
    const debord = await evaluer(`document.documentElement.scrollWidth`);
    const blocs = await evaluer(`[...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > ${largeurEcran} + 1 && getComputedStyle(e).position !== "fixed" && e.closest("[aria-label='Simulation de départ']") === null).length`);
    noter(debord <= largeurEcran && blocs === 0, `${quoi} : rien ne dépasse en largeur (${debord} points pour ${largeurEcran}, ${blocs} bloc(s) hors écran)`);
  };
  const poserSession = async (oui) => {
    await ouvrir("/hors-ligne");
    await evaluer(oui ? `localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})` : `localStorage.removeItem("tv-session")`);
    etat.connecte = oui;
  };

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Log.enable");
  await envoyer("Network.enable");
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // 1. Page publique des agences, sans compte.
  await poserSession(false);
  await ouvrir("/agences");
  if (await voir("Nous vendons vos billets d'avion à nos voyageurs")) {
    await voir("3 % du prix du billet");
    const t = await texte();
    noter(t.includes("Comment ça marche") && t.includes("Vous encaissez vous-même") && t.includes(VERSEMENT), "agences : étapes, encaissement par l'agence et versement lus en base");
    noter(t.includes("Étape 1 sur 2") && t.includes("Continuer"), "agences sans compte : le compte de l'agence d'abord (nom + e-mail)");
    noter(
      t.includes("Les conditions du partenariat") && t.includes("Smart TRAVEL vend vos billets") && t.includes("Une réduction pour les voyageurs Smart TRAVEL") && t.includes("La commission de Smart TRAVEL est de 3 % du prix du billet"),
      "politique du partenariat : Smart TRAVEL vend les billets avec une réduction pour ses voyageurs et reçoit 3 %",
    );
    await capturer("01-agences-sans-compte");
    await largeurTenue("page des agences");
  }

  // 2. Demande de billet d'un visiteur sans compte, aucune agence encore validée.
  await ouvrir("/billet?destination=CA");
  if (await voir("Achetez votre billet auprès d'une agence partenaire")) {
    await voir("Smart TRAVEL choisit pour vous une agence vérifiée");
    const dest = await evaluer(`(() => { const l = [...document.querySelectorAll("label")].find((x) => x.innerText.startsWith("Destination")); return document.getElementById(l.htmlFor).value; })()`);
    noter(dest === "CA", `billet : la destination de la page (Canada) est déjà choisie (${dest})`);
    await remplir("Ville de départ", "Douala");
    if (await voir("Autres agences de voyage : Cameroun")) {
      const t2 = await texte();
      const ordre = t2.indexOf("Annuaire Voyages Bonanjo") < t2.indexOf("Annuaire Tours Bastos");
      const carte = await evaluer(`[...document.querySelectorAll("a")].some((a) => a.href.startsWith("https://www.google.com/maps/search/") && decodeURIComponent(a.href).includes("Annuaire Voyages Bonanjo"))`);
      noter(ordre && carte && !t2.includes("+237677000077") && t2.includes("pas encore"), "billet : annuaire des agences du pays, ville du voyageur d'abord, lien de carte, sans numéro, « pas encore partenaires »");
    }
    await capturer("02-billet-vide");
    await largeurTenue("demande de billet");
    await remplir("Ville de départ", "");
    await toucher("Envoyer ma demande de billet");
    noter(await voir("Écrivez la ville d'où vous partez.", 4000), "billet : une ville de départ manquante est signalée en français");
    await remplir("Ville de départ", "Douala");
    await remplir("Votre nom", "Paul Visiteur");
    await remplir("Votre numéro WhatsApp", "6 99 00 00 03");
    await toucher("Envoyer ma demande de billet");
    if (await voir("Demande envoyée")) {
      const t = await texte();
      noter(/ST-[A-Z0-9]{6}/.test(t) && t.includes("Smart TRAVEL transmet votre demande à une agence partenaire vérifiée"), "billet sans agence : référence ST-… donnée, Smart TRAVEL transmet");
      noter(recus.demande?.telephone === "+237699000003" && recus.demande?.destination === "CA" && recus.demande?.agence === null, `billet : numéro mis au format international (${recus.demande?.telephone}), destination CA, sans agence`);
      await capturer("03-billet-envoye-sans-agence");
    }
  }

  // 3. Une agence s'inscrit (compte de démonstration déjà ouvert).
  await poserSession(true);
  await ouvrir("/agences");
  if (await voir("Étape 2 sur 2", 30000)) {
    const t = await texte();
    noter(t.includes(EMAIL) && t.includes("Changer de compte"), "agences avec compte : le compte de l'agence est rappelé, on peut en changer");
    await remplir("Nom de l'agence", "Essai Voyages Akwa");
    await remplir("Ville", "Douala");
    await remplir("Quartier ou adresse", "Akwa, rue Joffre");
    await remplir("Nom du responsable", "Jean Essai");
    await remplir("Numéro WhatsApp de l'agence", "677 00 00 01");
    await remplir("Compagnies que vous vendez", "Air France, Brussels Airlines");
    await cocher("accréditée IATA");
    await toucher("Canada");
    await toucher("Envoyer mon inscription");
    noter(await voir("Indiquez la réduction que vous accordez aux voyageurs Smart TRAVEL", 4000), "inscription : refusée sans réduction pour les voyageurs Smart TRAVEL");
    await remplir("Réduction accordée aux voyageurs Smart TRAVEL", "2,5");
    await toucher("Envoyer mon inscription");
    noter(await voir("Acceptez les conditions du partenariat", 4000), "inscription : refusée tant que les conditions ne sont pas acceptées");
    await capturer("04-inscription-remplie");
    await cocher("J'ai lu les");
    await toucher("Envoyer mon inscription");
    if (await voir("Inscription reçue pour Essai Voyages Akwa")) {
      noter(recus.inscription?.telephone === "+237677000001" && recus.inscription?.iata === true && recus.inscription?.destinations?.join() === "CA" && recus.inscription?.accepte === true && recus.inscription?.reduction === "2,5", `inscription envoyée : ${recus.inscription?.telephone}, IATA, destinations ${recus.inscription?.destinations?.join()}, réduction ${recus.inscription?.reduction} %`);
      await capturer("05-inscription-recue");
    }
  }

  // 4. Espace agence pendant la vérification.
  await ouvrir("/agences/espace");
  if (await voir("En cours de vérification")) {
    noter((await texte()).includes("Les demandes des voyageurs arriveront ici dès la validation"), "espace agence : en attente, rien à traiter encore");
    noter((await texte()).includes("réduction pour les voyageurs Smart TRAVEL : 2,5 %"), "espace agence : la réduction accordée est rappelée");
    await capturer("06-espace-en-attente");
    await largeurTenue("espace agence en attente");
  }

  // 5. L'administrateur valide l'agence et confie la demande sans agence.
  etat.admin = true;
  await ouvrir("/admin/agences");
  if (await voir("Agences partenaires", 30000)) {
    await voir("Essai Voyages Akwa");
    const menu = await evaluer(`[...document.querySelectorAll("nav a")].some((a) => a.getAttribute("href") === "/admin/agences")`);
    noter(menu === true, "admin : l'onglet « Agences » est dans le menu");
    noter((await texte()).includes("À vérifier (1)"), "admin : l'agence attend sa vérification");
    await capturer("07-admin-a-verifier");
    await largeurTenue("admin agences");
    await toucher("Valider");
    if (await voir("Agence validée : elle apparaît maintenant aux voyageurs.")) noter(agences.find((a) => a.nom === "Essai Voyages Akwa")?.statut === "validee", "admin : agence validée");
    await toucher("Annuaire, à inviter");
    if (await voir("Annuaire Voyages Bonanjo")) {
      const invite = await evaluer(`[...document.querySelectorAll("a")].find((a) => a.innerText.includes("Inviter sur WhatsApp"))?.href ?? ""`);
      const message = decodeURIComponent(invite);
      noter(invite.startsWith("https://wa.me/237677000077?text=") && message.includes("nous vendons vos billets à nos voyageurs, avec une réduction") && message.includes("3 % du prix du billet"), "admin : invitation WhatsApp d'une agence de l'annuaire avec la politique (réduction + 3 %)");
      await capturer("07b-admin-annuaire");
      await toucher("Retirer de l'annuaire");
      if (await voir("est retirée de l'annuaire.")) noter(agences.find((a) => a.nom === "Annuaire Voyages Bonanjo")?.statut === "refusee", "admin : une agence peut être retirée de l'annuaire");
    }
    await toucher("Sans agence");
    await evaluer(`(() => { const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.text.includes("Essai Voyages Akwa"))); const v = [...s.options].find((o) => o.text.includes("Essai Voyages Akwa")).value; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, v); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await attendre(200);
    await toucher("Confier");
    if (await voir("Demande confiée à l'agence.")) noter(demandes.every((d) => d.agence_id === agences.find((a) => a.nom === "Essai Voyages Akwa")?.id), "admin : la demande sans agence est confiée à l'agence validée");
  }
  etat.admin = false;

  // 6. Une voyageuse (profil Douala → Canada) choisit l'agence validée.
  etat.profil = true;
  await ouvrir("/billet?destination=CA");
  if (await voir("Essai Voyages Akwa")) {
    const pre = await evaluer(`(() => { const v = (l) => { const x = [...document.querySelectorAll("label")].find((y) => y.innerText.startsWith(l)); return document.getElementById(x.htmlFor).value; }; return { nom: v("Votre nom"), tel: v("Votre numéro WhatsApp"), ville: v("Ville de départ") }; })()`);
    noter(pre.nom === "Awa Voyageuse" && pre.tel === "+237699000002" && pre.ville === "Douala", `billet : nom, numéro et ville préremplis depuis le profil (${pre.nom}, ${pre.tel}, ${pre.ville})`);
    noter((await texte()).includes("-2,5 % avec Smart TRAVEL"), "billet : la réduction de l'agence partenaire est affichée");
    await cocher("Essai Voyages Akwa");
    await remplir("Passagers", "2");
    await toucher("Envoyer ma demande de billet");
    if (await voir("Écrire à Essai Voyages Akwa sur WhatsApp")) {
      const lien = await evaluer(`[...document.querySelectorAll("a")].find((a) => a.innerText.includes("Écrire à Essai Voyages Akwa")).href`);
      const ref = demandes[0].reference;
      noter(lien.startsWith("https://wa.me/237677000001?text=") && decodeURIComponent(lien).includes(ref) && decodeURIComponent(lien).includes("Réduction Smart TRAVEL : 2,5 %"), `billet avec agence : lien WhatsApp vers l'agence, message avec la référence ${ref} et la réduction`);
      noter((await texte()).includes("Réduction Smart TRAVEL : 2,5 % sur le prix du billet"), "billet : la réduction est rappelée au voyageur avec sa référence");
      await capturer("08-billet-envoye-agence");
    }
  }
  etat.profil = false;

  // 7. L'agence note le billet émis : la commission se calcule.
  await ouvrir("/agences/espace");
  if (await voir("Demandes de billet")) {
    await voir("Awa Voyageuse");
    noter((await texte()).includes("Douala → Montréal, Canada"), "espace agence : la demande arrive avec le trajet");
    await toucher("Mettre à jour");
    await remplir("Prix total payé par le voyageur", "850000");
    noter(await voir("25 500 FCFA", 4000), "espace agence : la commission prévue s'affiche (3 % de 850 000 = 25 500 FCFA)");
    await toucher("Billet émis");
    await toucher("Billets émis");
    if (await voir("commission Smart TRAVEL : 25 500 FCFA")) {
      noter(recus.maj?.p_statut === "billet_emis" && recus.maj?.p_prix === 850000, "espace agence : billet émis envoyé avec le prix");
      noter((await texte()).includes("Commission à verser"), "espace agence : total de la commission à verser");
      await capturer("09-espace-billet-emis");
      await largeurTenue("espace agence avec ventes");
    }
  }

  // 8. Les liens posés là où le site parle de vols (pages rendues par le serveur, vraies données).
  await poserSession(false);
  await ouvrir("/destinations/ca");
  await attendre(1500);
  const lienPays = await evaluer(`[...document.querySelectorAll("a")].some((a) => a.getAttribute("href") === "/billet?destination=CA")`);
  const lienPied = await evaluer(`[...document.querySelectorAll("footer a")].some((a) => a.getAttribute("href") === "/agences")`);
  noter(lienPays === true, "page du Canada : lien « Acheter mon billet auprès d'une agence partenaire »");
  noter(lienPied === true, "pied des pages publiques : lien « Agences de voyage : devenez partenaire »");
  await ouvrir("/");
  await attendre(3000);
  const lienAccueil = await evaluer(`[...document.querySelectorAll("a")].filter((a) => (a.getAttribute("href") ?? "").startsWith("/billet")).length`);
  noter(lienAccueil >= 2, `accueil : ${lienAccueil} liens vers l'achat du billet (simulation de départ, tableau des pays)`);

  // 9. Ordinateur : la page des agences et l'admin restent nets en grand.
  largeurEcran = 1280;
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await ouvrir("/agences");
  if (await voir("Comment ça marche")) {
    await capturer("10-agences-ordinateur");
    await largeurTenue("page des agences (ordinateur)");
  }
  etat.admin = true;
  await poserSession(true);
  await ouvrir("/admin/agences");
  if (await voir("Commission de Smart TRAVEL", 30000)) {
    await capturer("11-admin-ordinateur");
    await largeurTenue("admin agences (ordinateur)");
  }

  const graves = erreursPage.filter((e) => !/favicon|manifest|service ?worker|sw\.js|Failed to load resource/i.test(e));
  noter(graves.length === 0, `aucune erreur dans les pages${graves.length ? ` : ${graves.slice(0, 3).join(" | ")}` : ""}`);
  ws.close();
} finally {
  edge.kill();
  spawnSync("taskkill", ["/F", "/T", "/PID", String(edge.pid)], { stdio: "ignore" });
  await attendre(800);
  try {
    rmSync(profil, { recursive: true, force: true });
  } catch {
    // Edge garde parfois un fichier ouvert quelques secondes.
  }
}

const echecs = constats.filter((c) => c.startsWith("ÉCHEC")).length;
console.log(`\n${constats.length - echecs} constats bons sur ${constats.length}. Captures : ${dossier}`);
process.exit(echecs ? 1 : 0);
