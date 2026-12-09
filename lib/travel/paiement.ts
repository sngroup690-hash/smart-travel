// Formules et paiement Mobile Money : ce que l'écran Abonnement calcule et affiche.
// Trois niveaux : Gratuit, Essentiel, Complet. Les prix viennent de la base (tv_formules), jamais du code ;
// ce qui reste gratuit vient des réglages de la base (tv_reglages). La vraie barrière est dans la base et dans le relais.

import type { Acces } from "./types";

export type Formule = { code: string; nom: string; prixFcfa: number; jours: number; /** 1 = Essentiel, 2 = Complet. */ niveau: 1 | 2; description: string };

/** Ce que la base laisse ouvert selon la situation (tv_reglages). */
export type Reglages = {
  joursEssai: number;
  etapesGratuites: number;
  conseillerJour: number;
  conseillerJourExpire: number;
  emploiOffresExpire: number;
  languesEntrainementJour: number;
  languesExamensExpire: number;
};

export const REGLAGES_DEFAUT: Reglages = {
  joursEssai: 7,
  etapesGratuites: 2,
  conseillerJour: 15,
  conseillerJourExpire: 2,
  emploiOffresExpire: 3,
  languesEntrainementJour: 10,
  languesExamensExpire: 0,
};

export type Offre = { formules: Formule[]; reglages: Reglages };

type Ligne = Record<string, unknown>;
const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const entier = (v: unknown, defaut: number): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : defaut;
};

/** Lit la réponse de la fonction tv_offre de la base. Une formule sans prix valable n'est pas proposée. */
export function versOffre(data: unknown): Offre {
  const d = (data && typeof data === "object" ? data : {}) as Ligne;
  const r = (d.reglages && typeof d.reglages === "object" ? d.reglages : {}) as Ligne;
  const formules = (Array.isArray(d.formules) ? (d.formules as unknown[]) : [])
    .filter((f): f is Ligne => Boolean(f) && typeof f === "object")
    .map((f): Formule => ({
      code: texte(f.code),
      nom: texte(f.nom),
      prixFcfa: entier(f.prix_fcfa, 0),
      jours: entier(f.jours, 0),
      niveau: entier(f.niveau, 1) >= 2 ? 2 : 1,
      description: texte(f.description),
    }))
    .filter((f) => /^[a-z0-9_-]{2,30}$/.test(f.code) && f.nom && f.prixFcfa > 0 && f.jours > 0);
  return {
    formules,
    reglages: {
      joursEssai: entier(r.jours_essai, REGLAGES_DEFAUT.joursEssai),
      etapesGratuites: entier(r.etapes_gratuites, REGLAGES_DEFAUT.etapesGratuites),
      conseillerJour: entier(r.conseiller_jour, REGLAGES_DEFAUT.conseillerJour),
      conseillerJourExpire: entier(r.conseiller_jour_expire, REGLAGES_DEFAUT.conseillerJourExpire),
      emploiOffresExpire: entier(r.emploi_offres_expire, REGLAGES_DEFAUT.emploiOffresExpire),
      languesEntrainementJour: entier(r.langues_entrainement_jour, REGLAGES_DEFAUT.languesEntrainementJour),
      languesExamensExpire: entier(r.langues_examens_expire, REGLAGES_DEFAUT.languesExamensExpire),
    },
  };
}

/** Où en est la personne, d'après la base (fonction tv_mon_abonnement). niveau : 0 = aucune formule, 1 = Essentiel, 2 = Complet. */
export type MonAbonnement = { acces: Acces; complet: boolean; niveau: 0 | 1 | 2; essaiFin: string | null; expireLe: string | null; completLe: string | null };

export function versAbonnement(data: unknown): MonAbonnement | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Ligne;
  const niveau = entier(d.niveau, 0);
  return {
    acces: d.acces === "ACTIF" || d.acces === "ESSAI" ? d.acces : "EXPIRE",
    complet: d.complet === true,
    niveau: niveau >= 2 ? 2 : niveau === 1 ? 1 : 0,
    essaiFin: texte(d.essai_fin) || null,
    expireLe: texte(d.expire_le) || null,
    completLe: texte(d.complet_le) || null,
  };
}

/** « 1 000 FCFA ». L'espace des milliers est une espace insécable, pour que le montant ne se coupe jamais en deux lignes. */
export function fcfa(montant: number): string {
  return `${Math.round(montant).toLocaleString("fr-FR").replace(/\s/g, " ")} FCFA`;
}

/** « par mois » pour 30 jours, sinon « pour 90 jours ». */
export function duree(jours: number): string {
  if (jours === 30 || jours === 31) return "par mois";
  if (jours >= 180 && jours <= 184) return "pour 6 mois";
  if (jours === 365 || jours === 366) return "par an";
  return `pour ${jours} jours`;
}

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** Ce qu'un niveau ouvre, ligne par ligne. `ouvert` faux = la ligne est montrée barrée (ce niveau ne l'ouvre pas). */
export type Droit = { texte: string; ouvert: boolean };

