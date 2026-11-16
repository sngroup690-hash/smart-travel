// Essai à l'écran des guides des destinations, SANS compte : Edge sans fenêtre, format téléphone.
//   node scripts/regard-guide.mjs <adresse du site> <dossier des captures> [code du pays, DE par défaut]
// Une session de démonstration est posée dans le navigateur d'essai ; les appels à la base sont interceptés et
// rendus par une copie locale de tv_guides et tv_guide (supabase/migrations/011_tv_guides.sql), nourrie par les
// fichiers de recherche (recherche/<PAYS>.json, SAVOIR.json, LOCAL-CM.json) : les mêmes qui ont rempli la base.
// Ce que l'essai prouve : les écrans (guide ouvert pendant l'essai, guide fermé après, liste, tableau de bord).
// Ce qu'il ne prouve pas : la règle de la base, contrôlée à part en SQL avec des comptes simulés puis annulés.
// Le profil d'Edge est créé sur E: et supprimé à la fin.

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [site, dossier, codeVoulu = "DE"] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-guide.mjs <adresse du site> <dossier des captures> [code du pays]");
mkdirSync(dossier, { recursive: true });
const RACINE = new URL("../", import.meta.url);
const lire = (chemin) => JSON.parse(readFileSync(new URL(chemin, RACINE), "utf8"));
const CODES = ["DE", "CA", "FR", "BE", "LU", "IT", "GB", "AU", "TR", "CN"];
const ADRESSES = { DE: "allemagne", CA: "canada", FR: "france", BE: "belgique", LU: "luxembourg", IT: "italie", GB: "royaume-uni", AU: "australie", TR: "turquie", CN: "chine" };

// ---------------------------------------------------------------- Copie locale de tv_guide
const SAVOIR = lire("recherche/SAVOIR.json").savoir;
const VOLS = lire("recherche/LOCAL-CM.json").vols;
const etat = { ouvert: true, acces: "ESSAI", paye: false };
const LIEN_GROUPE = "https://chat.whatsapp.com/EssaiFictif1234567890";
const rattachements = [];
const FORMULE = { code: "complet", nom: "Complet", prix: 1500, jours: 30 };

function guide(code) {
  const r = lire(`recherche/${code}.json`);
  const savoir = SAVOIR.filter((s) => s.destination === code);
  const vol = VOLS.find((v) => v.destination === code);
  const ouvert = etat.ouvert;
  const parcours = r.parcours.map((p) => ({
    projet: p.projet,
    nomVisa: p.nom_visa,
    resume: p.resume,
    departExact: true,
    nbEtapes: p.etapes.length,
    ...(ouvert
      ? { conditions: p.conditions, preuveFonds: p.preuve_fonds, fraisVisa: p.frais_visa, autresFrais: p.autres_frais, delai: p.delai_jours, testLangue: p.test_langue, motifsRefus: p.motifs_refus, conseils: p.conseils_terrain, arnaques: p.arnaques, sources: p.sources_officielles, verifieLe: r.verifie_le, etapes: p.etapes }
      : {}),
  }));
  return {
    ouvert,
    telechargement: etat.paye,
    groupe: { ouvert: etat.paye, existe: true, lien: etat.paye ? LIEN_GROUPE : null, reglage: null },
    parrainageSeuil: 50,
    acces: etat.acces,
    formule: FORMULE,
    destination: { code, nom: r.nom, devise: r.devise, verifieLe: r.verifie_le },
    depart: "CM",
    maDestination: code === codeVoulu,
    monProjet: code === codeVoulu ? "TRAVAIL" : null,
    parcours,
    vol: vol ? { depuis: vol.depuis, min: vol.prix_aller_simple_min, max: vol.prix_aller_simple_max, devise: vol.devise, note: vol.note, source: vol.source, compagnies: vol.compagnies } : null,
    installation: ouvert ? r.installation : [],
    cv: ouvert ? r.cv : null,
    portails: ouvert ? r.portails_emploi : [],
    incertains: ouvert ? r.points_incertains : [],
    savoir: ouvert ? savoir : [],
    sommaire: {
      parcours: parcours.length,
      etapes: parcours.reduce((n, p) => n + p.nbEtapes, 0),
      installation: r.installation.length,
      portails: r.portails_emploi.length,
      incertains: r.points_incertains.length,
      conseils: savoir.filter((s) => s.type === "conseil").length,
      erreurs: savoir.filter((s) => s.type !== "conseil").length,
    },
  };
}

