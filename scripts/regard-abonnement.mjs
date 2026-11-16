// Contrôle à l'écran de l'abonnement et de la fiche de contact, dans Edge sans fenêtre, au format téléphone.
//   node scripts/regard-abonnement.mjs <adresse du site> <dossier des captures>
// Le compte, la base et le paiement sont SIMULÉS dans ce navigateur d'essai : aucun compte n'est créé, aucune
// demande de paiement ne part vers le relais (seule la liste des moyens de paiement est lue pour de vrai).
// Le profil temporaire d'Edge est créé sur E: et supprimé à la fin.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [site, dossier] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-abonnement.mjs <adresse du site> <dossier des captures>");
mkdirSync(dossier, { recursive: true });

// ---------------------------------------------------------------- Fausse base, faux paiement
const UTILISATEUR = randomUUID();
const JOUR = 86_400_000;
const dans = (jours) => new Date(Date.now() + jours * JOUR).toISOString();
const OFFRE = {
  formules: [
    { code: "essentiel", nom: "Essentiel", prix_fcfa: 1000, jours: 30, niveau: 1, description: "Votre dossier de départ, étape par étape, avec le conseiller IA." },
    { code: "complet", nom: "Complet", prix_fcfa: 1500, jours: 30, niveau: 2, description: "Tout Smart TRAVEL : le dossier, l'emploi, le CV et les langues." },
  ],
  reglages: { jours_essai: 7, etapes_gratuites: 2, conseiller_jour: 15, conseiller_jour_expire: 2, emploi_offres_expire: 3, langues_entrainement_jour: 10, langues_examens_expire: 0 },
};
const etat = {
  profil: {
    user_id: UTILISATEUR, nom: "", telephone: "", projet: "ETUDES", pays_depart: "CM", ville_depart: "Douala", destination: "CA", diplome: "LICENCE", domaine: "Informatique",
    experience_ans: 2, langues: ["Français", "Anglais"], passeport: true, passeport_expire: "2030-01-01", situation: "CELIBATAIRE", enfants: 0, capital: 5000000, devise: "XAF",
    capital_eur: 7622.45, duree_sejour: null, essai_fin: dans(5), cree_le: dans(-2), maj_le: dans(-2),
  },
  abonnement: { acces: "ESSAI", complet: true, niveau: 0, essai_fin: dans(5), expire_le: null, complet_le: null },
  paiements: [],
  verifications: 0,
  inscriptions: [],
  ecritures: [],
};