/**
 * Les droits des trois niveaux, écrits avec les nombres de la base.
 * Gratuit = après l'essai, sans formule. Essentiel = le dossier, les démarches locales et le conseiller. Complet = tout.
 * Les démarches locales et l'annuaire sont réservés à Essentiel (migration 010) : en gratuit, seuls leurs titres restent.
 */
export function droits(r: Reglages): { gratuit: Droit[]; essentiel: Droit[]; complet: Droit[] } {
  const conseillerLimite = `Le conseiller IA : ${pluriel(r.conseillerJourExpire, "question", "questions")} par jour`;
  const conseiller = `Le conseiller IA : ${pluriel(r.conseillerJour, "question", "questions")} par jour`;
  const emploiLimite = `Emploi : ${pluriel(r.emploiOffresExpire, "offre visible", "offres visibles")}`;
  const languesLimite =
    r.languesEntrainementJour > 0 ? `Langues : ${pluriel(r.languesEntrainementJour, "question", "questions")} d'entraînement par jour` : "Langues : la découverte des examens";
  return {
    gratuit: [
      { texte: "Votre faisabilité, votre budget et votre score de préparation", ouvert: true },
      { texte: `Les ${pluriel(r.etapesGratuites, "première étape", "premières étapes")} de la feuille de route`.replace(/^Les 1 /, "La "), ouvert: r.etapesGratuites > 0 },
      { texte: "La liste des démarches dans votre ville, sans le détail", ouvert: true },
      { texte: conseillerLimite, ouvert: r.conseillerJourExpire > 0 },
      { texte: emploiLimite, ouvert: r.emploiOffresExpire > 0 },
      { texte: languesLimite, ouvert: true },
    ],
    essentiel: [
      { texte: "Toute la feuille de route : chaque étape, ses pièces, ses adresses et ses coûts", ouvert: true },
      { texte: "Les démarches dans votre ville : adresses, prix et pièces, avec la carte", ouvert: true },
      { texte: conseiller, ouvert: true },
      { texte: "Les motifs de refus les plus fréquents et les conseils du terrain", ouvert: true },
      { texte: "Les offres d'emploi selon votre profil, le CV, les langues sans limite et les guides complets des destinations", ouvert: false },
    ],
    complet: [
      { texte: "Tout ce que contient la formule Essentiel", ouvert: true },
      { texte: "Les offres d'emploi choisies pour votre profil, sans limite, avec les alertes", ouvert: true },
      { texte: "Votre CV au format du pays d'arrivée", ouvert: true },
      { texte: "Les langues sans limite, avec les examens blancs", ouvert: true },
      // Guides des destinations (session langues, décision de Frank du 16/11) : ouverts par tv_complet_de.
      { texte: "Tous les guides des destinations compris : visas, budget, installation, travail, pièges et conseils de Frank Simo", ouvert: true },
    ],
  };
}

// ---------------------------------------------------------------- Paiement Mobile Money

/** Pays où le relais sait encaisser (zone franc CFA : même prix partout), avec l'indicatif. */
export const PAYS_PAIEMENT: Array<{ code: string; nom: string; indicatif: string }> = [
  { code: "CM", nom: "Cameroun", indicatif: "237" },
  { code: "CI", nom: "Côte d'Ivoire", indicatif: "225" },
  { code: "SN", nom: "Sénégal", indicatif: "221" },
  { code: "BJ", nom: "Bénin", indicatif: "229" },
  { code: "TG", nom: "Togo", indicatif: "228" },
  { code: "BF", nom: "Burkina Faso", indicatif: "226" },
  { code: "ML", nom: "Mali", indicatif: "223" },
  { code: "NE", nom: "Niger", indicatif: "227" },
  { code: "GA", nom: "Gabon", indicatif: "241" },
  { code: "CG", nom: "Congo", indicatif: "242" },
  { code: "TD", nom: "Tchad", indicatif: "235" },
  { code: "CF", nom: "Centrafrique", indicatif: "236" },
  { code: "GQ", nom: "Guinée équatoriale", indicatif: "240" },
  { code: "GW", nom: "Guinée-Bissau", indicatif: "245" },
];

/** Le pays de paiement proposé d'abord : celui du départ s'il est dans la liste, sinon le Cameroun. */
export function paysPaiement(code: string | null | undefined): string {
  return PAYS_PAIEMENT.some((p) => p.code === code) ? (code as string) : "CM";
}