const regles = {
  tv_guide: (p) => {
    const code = String(p.p_destination ?? "").toUpperCase();
    return CODES.includes(code) ? guide(code) : { erreur: { code: "22023", message: "Ce guide n'existe pas.", details: null, hint: null } };
  },
  tv_guides: () => ({
    ouvert: etat.ouvert,
    acces: etat.acces,
    maDestination: codeVoulu,
    formule: FORMULE,
    destinations: [codeVoulu, ...CODES.filter((c) => c !== codeVoulu)].map((c) => {
      const g = guide(c);
      return { code: c, nom: g.destination.nom, verifieLe: g.destination.verifieLe, parcours: g.sommaire.parcours, etapes: g.sommaire.etapes, conseils: SAVOIR.filter((s) => s.destination === c).length };
    }),
  }),
  tv_parrainage: () => ({ code: "57MP5SP", valides: 12, seuil: 50, jours: 30, paliers: 0, prochain: 50, completPaye: etat.paye, completFin: null, recompenses: [] }),
  tv_parrainage_lier: (p) => {
    rattachements.push(p.p_code);
    return { lie: true, raison: "", paliersOfferts: 0 };
  },
  tv_feuille: () => ({ profil: true, acces: etat.acces, essaiFin: new Date(Date.now() + 5 * 86400000).toISOString(), abonnementFin: null, etapesGratuites: 2, procedure: null, etapes: [] }),
};