const base64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const expire = Math.floor(Date.now() / 1000) + 3600;
const SESSION = {
  access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: UTILISATEUR, role: "authenticated", aud: "authenticated", exp: expire, email: "essai@exemple.invalid" })}.simulation`,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expire,
  refresh_token: "simulation",
  // Comme un ancien compte SMART : un nom et un numéro sans « + », qui servent seulement à préremplir la fiche.
  user: { id: UTILISATEUR, aud: "authenticated", role: "authenticated", email: "essai@exemple.invalid", app_metadata: {}, user_metadata: { nom: "frank", telephone: "237690118754" }, created_at: new Date().toISOString() },
};

/** Ce que la « base » d'essai et le « relais » d'essai répondent. `null` = laisser passer la vraie requête. */
function repondre(url, methode, corps) {
  const u = new URL(url);
  const chemin = u.pathname;
  if (methode === "OPTIONS") return { code: 204, corps: "" };
  if (chemin === "/api/paiement") {
    if (methode === "GET" && u.searchParams.get("operateurs")) return null;
    if (methode === "POST") {
      const demande = JSON.parse(corps || "{}");
      etat.paiements.push(demande);
      etat.verifications = 0;
      const f = OFFRE.formules.find((x) => x.code === demande.formule);
      return { code: 200, corps: JSON.stringify({ reference: randomUUID(), jeton: "jeton-de-suivi", statut: "pending", lien: null, montant: f?.prix_fcfa, formule: f?.code }) };
    }
    // Suivi : en attente deux fois, puis réussi ; la formule payée devient alors active.
    etat.verifications++;
    if (etat.verifications < 3) return { code: 200, corps: JSON.stringify({ statut: "en_cours" }) };
    const payee = etat.paiements.at(-1)?.formule;
    etat.abonnement = payee === "complet"
      ? { acces: "ACTIF", complet: true, niveau: 2, essai_fin: etat.abonnement.essai_fin, expire_le: dans(35), complet_le: dans(35) }
      : { acces: "ACTIF", complet: false, niveau: 1, essai_fin: etat.abonnement.essai_fin, expire_le: dans(35), complet_le: null };
    return { code: 200, corps: JSON.stringify({ statut: "reussi" }) };
  }
  if (chemin === "/rest/v1/rpc/tv_offre") return { code: 200, corps: JSON.stringify(OFFRE) };
  if (chemin === "/rest/v1/rpc/tv_mon_abonnement") return { code: 200, corps: JSON.stringify(etat.abonnement) };
  // Démarches locales : réservées à l'essai et aux formules payantes ; sinon les titres seulement (migration 010).
  if (chemin === "/rest/v1/rpc/tv_demarches_titres") {
    return { code: 200, corps: JSON.stringify({ ouvert: etat.abonnement.acces !== "EXPIRE", demarches: [{ code: "PASSEPORT", titre: "Demander le passeport biométrique" }, { code: "CASIER", titre: "Obtenir l'extrait de casier judiciaire" }, { code: "LEGALISATION", titre: "Faire légaliser ses diplômes" }], lieux: 56 }) };
  }
  if (chemin === "/rest/v1/tv_demarches") {
    etat.lecturesDemarches = (etat.lecturesDemarches ?? 0) + 1;
    return { code: 200, corps: JSON.stringify(etat.abonnement.acces === "EXPIRE" ? [] : [{ id: randomUUID(), pays: "CM", code: "PASSEPORT", ordre: 1, titre: "Demander le passeport biométrique", description: "Pré-enrôlement en ligne puis rendez-vous.", cout: { montant: 110000, devise: "XAF" }, delai: "48 heures", pieces: ["Acte de naissance"], ou: "Centre des passeports, Yaoundé", en_ligne: "", pieges: [], sources: [], publie: true }]) };
  }
  if (chemin === "/rest/v1/tv_profils") {
    if (methode === "GET") return { code: 200, corps: JSON.stringify(etat.profil ? [etat.profil] : []) };
    const ligne = JSON.parse(corps || "{}");
    etat.ecritures.push({ methode, ligne });
    // Même règle que la base : un nom, et un numéro avec l'indicatif.
    const fusion = { ...(etat.profil ?? { user_id: UTILISATEUR, essai_fin: dans(7), cree_le: dans(0) }), ...ligne };
    if (String(fusion.nom ?? "").trim().length < 2) return { code: 400, corps: JSON.stringify({ code: "23514", message: "Indiquez votre nom.", details: null, hint: null }) };
    if (!/^\+[1-9][0-9]{7,14}$/.test(String(fusion.telephone ?? ""))) return { code: 400, corps: JSON.stringify({ code: "23514", message: "Indiquez votre numéro WhatsApp avec l'indicatif du pays (exemple : +237 6 77 12 34 56).", details: null, hint: null }) };
    etat.profil = fusion;
    return { code: methode === "POST" ? 201 : 204, corps: "" };
  }
  if (chemin === "/auth/v1/signup") {
    etat.inscriptions.push(JSON.parse(corps || "{}"));
    // Comme un projet qui demande de confirmer l'e-mail : le compte existe, la connexion viendra après.
    return { code: 200, corps: JSON.stringify({ id: randomUUID(), aud: "authenticated", role: "authenticated", email: "nouveau@exemple.invalid", identities: [{ id: "1" }], user_metadata: {} }) };
  }
  if (chemin.startsWith("/auth/v1/logout")) return { code: 204, corps: "" };
  if (chemin.startsWith("/auth/v1/token")) return { code: 200, corps: JSON.stringify(SESSION) };
  if (chemin.startsWith("/auth/v1/")) return { code: 200, corps: JSON.stringify(SESSION.user) };
  if (chemin.startsWith("/rest/v1/rpc/")) return { code: 200, corps: "null" };
  return { code: 200, corps: "[]" };
}

// ---------------------------------------------------------------- Edge sans fenêtre
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9300 + Math.floor(Math.random() * 400);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profilEdge = mkdtempSync(join(dossierProfils, "profil-abonnement-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Sans ces réglages, un profil neuf télécharge en arrière-plan des centaines de Mo de composants inutiles ici.
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];
let edge;
for (const chemin of EDGE) {
  if (!existsSync(chemin)) continue;
  edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, `--remote-debugging-port=${port}`, `--user-data-dir=${profilEdge}`, "--window-size=390,844", "about:blank"], { stdio: "ignore" });
  break;
}
if (!edge) throw new Error("Edge introuvable");

const constats = [];
const erreursPage = [];
const noter = (ok, quoi) => {
  constats.push({ ok: Boolean(ok), quoi });
  console.log(`${ok ? "OK    " : "ÉCHEC "} ${quoi}`);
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
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && attentes.has(d.id)) {
      attentes.get(d.id)(d.result ?? d.error);
      attentes.delete(d.id);
    } else if (d.method === "Fetch.requestPaused") {
      const { requestId, request } = d.params;
      const r = repondre(request.url, request.method, request.postData);
      if (!r) return void envoyer("Fetch.continueRequest", { requestId });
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
    }
  };
  const evaluer = async (expression) => (await envoyer("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  // Les montants sont écrits avec des espaces insécables : on les ramène à des espaces simples pour comparer.
  const texte = async () => String((await evaluer(`document.body.innerText`)) ?? "").replace(/[\u00a0\u202f]/g, " ");
  const voir = async (morceau, ms = 20000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if ((await texte()).includes(morceau)) return noter(true, `on lit « ${morceau} »`);
      await attendre(400);
    }
    noter(false, `on devrait lire « ${morceau} »`);
    console.log("      page : " + (await texte()).replace(/\n+/g, " | ").slice(0, 700));
  };
  const absent = async (morceau) => noter(!(await texte()).includes(morceau), `on ne lit pas « ${morceau} »`);
  const toucher = async (morceau) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("button, a")].find((x) => x.innerText.replace(/[\\u00a0\\u202f]/g, " ").trim().includes(${JSON.stringify(morceau)}) && !x.disabled); if (!e) return false; e.click(); return true; })()`);
    noter(ok, `on touche « ${morceau} »`);
    await attendre(700);
  };
  const ecrire = async (selecteur, valeur) => {
    const ok = await evaluer(`(() => { const e = document.querySelector(${JSON.stringify(selecteur)}); if (!e) return false; const poser = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set; poser.call(e, ${JSON.stringify(valeur)}); e.dispatchEvent(new Event(e.tagName === "SELECT" ? "change" : "input", { bubbles: true })); return true; })()`);
    if (!ok) noter(false, `case « ${selecteur} » introuvable`);
    await attendre(300);
  };
  const valeur = (selecteur) => evaluer(`document.querySelector(${JSON.stringify(selecteur)})?.value ?? null`);
  const capturer = async (nom) => {
    await attendre(600);
    const hauteur = Math.min(7000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
    const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: hauteur, scale: 1 } });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const sansDebordement = async (largeur, quoi) => {
    await envoyer("Emulation.setDeviceMetricsOverride", { width: largeur, height: 800, deviceScaleFactor: 2, mobile: true });
    await attendre(500);
    const trop = await evaluer(`document.documentElement.scrollWidth - window.innerWidth`);
    noter(trop <= 1, `${quoi} : rien ne dépasse à ${largeur} px de large`);
    await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  };
  const ouvrir = async (chemin) => {
    await envoyer("Page.navigate", { url: `${site}${chemin}` });
    await attendre(1500);
  };

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Network.enable");
  // Le navigateur d'essai ne passe pas par le cache de l'application installable : chaque appel est vu.
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }, { urlPattern: "*/api/paiement*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // Session de démonstration : posée avant le premier affichage, dans ce navigateur d'essai seulement.
  await ouvrir("/hors-ligne");
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);

  // 1. Compte déjà créé, sans numéro WhatsApp : la fenêtre le demande avant tout.
  console.log("\n1. Compte sans numéro WhatsApp");
  await ouvrir("/abonnement");
  await voir("Comment vous joindre ?");
  await absent("Tout votre dossier");
  noter((await valeur("#fc-nom")) === "frank", "le nom connu du compte est prérempli");
  noter((await valeur("#fc-numero")) === "690118754", "le numéro connu du compte est prérempli, sans l'indicatif");
  await capturer("1-fenetre-contact");
  await ecrire("#fc-numero", "");
  await toucher("Continuer");
  await voir("Indiquez votre numéro WhatsApp.");
  await ecrire("#fc-numero", "690 11 87");
  // Le message d'erreur s'efface dès que la personne corrige la case.
  await absent("Indiquez votre numéro WhatsApp.");
  await toucher("Continuer");
  await voir("compte 9 chiffres");
  noter(etat.ecritures.length === 0, "rien n'est envoyé à la base tant que la fiche est incomplète");
  await ecrire("#fc-nom", "  Frank   Simo ");
  await ecrire("#fc-numero", "6 90 11 87 54");
  await toucher("Continuer");
  await voir("Tout votre dossier, jusqu'au départ");
  noter(etat.profil.nom === "Frank Simo" && etat.profil.telephone === "+237690118754", `la fiche gardée est « ${etat.profil.nom} », ${etat.profil.telephone}`);

  // 2. Essai en cours : les trois niveaux.
  console.log("\n2. Essai en cours : les trois niveaux");
  await voir("Essai gratuit : 5 jours restants");
  for (const morceau of ["Gratuit", "0 FCFA", "Essentiel", "1 000 FCFA", "Complet", "1 500 FCFA", "par mois", "Les 2 premières étapes de la feuille de route", "Le conseiller IA : 2 questions par jour", "Emploi : 3 offres visibles",
    "Le conseiller IA : 15 questions par jour", "Votre CV au format du pays d'arrivée", "Le guide complet de chaque destination", "Choisir Essentiel", "Choisir Complet"]) await voir(morceau, 4000);
  await voir("La liste des démarches dans votre ville, sans le détail", 4000);
  await voir("Les démarches dans votre ville : adresses, prix et pièces, avec la carte", 4000);
  await absent("€");
  await capturer("2-abonnement-essai");
  await sansDebordement(360, "abonnement");
  await sansDebordement(320, "abonnement");
  // Pendant l'essai, les démarches locales sont ouvertes.
  await ouvrir("/demarches");
  await voir("Où aller, et combien ça coûte");
  await toucher("Papiers à réunir");
  await voir("Demander le passeport biométrique");
  await absent("Réservé à la formule Essentiel");
  await ouvrir("/abonnement");
  await voir("Choisir Complet");

  // 3. Paiement de la formule Complet.
  console.log("\n3. Paiement Mobile Money");
  await toucher("Choisir Complet");
  await voir("Payer la formule Complet");
  await voir("les 30 jours payés commencent à la fin de l'essai");
  noter((await valeur('input[autocomplete="tel-national"]')) === "690118754", "le numéro WhatsApp est proposé comme numéro de paiement");
  await attendre(4000);
  const page3 = await texte();
  noter(/Opérateur reconnu d'après le numéro : .*Orange/i.test(page3), "l'opérateur est reconnu d'après le numéro (Orange)" + (/Aucun moyen de paiement|Recherche des moyens/.test(page3) ? " — la liste des moyens de paiement n'a pas été reçue" : ""));
  await capturer("3-paiement");
  await sansDebordement(360, "paiement");
  await toucher("Payer 1 500 FCFA");
  await voir("Validez sur votre téléphone");
  await voir("Une demande de paiement de 1 500 FCFA arrive sur votre téléphone");
  await capturer("4-attente");
  const demande = etat.paiements.at(-1) ?? {};
  noter(Object.keys(demande).every((c) => ["jeton", "formule", "operateur", "pays", "telephone", "otp"].includes(c)), `la demande de paiement ne porte ni prix ni durée (${Object.keys(demande).join(", ")})`);
  noter(demande.formule === "complet" && demande.pays === "CM" && demande.jeton === SESSION.access_token, "elle porte la formule, le pays et le jeton de connexion");
  await voir("Paiement reçu : votre formule Complet est active", 30000);
  await voir("Ouvrir ma feuille de route");
  await capturer("5-reussite");

  // 4. Essai terminé, sans formule.
  console.log("\n4. Essai terminé, sans formule");
  etat.abonnement = { acces: "EXPIRE", complet: false, niveau: 0, essai_fin: dans(-2), expire_le: null, complet_le: null };
  etat.profil.essai_fin = dans(-2);
  await ouvrir("/abonnement");
  await voir("Votre essai est terminé. Vous êtes en formule gratuite.");
  await voir("Votre niveau");
  await capturer("6-gratuit");
  // Les démarches locales sont réservées à la formule Essentiel : il ne reste que les titres.
  const lecturesAvant = etat.lecturesDemarches ?? 0;
  await ouvrir("/demarches");
  await voir("Réservé à la formule Essentiel");
  await voir("Les démarches à prévoir");
  await voir("Obtenir l'extrait de casier judiciaire");
  await voir("56 lieux vérifiés");
  await voir("Voir les formules");
  await absent("Papiers à réunir");
  await absent("110 000");
  noter((etat.lecturesDemarches ?? 0) === lecturesAvant, "l'écran verrouillé ne demande pas le détail des démarches à la base");
  await capturer("6b-demarches-reservees");
  await sansDebordement(360, "démarches réservées");

  // 5. Formule Essentiel active : passage à Complet.
  console.log("\n5. Passage d'Essentiel à Complet");
  etat.abonnement = { acces: "ACTIF", complet: false, niveau: 1, essai_fin: dans(-2), expire_le: dans(20), complet_le: null };
  await ouvrir("/abonnement");
  await voir("Formule Essentiel active jusqu'au");
  await voir("Votre formule");
  await voir("Prolonger Essentiel");
  await toucher("Passer à Complet");
  await voir("Vos jours Essentiel déjà payés ne sont pas perdus");
  await capturer("7-essentiel-vers-complet");

  // 6. Profil : coordonnées et abonnement.
  console.log("\n6. Profil");
  await ouvrir("/profil");
  await voir("Mes coordonnées");
  await voir("+237 6 90 11 87 54");
  await voir("Mon abonnement");
  await voir("Voir les formules");
  await capturer("8-profil");
  await sansDebordement(360, "profil");

  // 7. Création de compte : nom et numéro WhatsApp obligatoires, rangés dans le compte.
  console.log("\n7. Création de compte");
  await evaluer(`localStorage.removeItem("tv-session")`);
  await evaluer(`localStorage.setItem("tv-reponses-v1", ${JSON.stringify(JSON.stringify({ projet: "ETUDES", paysDepart: "SN", villeDepart: "Dakar", destination: "FR", diplome: "BAC", domaine: "", experienceAns: null, langues: ["Français"], passeport: false, passeportExpire: null, situation: "CELIBATAIRE", enfants: 0, capital: 2000000, devise: "XOF", duree: null }))})`);
  await ouvrir("/accueil");
  await voir("Retrouvez votre plan");
  await absent("Numéro WhatsApp");
  await toucher("Créer un compte");
  await voir("Votre nom");
  await voir("Numéro WhatsApp");
  noter((await valeur("#co-pays")) === "SN", "le pays du numéro suit le pays de départ du questionnaire (Sénégal)");
  await toucher("Créer mon compte");
  await voir("Indiquez votre nom.");
  await ecrire("#co-nom", "Awa Ndiaye");
  await ecrire("#co-numero", "77 123 45 67");
  await ecrire("#co-email", "nouveau@exemple.invalid");
  await ecrire("#co-mdp", "motdepasse-essai");
  await capturer("9-creation-compte");
  await sansDebordement(360, "création de compte");
  await toucher("Créer mon compte");
  await voir("Compte créé.");
  const inscription = etat.inscriptions.at(-1) ?? {};
  noter(inscription.data?.nom === "Awa Ndiaye" && inscription.data?.telephone === "+221771234567" && inscription.data?.source === "smarttravel",
    `le compte reçoit le nom, le numéro avec l'indicatif et la source (${JSON.stringify(inscription.data ?? null)})`);

  noter(erreursPage.length === 0, `aucune erreur dans les pages${erreursPage.length ? " : " + erreursPage.slice(0, 3).join(" ; ") : ""}`);
  ws.close();
} finally {
  // Edge lance plusieurs processus : on les arrête tous, puis on supprime le profil temporaire.
  if (process.platform === "win32" && edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
  else edge.kill();
  for (let i = 0; i < 20; i++) {
    await attendre(1000);
    try {
      rmSync(profilEdge, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
      if (!existsSync(profilEdge)) break;
    } catch {
      // Un fichier encore tenu par Edge : on réessaie.
    }
  }
}

const echecs = constats.filter((c) => !c.ok);
console.log(`\n${constats.length - echecs.length} constats bons sur ${constats.length}. Captures : ${dossier}`);
if (echecs.length) {
  console.log("À revoir :\n" + echecs.map((c) => " - " + c.quoi).join("\n"));
  process.exitCode = 1;
}
