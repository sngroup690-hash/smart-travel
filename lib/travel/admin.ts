// Tableau de bord des administrateurs : types et petites fonctions sans réseau
// (numéro WhatsApp, message de relance, export, dates, libellés). La sécurité est dans la base :
// voir supabase/migrations/008_tv_admin.sql (fonctions tv_admin_*).

import { DESTINATIONS, PAYS_DEPART, PROJETS } from "./pays";

export type AccesAdmin = "ACTIF" | "ESSAI" | "EXPIRE";

/** Un bloc de chiffres lu à part par la base : soit les chiffres, soit le message d'erreur de ce bloc. */
export type Bloc<T> = T | { erreur: string };

export function enErreur<T>(bloc: Bloc<T> | null | undefined): bloc is { erreur: string } {
  return !!bloc && typeof bloc === "object" && typeof (bloc as { erreur?: unknown }).erreur === "string";
}

export type LigneCompte = { code: string; nom?: string; n: number };

export type Vue = {
  inscrits?: Bloc<{ total: number; aujourdhui: number; sept_jours: number; trente_jours: number; sans_telephone: number; questionnaire?: number }>;
  par_jour?: Bloc<{ jour: string; n: number }[]>;
  acces?: Bloc<{ essai: number; actif: number; expire: number; essais_fin_proche: number }>;
  abonnes?: Bloc<LigneCompte[]>;
  revenus?: Bloc<{ mois_fcfa: number; mois_nombre: number; mois_avant_fcfa: number; mois_avant_nombre: number; total_fcfa: number; total_nombre: number; mois_echecs: number; mois_en_cours: number }>;
  repartition?: Bloc<{ destinations: LigneCompte[]; projets: LigneCompte[]; departs: LigneCompte[] }>;
  etapes?: Bloc<{ total: number; sept_jours: number; personnes: number }>;
  candidatures?: Bloc<{ total: number; sept_jours: number; personnes: number; par_statut: Record<string, number> }>;
  cv?: Bloc<{ remplis: number; total: number }>;
  langues?: Bloc<{ total: number; termines: number; examens_blancs: number; examens_blancs_termines: number; entrainements: number; revisions: number; personnes: number; sept_jours: number }>;
  offres?: Bloc<{ total: number; actives: number; sept_jours: number; derniere_collecte: string | null; retirees: number; par_destination: LigneCompte[] }>;
  relances?: Bloc<{ sept_jours: number; total: number }>;
  calcule_le?: string;
};

export type ClientLigne = {
  id: string;
  nom: string;
  email: string | null;
  telephone: string;
  telephone_compte: string;
  /** Vides (null) tant que la personne n'a pas rempli le questionnaire. */
  pays_depart: string | null;
  ville_depart: string;
  destination: string | null;
  projet: string | null;
  /** Faux : compte créé (nom, e-mail, numéro) mais questionnaire pas encore rempli. */
  questionnaire?: boolean;
  acces: AccesAdmin;
  essai_fin: string | null;
  abonnement_fin: string | null;
  /** Nom de la formule en cours (rien sans abonnement). */
  formule: string | null;
  /** 2 = formule complète, 1 = formule de base, null = pas d'abonnement ou pas de niveau en base. */
  niveau: number | null;
  cree_le: string;
  etapes_faites: number;
  etapes_total: number;
  derniere_relance: string | null;
};

export type ListeClients = { total: number; limite: number; decalage: number; lignes: ClientLigne[] };

export type FiltresClients = { recherche: string; depart: string; destination: string; projet: string; acces: string; sansTel: boolean };

export const FILTRES_VIDES: FiltresClients = { recherche: "", depart: "", destination: "", projet: "", acces: "", sansTel: false };

type Champs = Record<string, unknown>;

