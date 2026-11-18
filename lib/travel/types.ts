// Les mots du métier, partagés par tout le site.

export type Projet = "ETUDES" | "TRAVAIL" | "LANGUE" | "TOURISME";

export type Diplome = "AUCUN" | "BEPC" | "BAC" | "LICENCE" | "MASTER" | "DOCTORAT" | "CERTIFICAT_PRO" | "BTS";

export type Situation = "CELIBATAIRE" | "MARIE" | "AUTRE";

/** Les réponses du questionnaire d'arrivée (5 étapes). */
export type Reponses = {
  projet: Projet | null;
  paysDepart: string | null;
  villeDepart: string | null;
  destination: string | null;
  diplome: Diplome | null;
  domaine: string;
  experienceAns: number | null;
  langues: string[];
  passeport: boolean | null;
  /** AAAA-MM-JJ */
  passeportExpire: string | null;
  situation: Situation | null;
  enfants: number;
  /** Montant saisi dans la devise locale. */
  capital: number | null;
  devise: string | null;
  /** Durée prévue du séjour : en jours pour un voyage, en mois pour un séjour linguistique. */
  duree: number | null;
};

export const REPONSES_VIDES: Reponses = {
  projet: null,
  paysDepart: null,
  villeDepart: null,
  destination: null,
  diplome: null,
  domaine: "",
  experienceAns: null,
  langues: [],
  passeport: null,
  passeportExpire: null,
  situation: null,
  enfants: 0,
  capital: null,
  devise: null,
  duree: null,
};

/** Un montant tel qu'il est publié par sa source, dans sa devise d'origine. */
export type Montant = {
  montant: number | null;
  devise: string;
  detail?: string;
  source?: string;
  libelle?: string;
  /** « jour » ou « mois » quand le montant exigé dépend de la durée du séjour. */
  unite?: "total" | "jour" | "mois";
  /** Vrai quand la règle officielle ne demande aucune somme (visa de travail : c'est le contrat qui compte). */
  nonExige?: boolean;
  /** Vrai quand des fonds sont demandés mais que le pays ne publie aucun chiffre. */
  sansMontantFixe?: boolean;
  /** Durée retenue par défaut, et durée maximale comptée par la règle (montants par jour ou par mois). */
  dureeDefaut?: number;
  dureeMax?: number;
};

export type Delai = { officiel: number | null; terrain: number | null; detail?: string; source?: string };

/** Ce que tout le monde peut voir d'un parcours, avant même de créer un compte. */
export type Apercu = {
  id: string;
  depart: string;
  destination: string;
  projet: Projet;
  nomVisa: string;
  resume: string;
  preuveFonds: Montant | null;
  fraisVisa: Montant | null;
  autresFrais: Montant[];
  delai: Delai | null;
  testLangue: string;
  verifieLe: string | null;
  /** Estimation du billet d'avion (aller simple), devise locale du pays de départ. */
  vol: { min: number | null; max: number | null; devise: string; depuis?: string; note?: string; source?: string } | null;
  etapes: { ordre: number; titre: string }[];
};

export type Acces = "ESSAI" | "ACTIF" | "EXPIRE";

export type Etape = {
  id: string;
  ordre: number;
  titre: string;
  /** Vide quand l'étape est réservée aux abonnés. */
  description: string | null;
  documents: string[];
  ou: string | null;
  cout: Montant | null;
  reservee: boolean;
  faite: boolean;
};

export type Conseil = { texte: string; source?: string };

export type Feuille = {
  acces: Acces;
  essaiFin: string | null;
  abonnementFin: string | null;
  etapesGratuites: number;
  procedure: {
    id: string;
    nomVisa: string;
    resume: string;
    conditions: string[];
    testLangue: string;
    arnaques: string[];
    /** Vides quand l'accès est expiré. */
    motifsRefus: string[];
    conseils: Conseil[];
    sources: string[];
    verifieLe: string | null;
  } | null;
  etapes: Etape[];
};

export type Point = {
  id: string;
  categorie: string;
  nom: string;
  ville: string;
  adresse: string;
  latitude: number | null;
  longitude: number | null;
  telephone: string;
  site: string;
  horaires: string;
  note: string;
  paysConcernes: string[];
  source: string;
};

export type Demarche = {
  code: string;
  titre: string;
  description: string;
  cout: Montant | null;
  delai: string;
  pieces: string[];
  ou: string;
  enLigne: string;
  pieges: string[];
  sources: string[];
};