// Reconnaissance de l'opérateur Mobile Money d'après le début du numéro (sans l'indicatif).
// Mêmes données que Smart Book (libphonenumber, recoupées avec les régulateurs). C'est une simple présélection :
// la personne peut toujours choisir un autre moyen.
const PREFIXES: Record<string, { indicatif: string; zeroNonCompte?: boolean; operateurs: Record<string, string[]> }> = {
  CM: { indicatif: "237", operateurs: { mtn: ["67", "650", "651", "652", "653", "654", "680", "681", "682", "683"], orange: ["69", "640", "641", "642", "655", "656", "657", "658", "659", "686", "687", "688", "689"], nexttel: ["66", "684", "685"], camtel: ["62"] } },
  CI: { indicatif: "225", operateurs: { moov: ["01"], mtn: ["05"], orange: ["07"] } },
  SN: { indicatif: "221", operateurs: { orange: ["77", "78"], free: ["76"], expresso: ["70"], promobile: ["75"] } },
  BJ: {
    indicatif: "229",
    operateurs: {
      mtn: ["0142", "0146", "0150", "0151", "0152", "0153", "0154", "0156", "0157", "0159", "0161", "0162", "0166", "0167", "0169", "0190", "0191", "0196", "0197"],
      moov: ["0145", "0155", "0158", "0160", "0163", "0164", "0165", "0168", "0194", "0195", "0198", "0199"],
      celtiis: ["0140", "0141", "0143", "0144", "0147", "0148", "0149", "0128", "0192", "0193"],
    },
  },
  TG: { indicatif: "228", operateurs: { togocel: ["70", "71", "72", "73", "90", "91", "92", "93"], moov: ["78", "79", "96", "97", "98", "99"] } },
  BF: {
    indicatif: "226",
    operateurs: {
      orange: ["04", "05", "06", "07", "44", "45", "46", "54", "55", "56", "57", "64", "65", "66", "67", "74", "75", "76", "77"],
      moov: ["01", "02", "03", "50", "51", "52", "53", "60", "61", "62", "63", "70", "71", "72", "73"],
      telecel: ["58", "68", "69", "78", "79"],
    },
  },
  ML: { indicatif: "223", operateurs: { orange: ["44", "7", "82", "83", "84", "85", "90", "91", "92", "93", "94"], moov: ["6", "89", "95", "96", "97", "98", "99"], telecel: ["40", "42", "50", "51", "52", "53"] } },
  NE: { indicatif: "227", operateurs: { airtel: ["76", "77", "78", "79", "86", "87", "88", "89", "96", "97", "98", "99"], moov: ["74", "84", "85", "94", "95"], zamani: ["70", "80", "81", "82", "90", "91", "92"] } },
  GA: { indicatif: "241", zeroNonCompte: true, operateurs: { airtel: ["74", "76", "77"], moov: ["62", "65", "66"] } },
  CG: { indicatif: "242", operateurs: { mtn: ["06"], airtel: ["04", "05"] } },
  TD: { indicatif: "235", operateurs: { airtel: ["6", "85", "86", "87"], moov: ["9", "30", "31"] } },
  CF: { indicatif: "236", operateurs: { moov: ["70"], orange: ["72", "73", "74"], telecel: ["75", "76"] } },
  GQ: { indicatif: "240", operateurs: { getesa: ["222"], muni: ["55"] } },
  GW: { indicatif: "245", operateurs: { orange: ["95"], telecel: ["96"] } },
};

/** Numéro sans indicatif (et sans le 0 du début quand il ne compte pas). */
export function numeroLocal(pays: string, brut: string): string {
  const p = PREFIXES[pays];
  let n = brut.replace(/\D/g, "").replace(/^00/, "");
  if (p && n.startsWith(p.indicatif) && n.length > 9) n = n.slice(p.indicatif.length);
  if (p?.zeroNonCompte && n.startsWith("0")) n = n.slice(1);
  if (pays === "BJ" && n.length === 8) n = `01${n}`;
  return n;
}

/** Opérateur reconnu d'après le numéro (le début le plus long qui correspond), ou null. */
export function operateurDuNumero(pays: string, brut: string): string | null {
  const p = PREFIXES[pays];
  if (!p) return null;
  const n = numeroLocal(pays, brut);
  if (n.length < 2) return null;
  let meilleur: string | null = null;
  let longueur = 0;
  for (const [op, debuts] of Object.entries(p.operateurs)) {
    for (const debut of debuts) {
      if (n.startsWith(debut) && debut.length > longueur) {
        meilleur = op;
        longueur = debut.length;
      }
    }
  }
  return meilleur;
}

/** Pays reconnu d'après un indicatif tapé (« +225… », « 00221… »), parmi les pays de paiement. */
export function paysDuNumero(brut: string): string | null {
  if (!/^\s*(\+|00)/.test(brut)) return null;
  const n = brut.replace(/\D/g, "").replace(/^00/, "");
  if (n.length < 5) return null;
  return PAYS_PAIEMENT.find((p) => n.startsWith(p.indicatif))?.code ?? null;
}