export type FicheClient = {
  id: string;
  profil: Champs;
  acces: AccesAdmin;
  complet?: boolean | null;
  compte?: Bloc<{ email?: string | null; compte_cree_le?: string | null; derniere_connexion?: string | null; email_confirme?: boolean }>;
  compte_smart?: Bloc<{ nom?: string | null; telephone?: string }>;
  abonnement?: Bloc<Champs> | null;
  paiements?: Bloc<Champs[]>;
  feuille?: Bloc<{
    procedure: { id: string; nom_visa: string; depart: string; depart_exact: boolean; verifie_le: string | null } | null;
    etapes: { id: string; ordre: number; titre: string; faite: boolean; fait_le: string | null }[];
  }>;
  emploi?: Bloc<{ recherche: Champs | null; candidatures: number; dernieres: { titre: string; employeur: string; statut: string; maj_le: string }[]; notifications: number }>;
  cv?: Bloc<{ rempli: boolean; maj_le: string | null }> | null;
  langues?: Bloc<{ total: number; derniers: { mode: string; examen: string; epreuve: string; commence_le: string; termine_le: string | null; questions: number }[] }>;
  relances?: Bloc<{ cree_le: string; message: string }[]>;
};

export type Reglage = { cle: string; valeur: unknown; note: string };
export type ColonneFormule = { nom: string; type: string };
export type ReglagesEtFormules = { reglages: Reglage[]; formules: Champs[]; colonnes_formules: ColonneFormule[] };

export type ParcoursLigne = {
  id: string;
  depart: string;
  destination: string;
  projet: string;
  nom_visa: string;
  publie: boolean;
  verifie_le: string | null;
  maj_le: string | null;
  etapes: number;
  sources: number;
  personnes: number;
};

export type Contenu = {
  destinations: { code: string; nom: string; actif: boolean; verifie_le: string | null }[];
  parcours: ParcoursLigne[];
  demarches: Champs[];
  compte: { etapes: number; lieux: number; vols: number };
};

export type ListeOffres = { total: number; compte: { total: number; actives: number; retirees: number }; lignes: Champs[] };

export type PhraseSavoir = {
  id: string;
  type: "conseil" | "erreur" | "arnaque";
  destination: string | null;
  projets: string[];
  texte: string;
  livre: string;
  ordre: number;
  publie: boolean;
  corrigee: boolean;
};

export type ListeSavoir = { total: number; compte: { total: number; publies: number; retires: number }; corrigees: number; lignes: PhraseSavoir[] };

// ---------------------------------------------------------------- Lecture tolérante d'une valeur venue de la base

export const texte = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
export const nombre = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null;
export const liste = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

// ---------------------------------------------------------------- Libellés

export const LIBELLE_ACCES: Record<AccesAdmin, string> = { ACTIF: "Abonné", ESSAI: "Essai en cours", EXPIRE: "Essai terminé" };

export function nomDestination(code: string | null | undefined): string {
  if (!code) return "";
  return DESTINATIONS.find((d) => d.code === code)?.nom ?? code;
}

export function nomDepart(code: string | null | undefined): string {
  if (!code) return "";
  return PAYS_DEPART.find((p) => p.code === code)?.nom ?? code;
}

export function nomProjetAdmin(code: string | null | undefined): string {
  if (!code) return "";
  return PROJETS.find((p) => p.code === code)?.nom ?? code;
}

const AVEC_ARTICLE: Record<string, string> = {
  CA: "le Canada",
  DE: "l'Allemagne",
  FR: "la France",
  BE: "la Belgique",
  LU: "le Luxembourg",
  IT: "l'Italie",
  GB: "le Royaume-Uni",
  AU: "l'Australie",
  TR: "la Turquie",
  CN: "la Chine",
};

/** « le Canada », « l'Allemagne » : le nom du pays tel qu'on l'écrit dans une phrase. */
export function destinationDansPhrase(code: string | null | undefined): string {
  if (!code) return "votre destination";
  return AVEC_ARTICLE[code] ?? nomDestination(code);
}