const UTILISATEUR = randomUUID();
const PROFIL = () => ({
  user_id: UTILISATEUR, nom: "Essai", telephone: "+237600000000", projet: "TRAVAIL", pays_depart: "CM", ville_depart: "Douala", destination: codeVoulu, diplome: "LICENCE", domaine: "Informatique",
  experience_ans: 3, langues: ["Français"], passeport: true, passeport_expire: null, situation: "CELIBATAIRE", enfants: 0, capital: 3000000, devise: "XAF", capital_eur: 4573, duree_sejour: null,
  essai_fin: new Date(Date.now() + (etat.acces === "ESSAI" ? 5 : -1) * 86400000).toISOString(), cree_le: new Date().toISOString(), maj_le: new Date().toISOString(),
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
const profil = mkdtempSync(join(dossierProfils, "profil-guide-"));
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
    await attendre(500);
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
  const voir = (morceau, ms) => attendreQue(`(document.querySelector("main")?.innerText ?? "").replace(/\\u00a0/g, " ").includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
  const toucher = async (morceau) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("main button, main a")].find((x) => x.innerText.replace(/\\s+/g, " ").trim() === ${JSON.stringify(morceau)} || x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(300);
    return ok;
  };
  const ouvrir = async (adresse) => {
    await envoyer("Page.navigate", { url: `${site}${adresse}` });
    await attendre(1200);
  };
  /** Rien ne dépasse de l'écran : ni la page, ni un bloc qui déborderait à droite. */
  const largeurTenue = async (quoi, largeur) => {
    const debord = await evaluer(`document.documentElement.scrollWidth`);
    const blocs = await evaluer(`[...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > ${largeur} + 1 && getComputedStyle(e).position !== "fixed").length`);
    noter(debord <= largeur && blocs === 0, `${quoi} : rien ne dépasse en largeur (${debord} points pour ${largeur}, ${blocs} bloc(s) hors écran)`);
  };

  const adresse = ADRESSES[codeVoulu];
  const g0 = guide(codeVoulu);

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Log.enable");
  await envoyer("Network.enable");
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await ouvrir("/hors-ligne");
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);

  // 1. Tableau de bord : l'entrée vers les guides.
  await ouvrir("/accueil");
  if (await voir("Le guide de votre destination")) noter(true, "tableau de bord : l'entrée « Le guide de votre destination » est là");

  // 2. Pendant l'essai : la liste des dix guides, la destination de la personne en premier.
  await ouvrir("/guide");
  if (await voir("Un guide pour chaque pays")) {
    await voir("Votre destination");
    const t = await texte();
    const liens = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll('main a[href^="/guide/"]')].map((a) => a.getAttribute("href")))`));
    noter(liens.length === 10 && liens[0] === `/guide/${ADRESSES[codeVoulu]}` && t.includes("Pendant votre essai gratuit, tous les guides sont ouverts"), `liste pendant l'essai : ${liens.length} guides, ${liens[0]} en premier, mention de l'essai`);
    await capturer("01-liste-essai");
    await largeurTenue("liste des guides", 390);
  }

  // 3. Pendant l'essai : le guide se lit en entier, mais en lecture seule (ni PDF, ni copie, ni impression ; filigrane).
  await ouvrir(`/guide/${adresse}`);
  if (await voir("Sommaire")) {
    await voir("Toutes les sources");
    const t = await texte();
    const attendus = ["L'essentiel", "Avant le départ : votre visa", "À l'arrivée : s'installer", "Trouver du travail", "Erreurs et arnaques à éviter", "À vérifier avant de partir"];
    noter(attendus.every((a) => t.includes(a)), `essai : les chapitres sont tous lisibles (${attendus.length} vérifiés)`);
    noter(t.includes("Lecture seule pendant votre essai") && t.includes("PDF réservé à la formule Complet") && !t.includes("Enregistrer en PDF"), "essai : lecture seule annoncée, pas de bouton PDF");
    const protege = await evaluer(`(() => { const a = document.querySelector("main article"); const s = getComputedStyle(a); return { filigrane: Boolean(a.querySelector("[data-filigrane]")), selection: s.userSelect || s.webkitUserSelect }; })()`);
    noter(protege.filigrane && protege.selection === "none", `essai : filigrane posé, sélection du texte retirée (${protege.selection})`);
    const copie = await evaluer(`(() => { const e = new Event("copy", { bubbles: true, cancelable: true }); document.querySelector("main article p").dispatchEvent(e); return e.defaultPrevented; })()`);
    noter(copie === true, "essai : la copie est refusée");
    noter(t.includes("Réservé aux abonnés Complet (1 500 FCFA)") && t.includes("Ou invitez 50 personnes") && !t.includes("Rejoindre le groupe"), "essai : groupe WhatsApp réservé aux abonnés, parrainage proposé");
    await capturer("02-guide-essai-lecture-seule");
    await largeurTenue("guide en lecture seule", 390);
    // L'impression n'imprime qu'un message.
    await envoyer("Emulation.setEmulatedMedia", { media: "print" });
    const imprime = await evaluer(`({ cache: [...document.body.children].every((e) => getComputedStyle(e).display === "none"), message: getComputedStyle(document.body, "::after").content })`);
    noter(imprime.cache && /réservés à la formule Complet/.test(imprime.message), "essai : l'impression (PDF) ne montre qu'un message");
    await envoyer("Emulation.setEmulatedMedia", { media: "" });
    // Page en arrière-plan : le guide se masque, puis revient.
    await evaluer(`window.dispatchEvent(new Event("blur"))`);
    await attendre(300);
    const masque = (await texte()).includes("Guide masqué");
    await evaluer(`window.dispatchEvent(new Event("focus"))`);
    await attendre(300);
    noter(masque && !(await texte()).includes("Guide masqué"), "essai : le guide se masque quand la page passe en arrière-plan, et revient");
  }

  // 4. Après paiement (formule Complet) : tout, plus le PDF et le groupe WhatsApp.
  etat.acces = "ACTIF";
  etat.paye = true;
  await ouvrir(`/guide/${adresse}`);
  if (await voir("Sommaire")) {
    await voir("Toutes les sources");
    const t = await texte();
    const attendus = ["L'essentiel", "Avant le départ : votre visa", "À l'arrivée : s'installer", "Trouver du travail", "Erreurs et arnaques à éviter", "À vérifier avant de partir"];
    noter(attendus.every((a) => t.includes(a)), `guide ouvert : les chapitres sont là (${attendus.length} vérifiés)`);
    noter(t.includes("Votre projet") && t.includes(g0.parcours.find((p) => p.projet === "TRAVAIL").nomVisa), "guide ouvert : le parcours « Travail » de la personne est choisi d'abord");
    noter(t.includes("Le budget") && t.includes("Les délais") && t.includes("Les étapes, dans l'ordre") && /\d+ étapes/.test(t), "avant le départ : budget, délais et étapes");
    noter(t.includes(g0.installation[0].titre) && t.includes(g0.cv.format.slice(0, 30)), "installation et CV à la forme du pays");
    noter(!g0.sommaire.conseils || (t.includes("Les conseils de Frank Simo") && t.includes("Tirés du livre")), "les conseils tirés des livres de Frank, rangés par livre");
    noter(t.includes("Enregistrer en PDF") && t.includes("Poser une question"), "boutons « Enregistrer en PDF » et « Poser une question »");
    // Les taux du jour arrivent un peu après la page : on leur laisse quelques secondes.
    const compterConvertis = `[...document.querySelectorAll("main .montant")].map((e) => e.innerText).filter((x) => /environ .*\\d/.test(x)).length`;
    const debutConversion = Date.now();
    while (Date.now() - debutConversion < 15000 && !((await evaluer(compterConvertis)) > 0)) await attendre(300);
    const montants = await evaluer(`[...document.querySelectorAll("main .montant")].map((e) => e.innerText).filter((x) => /\\d/.test(x)).length`);
    const convertis = await evaluer(compterConvertis);
    noter(montants > 3 && convertis > 0, `montants affichés (${montants}), dont ${convertis} avec leur conversion`);
    if (!convertis) console.log(`      taux vus par la page : ${await evaluer(`fetch("/api/taux").then((r) => r.json()).then((j) => Object.keys(j.taux ?? {}).join(",")).catch((e) => String(e))`)} | exemple : ${await evaluer(`document.querySelector("main .montant")?.innerText`)}`);
    await capturer("03-guide-paye");
    await largeurTenue("guide ouvert", 390);
    // Changer de projet : le chapitre « Avant le départ » suit.
    await toucher("Études");
    await attendre(400);
    const t2 = await texte();
    noter(t2.includes(g0.parcours.find((p) => p.projet === "ETUDES").nomVisa.slice(0, 40)), "changer de projet : le parcours « Études » s'affiche");
    // Ouvrir la deuxième étape.
    const avant = (await texte()).length;
    await evaluer(`(() => { const b = [...document.querySelectorAll("main button[aria-expanded]")][1]; b?.click(); })()`);
    await attendre(300);
    noter((await texte()).length > avant, "une étape s'ouvre d'un toucher");
    // Les liens de source sont sûrs.
    const liens = JSON.parse(await evaluer(`JSON.stringify([...document.querySelectorAll('main a[target="_blank"]')].map((a) => [a.href, a.rel]))`));
    noter(liens.length > 5 && liens.every(([h, r]) => h.startsWith("https://") && r.includes("noopener")), `${liens.length} liens de source, tous sécurisés et ouverts à part`);
    // L'impression cache la barre du bas et le haut de page.
    await envoyer("Emulation.setEmulatedMedia", { media: "print" });
    const cache = await evaluer(`[...document.querySelectorAll("nav")].every((n) => getComputedStyle(n).display === "none") && [...document.querySelectorAll("[data-sans-impression]")].every((n) => getComputedStyle(n).display === "none")`);
    noter(cache === true, "impression (PDF) : barre d'onglets et boutons cachés");
    await capturer("03b-guide-impression");
    await envoyer("Emulation.setEmulatedMedia", { media: "" });
  }

  if (await voir("Rejoindre le groupe")) {
    const lien = await evaluer(`[...document.querySelectorAll("main a")].find((a) => a.innerText.includes("Rejoindre le groupe"))?.href`);
    const filigrane = await evaluer(`Boolean(document.querySelector("main [data-filigrane]"))`);
    noter(lien === LIEN_GROUPE && !filigrane, "payé : bouton « Rejoindre le groupe » vers le lien WhatsApp, plus de filigrane");
  }

  // 5. Inviter : le lien, le partage sur WhatsApp, l'avancement.
  await ouvrir("/parrainage");
  if (await voir("Invitez, et la formule Complet vous est offerte")) {
    await voir("12 sur 50");
    const t = await texte();
    const wa = await evaluer(`[...document.querySelectorAll("main a")].find((a) => a.innerText.includes("Partager sur WhatsApp"))?.href ?? ""`);
    noter(t.includes("/invitation/57MP5SP") && t.includes("Encore 38 inscriptions") && wa.startsWith("https://wa.me/?text=") && decodeURIComponent(wa).includes("/invitation/57MP5SP"), "inviter : le lien, 12 sur 50, « Encore 38 », partage WhatsApp prêt");
    await capturer("07-inviter");
    await largeurTenue("page Inviter", 390);
  }

  // 6. Arrivée par un lien d'invitation, puis rattachement dès que la personne est dans son espace.
  await ouvrir("/invitation/57mp5sp");
  if (await voir("Un proche vous invite à préparer votre départ")) {
    // Le texte arrive avant que la page soit prête : on laisse au code le temps d'être gardé.
    await attendreQue(`String(localStorage.getItem("tv-parrain")).includes("57MP5SP")`, "code gardé dans le téléphone", 8000);
    const garde = await evaluer(`localStorage.getItem("tv-parrain")`);
    noter(String(garde).includes("57MP5SP"), "invitation : le code est gardé dans le téléphone");
    const apercu = await evaluer(`({ titre: document.querySelector('meta[property="og:title"]')?.content, image: document.querySelector('meta[property="og:image"]')?.content })`);
    noter(apercu.titre === "Votre invitation Smart TRAVEL" && /apercu\.jpg/.test(apercu.image ?? ""), "invitation : aperçu du lien partagé (titre et image)");
    await capturer("08-invitation");
    await ouvrir("/accueil");
    await voir("Invitez vos proches");
    const debutAttente = Date.now();
    while (Date.now() - debutAttente < 8000 && !rattachements.length) await attendre(250);
    await attendre(500);
    noter(rattachements[0] === "57MP5SP" && (await evaluer(`localStorage.getItem("tv-parrain")`)) === null, "rattachement : le nouvel inscrit est rattaché à son parrain, puis le code est oublié");
  }

  // 7. Essai terminé, sans la formule Complet : l'essentiel, le sommaire chiffré et l'offre.
  etat.ouvert = false;
  etat.acces = "EXPIRE";
  etat.paye = false;
  await ouvrir(`/guide/${adresse}`);
  if (await voir("Sommaire")) {
    await voir("est réservé à la formule Complet");
    const t = await texte();
    noter(t.includes("L'essentiel") && t.includes(g0.parcours[0].nomVisa.slice(0, 30)), "guide fermé : le chapitre « L'essentiel » reste lisible");
    noter(t.includes("1 500 FCFA") && t.includes("pour 30 jours") && t.includes("Voir la formule Complet"), "guide fermé : l'offre à 1 500 FCFA pour 30 jours, avec le lien vers l'abonnement");
    noter(!t.includes("Les étapes, dans l'ordre") && !t.includes("Toutes les sources") && !t.includes(g0.installation[0].texte.slice(0, 40)), "guide fermé : rien du contenu réservé n'est affiché");
    noter(new RegExp(`${g0.sommaire.etapes} étapes détaillées`).test(t), `guide fermé : le sommaire dit ce que contient le guide (${g0.sommaire.etapes} étapes détaillées)`);
    noter(t.includes("Ou invitez 50 personnes : la formule vous est offerte") && !t.includes("Rejoindre le groupe"), "guide fermé : parrainage proposé, groupe fermé");
    await capturer("04-guide-ferme");
    await largeurTenue("guide fermé", 390);
  }
  await ouvrir("/guide");
  if (await voir("Un guide pour chaque pays")) {
    await voir("Chaque guide est réservé");
    noter((await texte()).includes("Le premier chapitre de chaque guide reste ouvert à tous"), "liste fermée : l'offre en haut, les cartes avec un cadenas");
    await capturer("05-liste-fermee");
  }

  // 5. Petit téléphone (360 points) : rien ne dépasse, guide ouvert.
  etat.ouvert = true;
  etat.acces = "ACTIF";
  etat.paye = true;
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  for (const c of [codeVoulu, "GB", "CN"]) {
    await ouvrir(`/guide/${ADRESSES[c]}`);
    if (await voir("Toutes les sources")) await largeurTenue(`petit téléphone, guide ${c}`, 360);
  }
  await capturer("06-petit-guide", 360);

  // 6. Une adresse inconnue répond « introuvable ».
  await ouvrir("/guide/atlantide");
  await attendre(800);
  noter(/404|introuvable|n'existe pas/i.test(await texte()) || /404/.test(String(await evaluer("document.title"))), "adresse de guide inconnue : page introuvable");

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
