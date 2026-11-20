// Contrôle à l'écran du tableau de bord des administrateurs, dans Edge sans fenêtre.
//   node scripts/regard-admin.mjs <site> <dossier des captures>
// Trois situations : personne non connectée, compte connecté non administrateur, administrateur.
// ATTENTION : la session et les réponses de la base sont SIMULÉES dans ce navigateur d'essai (aucun vrai compte,
// aucune vraie donnée). Cet outil prouve l'affichage et les gestes, pas la sécurité : la sécurité est prouvée
// par les contrôles SQL de la migration 008 (compte administrateur et non administrateur simulés dans la base).
// Le profil d'Edge est créé sur E: et supprimé à la fin.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [site, dossier] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-admin.mjs <site> <dossier des captures>");
mkdirSync(dossier, { recursive: true });

// ---------------------------------------------------------------- Données de démonstration
const UTILISATEUR = "00000000-0000-4000-8000-0000000000ad";
const jour = (n) => new Date(Date.now() + n * 86400000).toISOString();
const CLIENTS = [
  { id: "11111111-1111-4111-8111-111111111111", nom: "aline NGONO", email: "aline.ngono@exemple.invalid", telephone: "+237 6 99 00 11 22", telephone_compte: "", pays_depart: "CM", ville_depart: "Douala", destination: "CA", projet: "ETUDES", acces: "ESSAI", essai_fin: jour(3), abonnement_fin: null, formule: null, niveau: null, cree_le: jour(-4), etapes_faites: 2, etapes_total: 8, derniere_relance: null },
  { id: "22222222-2222-4222-8222-222222222222", nom: "Brice Tchoumi", email: "brice.tchoumi@exemple.invalid", telephone: "+237 6 77 12 34 56", telephone_compte: "", pays_depart: "CM", ville_depart: "Yaoundé", destination: "DE", projet: "TRAVAIL", acces: "ACTIF", essai_fin: jour(-20), abonnement_fin: jour(18), formule: "Complet", niveau: 2, cree_le: jour(-27), etapes_faites: 6, etapes_total: 9, derniere_relance: jour(-2) },
  { id: "33333333-3333-4333-8333-333333333333", nom: "Carine Mballa Essomba de la Très Longue Lignée", email: "carine.mballa.essomba.adresse.tres.longue@exemple.invalid", telephone: "", telephone_compte: "", pays_depart: "CI", ville_depart: "Abidjan", destination: "FR", projet: "TOURISME", acces: "EXPIRE", essai_fin: jour(-6), abonnement_fin: null, formule: null, niveau: null, cree_le: jour(-13), etapes_faites: 0, etapes_total: 7, derniere_relance: null },
];
const paiement = (c, etat, motif, operateur, montant, paye_ensuite = false) => ({
  id: `${c.id.slice(0, 30)}${etat.slice(0, 6).padEnd(6, "0")}`, user_id: c.id, nom: c.nom, email: c.email, telephone_paiement: c.telephone.replace(/\D/g, ""),
  telephone: c.telephone, telephone_compte: "", pays_depart: c.pays_depart, destination: c.destination, projet: c.projet, formule_code: "complet", formule: "Complet",
  niveau: 2, jours: 30, montant_fcfa: montant, operateur, transaction_id: "26112010000012345678", etat, motif, paye_ensuite, cree_le: jour(-1), maj_le: jour(-1), derniere_relance: null,
});
const PAIEMENTS = [
  paiement(CLIENTS[1], "reussi", "", "orange-cm", 5000),
  paiement(CLIENTS[0], "echoue", "Refusé ou annulé sur le téléphone (solde insuffisant, code non saisi ou délai dépassé).", "mtn-cm", 1500),
  paiement(CLIENTS[2], "abandonne", "Demande envoyée au téléphone, jamais validée.", "wave-ci", 5000),
  paiement(CLIENTS[1], "echoue", "La demande n'est pas partie chez l'opérateur (numéro refusé, service de paiement indisponible).", "mtn-cm", 5000, true),
];
const VUE = {
  inscrits: { total: 128, aujourdhui: 6, sept_jours: 41, trente_jours: 128, sans_telephone: 9 },
  par_jour: Array.from({ length: 30 }, (_, i) => ({ jour: new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10), n: i < 12 ? 0 : [1, 3, 2, 5, 4, 8, 6, 9, 12, 7, 5, 11, 14, 9, 13, 10, 3, 6][i - 12] })),
  acces: { essai: 61, actif: 23, expire: 44, essais_fin_proche: 7 },
  abonnes: [{ code: "essentiel", nom: "Essentiel", n: 9 }, { code: "complet", nom: "Complet", n: 14 }],
  revenus: { mois_fcfa: 30000, mois_nombre: 23, mois_avant_fcfa: 0, mois_avant_nombre: 0, total_fcfa: 30000, total_nombre: 23, mois_echecs: 4, mois_en_cours: 1 },
  repartition: {
    destinations: [{ code: "CA", nom: "Canada", n: 52 }, { code: "DE", nom: "Allemagne", n: 31 }, { code: "FR", nom: "France", n: 24 }, { code: "BE", nom: "Belgique", n: 12 }, { code: "GB", nom: "Royaume-Uni", n: 9 }],
    projets: [{ code: "ETUDES", n: 64 }, { code: "TRAVAIL", n: 47 }, { code: "TOURISME", n: 11 }, { code: "LANGUE", n: 6 }],
    departs: [{ code: "CM", n: 109 }, { code: "CI", n: 11 }, { code: "SN", n: 8 }],
  },
  etapes: { total: 312, sept_jours: 96, personnes: 74 },
  candidatures: { total: 38, sept_jours: 15, personnes: 12, par_statut: { envoyee: 20, a_envoyer: 12, entretien: 6 } },
  cv: { remplis: 17, total: 22 },
  langues: { total: 143, termines: 120, examens_blancs: 31, examens_blancs_termines: 26, entrainements: 98, revisions: 14, personnes: 39, sept_jours: 60 },
  offres: { total: 412, actives: 377, sept_jours: 120, derniere_collecte: jour(0), retirees: 3, par_destination: [{ code: "CA", nom: "Canada", n: 180 }, { code: "DE", nom: "Allemagne", n: 140 }, { code: "FR", nom: "France", n: 57 }] },
  relances: { sept_jours: 12, total: 19 },
  calcule_le: jour(0),
};
const FICHE = {
  id: CLIENTS[0].id,
  profil: { user_id: CLIENTS[0].id, nom: "aline NGONO", telephone: "+237 6 99 00 11 22", projet: "ETUDES", pays_depart: "CM", ville_depart: "Douala", destination: "CA", diplome: "BAC", domaine: "Santé", experience_ans: 2, langues: ["Français", "Anglais"], passeport: true, passeport_expire: "2030-05-01", situation: "CELIBATAIRE", enfants: 0, capital: 2500000, devise: "XAF", capital_eur: 3811, essai_fin: jour(3), cree_le: jour(-4), maj_le: jour(-1), duree_sejour: null },
  acces: "ESSAI",
  complet: true,
  compte: { email: "aline.ngono@exemple.invalid", compte_cree_le: jour(-4), derniere_connexion: jour(-1), email_confirme: true },
  compte_smart: { nom: "Aline", telephone: "" },
  abonnement: null,
  paiements: [
    { id: "p1", utilisateur_id: CLIENTS[0].id, formule_code: "complet", montant_fcfa: 1500, jours: 30, operateur: "MTN Mobile Money", telephone: "+237699001122", statut: "echoue", transaction_id: "SEB-48211-AB", cree_le: jour(-1), maj_le: jour(-1), niveau: 2 },
    { id: "p2", utilisateur_id: CLIENTS[0].id, formule_code: "essentiel", montant_fcfa: 1000, jours: 30, operateur: "Orange Money", telephone: "+237699001122", statut: "en_cours", transaction_id: null, cree_le: jour(0), maj_le: jour(0), niveau: 1 },
  ],
  feuille: {
    procedure: { id: "proc1", nom_visa: "Permis d'études du Canada", depart: "CM", depart_exact: true, verifie_le: "2026-11-15" },
    etapes: ["Choisir son programme et son établissement", "Obtenir la lettre d'admission", "Faire le test de langue", "Réunir la preuve de fonds", "Passer la visite médicale", "Déposer la demande de permis d'études", "Donner ses empreintes", "Préparer le départ"].map((titre, i) => ({ id: `e${i}`, ordre: i + 1, titre, faite: i < 2, fait_le: i < 2 ? jour(-3 + i) : null })),
  },
  emploi: { recherche: { metier: "Aide-soignante", alertes: true, mots_cles: ["aide-soignante"] }, candidatures: 2, dernieres: [{ titre: "Préposée aux bénéficiaires", employeur: "CIUSSS de Montréal", statut: "envoyee", maj_le: jour(-1) }], notifications: 1 },
  cv: { rempli: true, maj_le: jour(-2) },
  langues: { total: 3, derniers: [{ mode: "EXAMEN", examen: "tcf-canada", epreuve: "comprehension-ecrite", commence_le: jour(-2), termine_le: jour(-2), questions: 39 }, { mode: "ENTRAINEMENT", examen: "tcf-canada", epreuve: "comprehension-ecrite", commence_le: jour(-3), termine_le: null, questions: 10 }] },
  relances: [],
};
const REGLAGES = {
  reglages: [
    { cle: "conseiller_jour", valeur: 15, note: "Questions au conseiller par jour, pendant l'essai ou avec un abonnement." },
    { cle: "etapes_gratuites", valeur: 2, note: "Nombre d'étapes qui restent ouvertes après la fin de l'essai." },
    { cle: "jours_essai", valeur: 7, note: "Durée de l'essai gratuit, en jours." },
    { cle: "relance_essai", valeur: "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. Vous préparez votre projet pour {destination} et il vous reste {jours} d'essai gratuit. Dites-moi où vous bloquez, je vous réponds.", note: "Message WhatsApp proposé pour une personne en essai gratuit. Mots remplacés tout seuls : {prenom}, {destination}, {projet}, {jours} (exemple : « 3 jours »)." },
  ],
  formules: [
    { code: "essentiel", nom: "Essentiel", jours: 30, description: "Votre dossier de départ, étape par étape, avec le conseiller IA.", ordre: 1, actif: true, prix_fcfa: 1000, niveau: 1 },
    { code: "complet", nom: "Complet", jours: 30, description: "Tout Smart TRAVEL : le dossier, l'emploi, le CV et les langues.", ordre: 2, actif: true, prix_fcfa: 1500, niveau: 2 },
  ],
  colonnes_formules: [["code", "text"], ["nom", "text"], ["jours", "integer"], ["description", "text"], ["ordre", "integer"], ["actif", "boolean"], ["prix_fcfa", "integer"], ["niveau", "smallint"]].map(([nom, type]) => ({ nom, type })),
};
const CONTENU = {
  destinations: [["CA", "Canada"], ["DE", "Allemagne"], ["FR", "France"]].map(([code, nom]) => ({ code, nom, actif: true, verifie_le: "2026-11-15" })),
  parcours: [
    { id: "proc1", depart: "CM", destination: "CA", projet: "ETUDES", nom_visa: "Permis d'études du Canada", publie: true, verifie_le: "2026-11-15", maj_le: jour(-1), etapes: 8, sources: 6, personnes: 31 },
    { id: "proc2", depart: "CM", destination: "DE", projet: "TRAVAIL", nom_visa: "Visa de travail qualifié (Fachkräfteeinwanderung)", publie: true, verifie_le: "2026-11-15", maj_le: jour(-1), etapes: 9, sources: 7, personnes: 18 },
    { id: "proc3", depart: "CM", destination: "FR", projet: "TOURISME", nom_visa: "Visa de court séjour Schengen", publie: false, verifie_le: null, maj_le: jour(-1), etapes: 7, sources: 4, personnes: 5 },
  ],
  demarches: [{ id: "d1", pays: "CM", code: "passeport", ordre: 1, titre: "Faire son passeport", description: "Le passeport biométrique se demande en ligne puis au centre de production.", cout: { montant: 110000, devise: "XAF", detail: "timbre compris" }, delai: "48 heures après l'enrôlement", pieces: ["Acte de naissance", "Carte nationale d'identité"], ou: "Centre national de production des passeports, Yaoundé", en_ligne: "https://www.passcam.cm", pieges: ["Ne payez jamais un intermédiaire devant le centre."], sources: ["https://www.passcam.cm"], publie: true }],
  compte: { etapes: 287, lieux: 56, vols: 10 },
};
const PARCOURS = { id: "proc1", nom_visa: "Permis d'études du Canada", resume: "Le permis d'études se demande en ligne, après la lettre d'admission d'un établissement désigné.", conditions: ["Lettre d'admission d'un établissement désigné", "Preuve de fonds suffisants"], preuve_fonds: { montant: 22895, devise: "CAD", detail: "pour une personne seule, hors frais de scolarité" }, frais_visa: { montant: 150, devise: "CAD" }, autres_frais: [{ libelle: "Biométrie", montant: 85, devise: "CAD" }], delai: { officiel: 63, terrain: null, detail: "varie selon la période" }, test_langue: "TCF Canada ou TEF Canada selon l'établissement", motifs_refus: ["Preuve de fonds insuffisante"], conseils: [{ texte: "Déposez tôt." }], arnaques: ["Aucun agent ne peut garantir un visa."], sources: ["https://www.canada.ca/fr/immigration-refugies-citoyennete.html"], etapes: FICHE.feuille.etapes.map((e) => ({ id: e.id, ordre: e.ordre, titre: e.titre, description: "Ce qu'il faut faire à cette étape.", documents: [], ou: "En ligne", cout: null })) };
const OFFRES = { total: 2, compte: { total: 412, actives: 377, retirees: 3 }, lignes: [
  { id: "o1", source: "guichet-emplois", ref: "a1", destination: "CA", titre: "Préposé ou préposée aux bénéficiaires", employeur: "CIUSSS de Montréal", lieu: "Montréal (Québec)", resume: "Accompagner les résidents dans les soins du quotidien. Formation offerte.", url: "https://exemple.invalid/offre/1", langue: "fr", domaine: "Santé", visa: true, publiee_le: "2026-11-14", cree_le: jour(-2), vue_le: jour(0), active: true, genre: "emploi", retiree: false },
  { id: "o2", source: "arbeitsagentur", ref: "b2", destination: "DE", titre: "Ausbildung Pflegefachmann/-frau", employeur: "Klinikum Nürnberg", lieu: "Nürnberg", resume: "", url: "https://exemple.invalid/offre/2", langue: "de", domaine: "Santé", visa: false, publiee_le: null, cree_le: jour(-5), vue_le: jour(-1), active: false, genre: "formation", retiree: true },
] };
const SAVOIR = { total: 3, compte: { total: 560, publies: 558, retires: 2 }, corrigees: 1, lignes: [
  { id: "s1", type: "conseil", destination: "CA", projets: ["ETUDES"], texte: "Gardez toujours une copie de chaque papier envoyé à l'ambassade.", livre: "Étudier au Canada avec une Bourse — Le Guide Complet 2026", ordre: 1, publie: true, corrigee: true },
  { id: "s2", type: "arnaque", destination: null, projets: [], texte: "Personne ne peut vous vendre un visa garanti : fuyez toute personne qui le promet.", livre: "Synthèse des guides", ordre: 2, publie: true, corrigee: false },
  { id: "s3", type: "erreur", destination: "DE", projets: ["TRAVAIL"], texte: "Ne déposez jamais un dossier incomplet en espérant le compléter plus tard.", livre: "Étudier en Allemagne", ordre: 3, publie: false, corrigee: false },
] };