const TITRES_REGLAGES: Record<string, string> = {
  jours_essai: "Durée de l'essai gratuit (jours)",
  groupe_tunnel: "Groupe WhatsApp général du tunnel (page /inscription ; tant qu'aucun lien n'est réglé, l'essai démarre tout seul)",
  etapes_gratuites: "Étapes ouvertes après l'essai",
  conseiller_jour: "Conseiller : questions par jour (essai ou abonné)",
  conseiller_jour_expire: "Conseiller : questions par jour (essai terminé)",
  emploi_offres_expire: "Emploi : offres visibles (essai terminé)",
  emploi_avis_heures: "Emploi : heures entre deux notifications",
  emploi_jours_offre: "Emploi : jours avant le retrait d'une offre disparue",
  langues_entrainement_jour: "Langues : questions d'entraînement par jour (essai terminé)",
  langues_examens_expire: "Langues : examens blancs par jour (essai terminé)",
  relance_essai: "Message de relance : essai en cours",
  relance_expire: "Message de relance : essai terminé",
  relance_abonne: "Message de relance : abonné",
  relance_paiement_echoue: "Message de relance : paiement échoué ou abandonné (Admin → Paiements)",
  relance_paiement_reussi: "Message après un paiement réussi (Admin → Paiements)",
};

/** « emploi_avis_heures » → « Emploi avis heures » quand le réglage n'a pas encore de titre ici. */
export function lisible(cle: string): string {
  const mots = cle.replace(/_/g, " ").trim();
  return mots ? mots.charAt(0).toUpperCase() + mots.slice(1) : cle;
}

export function titreReglage(cle: string): string {
  // Tunnel (16/11/2026) : un groupe WhatsApp par pays, rejoint juste après l'inscription depuis la page de ce pays.
  const pays = /^groupe_tunnel_([a-z]{2})$/.exec(cle)?.[1];
  if (pays) return `Groupe WhatsApp du tunnel : ${nomDestination(pays.toUpperCase())} (page /inscription/${pays})`;
  return TITRES_REGLAGES[cle] ?? lisible(cle);
}

export const GROUPES_REGLAGES = ["Groupes WhatsApp du tunnel", "Essai et feuille de route", "Conseiller IA", "Emploi", "Langues", "Messages de relance WhatsApp", "Autres réglages"] as const;

export function groupeReglage(cle: string): (typeof GROUPES_REGLAGES)[number] {
  if (cle === "groupe_tunnel" || cle.startsWith("groupe_tunnel_")) return "Groupes WhatsApp du tunnel";
  if (cle === "jours_essai" || cle === "etapes_gratuites") return "Essai et feuille de route";
  if (cle.startsWith("conseiller_")) return "Conseiller IA";
  if (cle.startsWith("emploi_")) return "Emploi";
  if (cle.startsWith("langues_")) return "Langues";
  if (cle.startsWith("relance_")) return "Messages de relance WhatsApp";
  return "Autres réglages";
}

const TITRES_FORMULE: Record<string, string> = {
  code: "Code",
  nom: "Nom affiché",
  prix_eur: "Prix en euros",
  prix_fcfa: "Prix en FCFA",
  jours: "Durée en jours",
  niveau: "Niveau (1 = dossier et conseiller, 2 = tout)",
  description: "Description",
  ordre: "Ordre d'affichage",
  actif: "En vente",
};

export function titreColonneFormule(nom: string): string {
  return TITRES_FORMULE[nom] ?? lisible(nom);
}

/** Les filtres « abonné à telle formule » : le nom vient de la base (première formule de chaque niveau). */
export function filtresFormules(formules: Record<string, unknown>[] | null | undefined): { valeur: string; nom: string }[] {
  const nomDuNiveau = (niveau: number, defaut: string) => {
    const f = (formules ?? []).find((x) => nombre(x.niveau) === niveau);
    return f && texte(f.nom) ? texte(f.nom) : defaut;
  };
  return [
    { valeur: "ESSENTIEL", nom: `Abonné ${nomDuNiveau(1, "Essentiel")}` },
    { valeur: "COMPLET", nom: `Abonné ${nomDuNiveau(2, "Complet")}` },
  ];
}

export type GenreChamp = "nombre" | "ouinon" | "texte" | "autre";