/** Un moyen de paiement tel que le relais le décrit. `code` nul = page de paiement sécurisée (carte bancaire). */
export type Moyen = { slug: string; code: string | null; nom: string; actif: boolean; otp?: boolean; ussd?: string | null };

const AUTRES_NOMS: Record<string, string[]> = {
  moov: ["flooz", "moovmoney"],
  mtn: ["momo", "mtnmomo"],
  orange: ["om", "orangemoney"],
  airtel: ["airtelmoney"],
  togocel: ["yas", "tmoney"],
  free: ["yas", "freemoney"],
};

/** Le moyen de paiement de la liste qui correspond à l'opérateur reconnu, s'il y en a un. */
export function trouverMoyen(moyens: Moyen[], operateur: string | null): Moyen | undefined {
  if (!operateur) return undefined;
  const noms = [operateur, ...(AUTRES_NOMS[operateur] ?? [])];
  const mobiles = moyens.filter((m) => m.code !== null);
  return mobiles.find((m) => noms.includes(m.slug.toLowerCase())) ?? mobiles.find((m) => noms.some((n) => m.nom.toLowerCase().replace(/\s/g, "").includes(n)));
}

/** Un paiement lancé, gardé dans le téléphone tant que sa confirmation n'est pas arrivée. */
export type PaiementEnCours = { ref: string; jeton: string; depuis: number; lien?: string | null; /** E-mail du compte qui a payé. */ compte?: string; montant?: number; /** Code de la formule payée. */ formule?: string };

/** Durée pendant laquelle on continue de suivre un paiement lancé (15 minutes). */
export const SUIVI_PAIEMENT_MS = 15 * 60_000;

/** Relit le paiement gardé dans le téléphone. Rend null s'il est absent, abîmé ou vieux de plus de 15 minutes. */
export function paiementEnAttente(brut: string | null | undefined, maintenant: number = Date.now()): PaiementEnCours | null {
  if (!brut) return null;
  try {
    const p = JSON.parse(brut) as Partial<PaiementEnCours> | null;
    if (!p || typeof p.ref !== "string" || typeof p.jeton !== "string" || typeof p.depuis !== "number") return null;
    if (!/^[0-9a-f-]{36}$/i.test(p.ref) || !p.jeton) return null;
    const age = maintenant - p.depuis;
    if (!(age >= 0 && age < SUIVI_PAIEMENT_MS)) return null;
    return {
      ref: p.ref,
      jeton: p.jeton,
      depuis: p.depuis,
      lien: typeof p.lien === "string" && /^https:\/\//.test(p.lien) ? p.lien : null,
      compte: typeof p.compte === "string" ? p.compte : undefined,
      montant: typeof p.montant === "number" && p.montant > 0 ? p.montant : undefined,
      formule: typeof p.formule === "string" ? p.formule : undefined,
    };
  } catch {
    return null;
  }
}

/** Ce que l'écran dit de la situation de la personne, en une phrase. */
export function phraseSituation(a: MonAbonnement | null, formules: Formule[], maintenant: Date): { ton: "actif" | "essai" | "termine"; texte: string } {
  const le = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "");
  const nom = (niveau: 1 | 2) => formules.find((f) => f.niveau === niveau)?.nom ?? (niveau === 2 ? "Complet" : "Essentiel");
  const reste = a?.essaiFin ? new Date(a.essaiFin).getTime() - maintenant.getTime() : 0;
  if (a && a.niveau === 2 && a.completLe) {
    const suite = a.expireLe && new Date(a.expireLe).getTime() - new Date(a.completLe).getTime() > 12 * 3_600_000 ? ` Ensuite, la formule ${nom(1)} continue jusqu'au ${le(a.expireLe)}.` : "";
    return { ton: "actif", texte: `Formule ${nom(2)} active jusqu'au ${le(a.completLe)}.${suite}` };
  }
  if (a && a.niveau === 1 && a.expireLe) {
    // Payée pendant l'essai : l'essai garde tout ouvert jusqu'à sa fin, la formule prend le relais ensuite.
    const essai = reste > 0 ? ` D'ici le ${le(a.essaiFin)}, votre essai garde tout ouvert.` : "";
    return { ton: "actif", texte: `Formule ${nom(1)} active jusqu'au ${le(a.expireLe)}.${essai}` };
  }
  if (reste > 0) {
    const jours = Math.ceil(reste / 86_400_000);
    return { ton: "essai", texte: `Essai gratuit : ${jours} ${jours > 1 ? "jours restants" : "jour restant"}. Tout est ouvert jusque-là, comme dans la formule ${nom(2)}.` };
  }
  return { ton: "termine", texte: "Votre essai est terminé. Vous êtes en formule gratuite." };
}