let estAdmin = true;
const appels = [];
function repondreALaBase(adresse, methode, corps) {
  const chemin = new URL(adresse).pathname;
  if (methode === "OPTIONS") return { code: 200, corps: "" };
  const ok = (v) => ({ code: 200, corps: JSON.stringify(v) });
  const refus = (code, message) => ({ code: 400, corps: JSON.stringify({ code, message, details: null, hint: null }) });
  let p = {};
  try {
    p = corps ? JSON.parse(corps) : {};
  } catch {
    p = {};
  }
  if (chemin.startsWith("/rest/v1/rpc/")) {
    const f = chemin.slice("/rest/v1/rpc/".length);
    if (f === "tv_est_admin") return ok(estAdmin);
    if (f.startsWith("tv_admin_") && !estAdmin) return { code: 403, corps: JSON.stringify({ code: "42501", message: "Réservé aux administrateurs." }) };
    if (f === "tv_admin_vue") return ok(VUE);
    if (f === "tv_admin_clients") {
      const q = String(p.p_recherche ?? "").toLowerCase();
      const lignes = CLIENTS.filter((c) => (!q || `${c.nom} ${c.email} ${c.ville_depart}`.toLowerCase().includes(q)) && (!p.p_acces || c.acces === p.p_acces) && (!p.p_sans_tel || !c.telephone));
      return ok({ total: lignes.length, limite: 50, decalage: 0, lignes });
    }
    if (f === "tv_admin_client") return ok(FICHE);
    if (f === "tv_admin_paiements") {
      const lignes = PAIEMENTS.filter((x) => !p.p_etat || x.etat === p.p_etat || (p.p_etat === "a_relancer" && ["echoue", "abandonne"].includes(x.etat) && !x.paye_ensuite));
      return ok({
        total: lignes.length, limite: 50, decalage: 0,
        onglets: { tous: 4, reussi: 1, echoue: 2, abandonne: 1, en_attente: 0, a_relancer: 2, montant_reussi: 5000 },
        periodes: { jour: { montant: 5000, reussis: 1, echoues: 1, abandonnes: 0, clients: 1 }, semaine: { montant: 5000, reussis: 1, echoues: 2, abandonnes: 1, clients: 1 }, mois: { montant: 5000, reussis: 1, echoues: 2, abandonnes: 1, clients: 1 } },
        operateurs: ["mtn-cm", "orange-cm", "wave-ci"],
        lignes,
      });
    }
    if (f === "tv_admin_relance_noter") return ok({ id: "r1", cree_le: jour(0) });
    if (f === "tv_admin_reglages") return ok(REGLAGES);
    if (f === "tv_admin_reglage_modifier") return typeof p.p_valeur === "number" && p.p_valeur < 0 ? refus("22023", "Valeur refusée : le nombre doit être compris entre 0 et 1 000 000.") : ok({ ...REGLAGES.reglages.find((r) => r.cle === p.p_cle), valeur: p.p_valeur });
    if (f === "tv_admin_formule_modifier") return p.p_champs?.prix_fcfa === 0 ? refus("23514", "Valeur refusée par la base (règle tv_formules_prix_fcfa_check). Un prix doit être supérieur à zéro et une durée comprise entre 1 et 400 jours.") : ok({ ...REGLAGES.formules.find((x) => x.code === p.p_code), ...p.p_champs });
    if (f === "tv_admin_contenu") return ok(CONTENU);
    if (f === "tv_admin_parcours") return ok(PARCOURS);
    if (f === "tv_admin_offres") return ok(OFFRES);
    if (f === "tv_admin_offre_retirer") return ok({ id: p.p_id, retiree: p.p_retirer });
    if (f === "tv_admin_savoir") return ok(SAVOIR);
    if (f === "tv_admin_savoir_modifier")
      return /[0-9]/.test(String(p.p_texte))
        ? refus("23514", "La base refuse cette phrase : elle contient un chiffre. Les conseils tirés des livres ne portent aucun chiffre (ni montant, ni délai, ni date). Écrivez-la sans chiffre.")
        : ok({ id: p.p_id, texte: p.p_texte, publie: true, change: true });
    if (f === "tv_admin_savoir_retirer") return ok({ id: p.p_id, publie: !p.p_retirer });
    return ok(null);
  }
  if (chemin.startsWith("/auth/v1/")) return ok(SESSION.user);
  return ok([]);
}