/** Le genre de case à afficher pour une valeur : d'après le type de la colonne s'il est connu, sinon d'après la valeur. */
export function genreChamp(valeur: unknown, typeColonne?: string): GenreChamp {
  const t = (typeColonne ?? "").toLowerCase();
  if (t === "boolean") return "ouinon";
  if (/^(integer|smallint|bigint|numeric|real|double precision)$/.test(t)) return "nombre";
  if (/^(text|character varying|character)$/.test(t)) return "texte";
  if (typeof valeur === "boolean") return "ouinon";
  if (typeof valeur === "number") return "nombre";
  if (typeof valeur === "string") return "texte";
  return "autre";
}

// ---------------------------------------------------------------- Dates et montants

export function dateCourte(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function dateHeure(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}

const JOUR = 24 * 60 * 60 * 1000;

/** Jours entiers qui restent avant une date (0 si elle est passée). */
export function joursAvant(iso: string | null | undefined, maintenant: Date): number {
  if (!iso) return 0;
  const reste = new Date(iso).getTime() - maintenant.getTime();
  return Number.isFinite(reste) && reste > 0 ? Math.ceil(reste / JOUR) : 0;
}

/** « aujourd'hui », « hier », « il y a 5 jours ». */
export function ilYA(iso: string | null | undefined, maintenant: Date): string {
  if (!iso) return "";
  const ecart = maintenant.getTime() - new Date(iso).getTime();
  if (!Number.isFinite(ecart)) return "";
  const jours = Math.floor(ecart / JOUR);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  return `il y a ${jours} jours`;
}

/** Nombre écrit à la française, avec une espace simple entre les milliers (lisible partout, y compris dans un tableur). */
export function entier(n: number | null | undefined): string {
  const v = Math.round(typeof n === "number" && Number.isFinite(n) ? n : 0);
  return String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ").replace(/^/, v < 0 ? "-" : "");
}

export function fcfa(n: number | null | undefined): string {
  return `${entier(n)} FCFA`;
}

/** Ce que l'accès veut dire aujourd'hui, en une ligne. */
export function detailAcces(c: Pick<ClientLigne, "acces" | "essai_fin" | "abonnement_fin"> & { formule?: string | null }, maintenant: Date): string {
  if (c.acces === "ACTIF") return [c.formule ?? "", c.abonnement_fin ? `jusqu'au ${dateCourte(c.abonnement_fin)}` : ""].filter(Boolean).join(" · ");
  if (c.acces === "ESSAI") {
    const j = joursAvant(c.essai_fin, maintenant);
    return j > 1 ? `${j} jours restants` : "dernier jour";
  }
  return c.essai_fin ? `depuis le ${dateCourte(c.essai_fin)}` : "";
}

// ---------------------------------------------------------------- Numéro WhatsApp

/** Indicatif de chaque pays de départ. `zero` : le zéro du début du numéro local ne se compose pas depuis l'étranger. */
const INDICATIFS: Record<string, { indicatif: string; zero?: boolean }> = {
  CM: { indicatif: "237" },
  CI: { indicatif: "225" },
  SN: { indicatif: "221" },
  CD: { indicatif: "243", zero: true },
  BJ: { indicatif: "229" },
  TG: { indicatif: "228" },
  ML: { indicatif: "223" },
  BF: { indicatif: "226" },
  GN: { indicatif: "224" },
  GA: { indicatif: "241", zero: true },
  CG: { indicatif: "242" },
  TD: { indicatif: "235" },
  NE: { indicatif: "227" },
  CF: { indicatif: "236" },
};

/**
 * Le numéro au format attendu par wa.me : l'indicatif du pays puis le numéro, en chiffres seulement.
 * Rend null quand le numéro est vide ou trop court pour être composé.
 */
export function numeroWhatsApp(telephone: string | null | undefined, paysDepart: string | null | undefined): string | null {
  const brut = (telephone ?? "").trim();
  if (!brut) return null;
  let chiffres = brut.replace(/\D/g, "");
  if (!chiffres) return null;
  const pays = INDICATIFS[paysDepart ?? ""];
  let international = brut.startsWith("+");
  if (!international && chiffres.startsWith("00")) {
    chiffres = chiffres.slice(2);
    international = true;
  }
  // Déjà écrit avec l'indicatif, sans le « + » : aucun numéro local de ces pays n'est aussi long.
  if (!international && pays && chiffres.startsWith(pays.indicatif) && chiffres.length >= pays.indicatif.length + 8) international = true;
  if (!international) {
    if (!pays) return chiffres.length >= 10 && chiffres.length <= 15 ? chiffres : null;
    if (pays.zero) chiffres = chiffres.replace(/^0/, "");
    chiffres = pays.indicatif + chiffres;
  }
  return chiffres.length >= 10 && chiffres.length <= 15 ? chiffres : null;
}

/** Le meilleur numéro connu d'une personne : celui de son profil Smart TRAVEL, sinon celui de son compte Smart. */
export function meilleurNumero(c: { telephone?: string | null; telephone_compte?: string | null }): { numero: string; source: "profil" | "compte" | null } {
  const profil = (c.telephone ?? "").trim();
  if (profil) return { numero: profil, source: "profil" };
  const compte = (c.telephone_compte ?? "").trim();
  if (compte) return { numero: compte, source: "compte" };
  return { numero: "", source: null };
}

export function lienWhatsApp(numero: string, message: string): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

// ---------------------------------------------------------------- Message de relance

/** Messages par défaut, utilisés quand le réglage correspondant est vide ou illisible. */
export const RELANCES_DEFAUT: Record<AccesAdmin, string> = {
  ESSAI:
    "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. Vous préparez votre projet pour {destination} et il vous reste {jours} d'essai gratuit. Votre feuille de route vous attend ici : https://travel.smartbookcm.com/parcours. Dites-moi où vous bloquez, je vous réponds.",
  EXPIRE:
    "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. Votre essai gratuit est terminé, mais votre feuille de route pour {destination} est toujours là, avec ce que vous avez déjà fait. Pour rouvrir toutes les étapes : https://travel.smartbookcm.com/abonnement. Une question avant de vous décider ? Écrivez-moi ici.",
  ACTIF:
    "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. Merci pour votre confiance. Où en êtes-vous dans votre projet pour {destination} ? Si une étape vous bloque, dites-le-moi ici, je regarde avec vous.",
};

const CLE_RELANCE: Record<AccesAdmin, string> = { ESSAI: "relance_essai", EXPIRE: "relance_expire", ACTIF: "relance_abonne" };

/** Les modèles de message réglés dans la base (onglet Réglages), complétés par ceux d'ici. */
export function modelesRelance(reglages: Reglage[] | null | undefined): Record<AccesAdmin, string> {
  const modeles = { ...RELANCES_DEFAUT };
  for (const acces of Object.keys(CLE_RELANCE) as AccesAdmin[]) {
    const r = (reglages ?? []).find((x) => x.cle === CLE_RELANCE[acces]);
    if (r && typeof r.valeur === "string" && r.valeur.trim().length >= 10) modeles[acces] = r.valeur.trim();
  }
  return modeles;
}

/** Le prénom : le premier mot du nom, avec sa majuscule. Vide si le nom n'est pas renseigné. */
export function prenom(nom: string | null | undefined): string {
  const premier = (nom ?? "").trim().split(/\s+/)[0] ?? "";
  if (!premier || /[0-9@]/.test(premier)) return "";
  return premier
    .split("-")
    .map((p) => (p ? p.charAt(0).toLocaleUpperCase("fr-FR") + p.slice(1).toLocaleLowerCase("fr-FR") : p))
    .join("-");
}

export function composerRelance(modele: string, c: { nom: string | null; destination: string | null; projet: string | null; joursRestants: number }): string {
  const jours = c.joursRestants > 1 ? `${c.joursRestants} jours` : c.joursRestants === 1 ? "1 jour" : "quelques heures";
  return modele
    .replace(/\{prenom\}/g, prenom(c.nom))
    .replace(/\{destination\}/g, destinationDansPhrase(c.destination))
    .replace(/\{projet\}/g, nomProjetAdmin(c.projet).toLocaleLowerCase("fr-FR"))
    .replace(/\{jours\}/g, jours)
    .replace(/[ \t]+([,.])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function relancePour(c: Pick<ClientLigne, "nom" | "destination" | "projet" | "acces" | "essai_fin">, modeles: Record<AccesAdmin, string>, maintenant: Date): string {
  return composerRelance(modeles[c.acces] ?? RELANCES_DEFAUT.EXPIRE, { nom: c.nom, destination: c.destination, projet: c.projet, joursRestants: joursAvant(c.essai_fin, maintenant) });
}

// ---------------------------------------------------------------- Export

type Cellule = string | number | boolean | null | undefined;

function cellule(v: Cellule): string {
  let t = v === null || v === undefined ? "" : typeof v === "boolean" ? (v ? "oui" : "non") : String(v);
  // Une case qui commence par = + - ou @ serait lue comme une formule par un tableur : on la désarme (sauf un simple numéro).
  if (/^[=+\-@\t\r]/.test(t) && !/^[+-]?[\d\s().]+$/.test(t)) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Fichier lisible par Excel en français : point-virgule entre les cases, accents gardés. */
export function versCsv(entetes: string[], lignes: Cellule[][]): string {
  return `﻿${[entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;
}

export const ENTETES_CLIENTS = [
  "Nom",
  "E-mail",
  "Téléphone",
  "WhatsApp",
  "Pays de départ",
  "Ville",
  "Destination",
  "Projet",
  "Accès",
  "Fin de l'essai",
  "Fin de l'abonnement",
  "Formule",
  "Étapes faites",
  "Étapes du parcours",
  "Inscrit le",
  "Dernière relance",
];

export function ligneCsvClient(c: ClientLigne): Cellule[] {
  const { numero } = meilleurNumero(c);
  const wa = numeroWhatsApp(numero, c.pays_depart);
  return [
    c.nom,
    c.email ?? "",
    numero,
    wa ? `https://wa.me/${wa}` : "",
    nomDepart(c.pays_depart),
    c.ville_depart,
    nomDestination(c.destination),
    nomProjetAdmin(c.projet),
    LIBELLE_ACCES[c.acces] ?? c.acces,
    dateCourte(c.essai_fin),
    dateCourte(c.abonnement_fin),
    c.formule ?? "",
    c.etapes_faites,
    c.etapes_total,
    dateCourte(c.cree_le),
    dateCourte(c.derniere_relance),
  ];
}

// ---------------------------------------------------------------- Erreurs

const CLAIRS = /^(Réservé aux administrateurs|Valeur refusée|La base refuse|Rien à modifier|Réglage inconnu|Formule inconnue|Une valeur est attendue|Personne introuvable|Offre introuvable|Phrase introuvable|Parcours introuvable)/;

/** Message en français pour une erreur venue de la base. Les refus écrits par la base sont rendus tels quels. */
export function messageAdmin(erreur: unknown): string {
  const objet = typeof erreur === "object" && erreur ? (erreur as { message?: unknown; code?: unknown }) : null;
  const t = erreur instanceof Error ? erreur.message : objet && typeof objet.message === "string" ? objet.message : typeof erreur === "string" ? erreur : "";
  const code = objet && typeof objet.code === "string" ? objet.code : "";
  if (CLAIRS.test(t)) return t;
  if (code === "42501" || /permission denied/i.test(t)) return "Réservé aux administrateurs.";
  if (/JWT expired|invalid JWT|jwt/i.test(t)) return "Votre session a expiré. Reconnectez-vous.";
  if (/Failed to fetch|NetworkError|network|Load failed/i.test(t)) return "Pas de connexion. Vérifiez votre réseau puis réessayez.";
  if (/Invalid login credentials/i.test(t)) return "E-mail ou mot de passe incorrect.";
  if (/rate limit|too many/i.test(t)) return "Trop d'essais. Patientez une minute puis réessayez.";
  return t ? `La base a répondu : ${t}` : "Une erreur est survenue. Réessayez.";
}

/** Vrai quand la phrase porte un chiffre : la table tv_savoir la refusera. */
export function porteUnChiffre(phrase: string): boolean {
  return /[0-9]/.test(phrase);
}