const base64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const expire = Math.floor(Date.now() / 1000) + 3600;
const SESSION = {
  access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: UTILISATEUR, role: "authenticated", aud: "authenticated", exp: expire, email: "admin@exemple.invalid" })}.simulation`,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expire,
  refresh_token: "simulation",
  user: { id: UTILISATEUR, aud: "authenticated", role: "authenticated", email: "admin@exemple.invalid", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
};

// ---------------------------------------------------------------- Edge sans fenêtre
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9300 + Math.floor(Math.random() * 400);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profil = mkdtempSync(join(dossierProfils, "profil-admin-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];
let edge;
for (const chemin of EDGE) {
  if (!existsSync(chemin)) continue;
  edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
  break;
}
if (!edge) throw new Error("Edge introuvable");

const constats = [];
const erreursPage = [];
const noter = (ok, quoi) => {
  constats.push(`${ok ? "OK   " : "ÉCHEC"} ${quoi}`);
  console.log(constats.at(-1));
};
let ws;
let envoyer = async () => ({});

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
  ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, echec) => {
    ws.onopen = ok;
    ws.onerror = echec;
  });
  let numero = 0;
  const attentes = new Map();
  envoyer = (method, params = {}) => new Promise((ok) => {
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
      const r = repondreALaBase(request.url, request.method, request.postData);
      appels.push(`${request.method} ${new URL(request.url).pathname}`);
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
  const attendreQue = async (expression, quoi, ms = 25000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if ((await evaluer(expression)) === true) return true;
      await attendre(250);
    }
    noter(false, `attente dépassée : ${quoi}`);
    console.log(`      page : ${await evaluer("location.pathname")} | ${String(await evaluer("document.body.innerText")).replace(/\s+/g, " ").slice(0, 260)}`);
    return false;
  };
  const voir = async (morceau, ms) => {
    const ok = await attendreQue(`document.body.innerText.includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
    if (ok) noter(true, `affiché : « ${morceau} »`);
    return ok;
  };
  const toucher = async (morceau) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("button, a")].find((x) => !x.disabled && x.offsetParent !== null && x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(450);
    return ok;
  };
  /** Écrit dans une case comme le ferait une personne (React est prévenu du changement). */
  const ecrire = (selecteur, valeur) =>
    evaluer(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(selecteur)})].find((x) => x.offsetParent !== null); if (!e) return false; const proto = e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(e, ${JSON.stringify(valeur)}); e.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  const taille = async (large, haut, mobile) => {
    await envoyer("Emulation.setDeviceMetricsOverride", { width: large, height: haut, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await attendre(300);
  };
  const capturer = async (nom, large) => {
    await attendre(600);
    const hauteur = Math.min(9000, (await evaluer(`document.documentElement.scrollHeight`)) || 900);
    const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: large, height: hauteur, scale: 1 } });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const ouvrir = async (chemin) => {
    await envoyer("Page.navigate", { url: `${site}${chemin}` });
    await attendre(1500);
    await attendreQue(`!document.querySelector("[aria-busy]") && document.body.innerText.length > 40`, `fin du chargement de ${chemin}`);
  };
  /** Rien ne doit dépasser en largeur : pas de défilement horizontal de la page. */
  const sansDebordement = async (quoi) => {
    const d = await evaluer(`(() => { let pire = document.documentElement.scrollWidth - window.innerWidth; let qui = ""; for (const e of document.querySelectorAll("main *, header *")) { if (e.offsetParent === null || e.closest(".sr-only, .overflow-x-auto, .truncate, .line-clamp-2")) continue; const r = e.getBoundingClientRect(); if (r.width > 0 && r.right - window.innerWidth > pire) { pire = r.right - window.innerWidth; qui = e.tagName + "." + String(e.className).slice(0, 50); } } return JSON.stringify([Math.round(pire), qui]); })()`);
    const [depasse, qui] = JSON.parse(d || "[0,\"\"]");
    noter(depasse <= 1, `${quoi} : rien ne dépasse de l'écran${depasse > 1 ? ` (dépasse de ${depasse} px : ${qui})` : ""}`);
  };

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Network.enable");
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }] });

  // 1. Personne non connectée : le formulaire de connexion, aucune donnée demandée.
  await taille(390, 844, true);
  await ouvrir("/admin");
  await voir("Administration Smart TRAVEL");
  await voir("réservé aux administrateurs");
  noter(!appels.some((a) => a.includes("tv_admin_")), "non connecté : aucune fonction d'administration appelée");
  noter((await evaluer(`document.querySelectorAll('input[type="password"]').length`)) === 1, "non connecté : case du mot de passe présente, avec l'œil");
  await sansDebordement("non connecté, 390 px");
  await capturer("01-non-connecte-390", 390);
  await taille(1280, 900, false);
  await capturer("01-non-connecte-1280", 1280);
  for (const chemin of ["/admin/clients", "/admin/reglages", "/admin/contenu"]) {
    await ouvrir(chemin);
    noter((await evaluer(`document.body.innerText.includes("réservé aux administrateurs")`)) === true && !appels.some((a) => a.includes("tv_admin_")), `non connecté : ${chemin} ne montre que la connexion`);
  }

  // 2. Compte connecté mais pas administrateur : renvoyé à l'accueil, rien d'affiché.
  estAdmin = false;
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);
  await ouvrir("/admin/clients");
  await attendreQue(`!location.pathname.startsWith("/admin")`, "renvoi hors de /admin pour un non administrateur");
  noter(!(await evaluer(`location.pathname`)).startsWith("/admin"), `non administrateur : renvoyé vers ${await evaluer("location.pathname")}`);
  noter(!appels.some((a) => a.includes("tv_admin_")), "non administrateur : aucune fonction d'administration appelée");

  // 3. Administrateur : chaque écran, à quatre largeurs.
  estAdmin = true;
  const LARGEURS = [
    [390, 844, true],
    [800, 1000, false],
    [1280, 900, false],
    [1440, 900, false],
  ];
  const ECRANS = [
    ["/admin", "vue", "Inscriptions par jour"],
    ["/admin/clients", "clients", "Brice Tchoumi"],
    ["/admin/paiements", "paiements", "A payé ensuite"],
    [`/admin/clients/${CLIENTS[0].id}`, "fiche", "Relancer sur WhatsApp"],
    ["/admin/reglages", "reglages", "Formules d'abonnement"],
    ["/admin/contenu", "contenu-parcours", "Permis d'études du Canada"],
    ["/admin/contenu#offres", "contenu-offres", "CIUSSS de Montréal"],
    ["/admin/contenu#conseils", "contenu-conseils", "Synthèse des guides"],
  ];
  for (const [large, haut, mobile] of LARGEURS) {
    await taille(large, haut, mobile);
    for (const [chemin, nom, attendu] of ECRANS) {
      await ouvrir("/hors-ligne");
      await ouvrir(chemin);
      const vu = await attendreQue(`document.body.innerText.includes(${JSON.stringify(attendu)})`, `« ${attendu} » sur ${chemin} à ${large} px`);
      if (vu) noter(true, `${chemin} à ${large} px : « ${attendu} »`);
      await sansDebordement(`${chemin} à ${large} px`);
      await capturer(`${nom}-${large}`, large);
    }
  }

  // 4. Gestes, à 1280 px.
  await taille(1280, 900, false);
  await ouvrir("/admin/clients");
  await voir("3 personnes");
  const lien = await evaluer(`[...document.querySelectorAll('a[href^="https://wa.me/"]')].find((a) => a.offsetParent !== null)?.href ?? ""`);
  noter(lien.startsWith("https://wa.me/237699001122?text=Bonjour%20Aline%2C") && lien.includes("le%20Canada") && lien.includes("3%20jours"), `lien de relance au prénom, à la destination et aux jours restants : ${lien.slice(0, 70)}`);
  noter((await evaluer(`document.body.innerText.includes("Pas de numéro")`)) === true, "personne sans numéro : pas de bouton WhatsApp, « Pas de numéro »");
  await ecrire('input[type="search"]', "brice");
  await attendreQue(`document.body.innerText.includes("1 personne") && !document.body.innerText.includes("aline NGONO")`, "recherche « brice »");
  noter((await evaluer(`document.body.innerText.includes("1 personne")`)) === true, "recherche : la liste se réduit à 1 personne");

  await ouvrir("/admin/contenu#conseils");
  await voir("Synthèse des guides");
  await toucher("Corriger");
  await ecrire("textarea", "Prévoyez 3 mois pour réunir tous les papiers du dossier complet.");
  await attendre(300);
  noter((await evaluer(`document.body.innerText.includes("Cette phrase contient un chiffre : la base la refusera")`)) === true, "phrase avec un chiffre : avertissement pendant la saisie");
  await toucher("Enregistrer");
  await voir("Refusé.");
  await voir("La base refuse cette phrase : elle contient un chiffre.");
  await capturer("geste-refus-chiffre-1280", 1280);
  await ecrire("textarea", "Prévoyez plusieurs mois pour réunir tous les papiers du dossier complet.");
  await toucher("Enregistrer");
  await voir("Phrase corrigée.");

  await ouvrir("/admin/contenu#offres");
  await toucher("Retirer");
  await voir("est retirée : plus personne ne la voit");

  await ouvrir("/admin/reglages");
  await voir("Durée de l'essai gratuit (jours)");
  await ecrire("#reglage-jours_essai", "10");
  await toucher("Enregistrer");
  await voir("Enregistré. Le site en tient compte tout de suite.");
  await ecrire("#formule-complet-prix_fcfa", "0");
  await toucher("Enregistrer la formule");
  await voir("Valeur refusée par la base");
  await capturer("geste-reglages-1280", 1280);

  await ouvrir(`/admin/clients/${CLIENTS[0].id}`);
  await voir("Relancer sur WhatsApp");
  const lienFiche = await evaluer(`[...document.querySelectorAll('a[href^="https://wa.me/"]')].find((a) => a.offsetParent !== null)?.href ?? ""`);
  noter(lienFiche.startsWith("https://wa.me/237699001122?text=Bonjour%20Aline"), "fiche : bouton « Relancer sur WhatsApp » avec le numéro et le message");

  noter(erreursPage.length === 0, `aucune erreur dans les pages${erreursPage.length ? ` : ${erreursPage.slice(0, 3).join(" | ")}` : ""}`);
  const echecs = constats.filter((c) => c.startsWith("ÉCHEC")).length;
  console.log(`\nBILAN : ${constats.length - echecs} constats bons sur ${constats.length}. Captures : ${dossier}`);
  process.exitCode = echecs ? 1 : 0;
} finally {
  // Edge lance plusieurs processus : on lui demande de se fermer, on arrête ce qui reste, puis on supprime le profil.
  try {
    await Promise.race([envoyer("Browser.close"), attendre(3000)]);
    ws?.close();
  } catch {
    // Edge est peut-être déjà fermé.
  }
  if (process.platform === "win32") {
    if (edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
    spawnSync("powershell", ["-NoProfile", "-Command", `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${basename(profil)}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: "ignore" });
  } else edge.kill();
  let reste = true;
  for (let i = 0; i < 10 && reste; i++) {
    await attendre(1000);
    try {
      rmSync(profil, { recursive: true, force: true });
      reste = existsSync(profil);
    } catch {
      reste = true;
    }
  }
  if (reste) console.log(`ATTENTION : le profil d'essai n'a pas pu être supprimé : ${profil}`);
}
