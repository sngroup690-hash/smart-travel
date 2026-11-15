// Académie de langues : les mots du métier.
// Un seul moteur d'examen, piloté par des fiches de format (data/langues/fiches.json).

export const NIVEAUX = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Niveau = (typeof NIVEAUX)[number];

/** CE = compréhension écrite, CO = compréhension orale, EE = expression écrite, EO = expression orale, LANGUE = structures de la langue. */
export type Competence = "CE" | "CO" | "EE" | "EO" | "LANGUE";

export type Mode = "ENTRAINEMENT" | "EXAMEN" | "REVISION";

export type Bande = { niveau: Niveau; min: number; max: number };
export type LigneNclc = { min: number; max: number; nclc: number };

/** Score sur une échelle (TCF : 100 à 699). L'organisme ne publie pas son calcul : on donne une fourchette. */
export type EstimationEchelle = { type: "echelle"; min: number; max: number; marge: number; hasard: number };
/** Points publics (Goethe : chaque bonne réponse vaut 1 point, multiplié par un coefficient). */
export type EstimationPoints = { type: "points"; coefficient: number; seuil: number; niveau: Niveau };
export type RegleEstimation = EstimationEchelle | EstimationPoints;

export type FichePartie = { numero: number; titre: string; detail: string; questions: number; /** Ce qu'il faut faire, dit comme à l'examen. */ consigne?: string };

export type FicheEpreuve = {
  code: string;
  nom: string;
  competence: Competence;
  questions: number;
  /** Durée officielle, en minutes. */
  duree: number;
  ordre: number;
  /** Le format officiel, ligne par ligne. */
  format: string[];
  /** Les parties qui servent à s'entraîner par morceaux. */
  parties: FichePartie[];
  /** Vrai quand le découpage en parties est le nôtre (l'examen réel n'a pas de parties). */
  partiesMaison?: boolean;
  /** Ce qu'il faut faire, quand la consigne est la même pour toute l'épreuve. */
  consigne?: string;
  estimation: RegleEstimation | null;
};

export type FicheExamen = {
  code: string;
  nom: string;
  nomComplet: string;
  organisme: string;
  langue: "fr" | "de" | "en";
  pays: string[];
  ordre: number;
  niveaux: string;
  dureeTotale: string;
  notation: string;
  objectif: { nclc: number; texte: string } | null;
  bandes: Bande[];
  nclc: { source: string; url: string; tables: Record<string, LigneNclc[]> } | null;
  epreuves: FicheEpreuve[];
  /** Exemples et pages officiels : proposés en lien seulement, jamais recopiés. */
  liens: { titre: string; url: string }[];
};

export type FicheModule = { code: string; nom: string; pays: string[]; examens: string[] };

// ---------------------------------------------------------------- Ce qui vient de la base

export type Choix = { cle: string; texte: string };

export type Correction = {
  bonne: string;
  juste: boolean;
  /** Pourquoi la bonne réponse est la bonne. */
  explication: string;
  /** Pourquoi chacun des autres choix est faux. */
  explications: Record<string, string>;
};

export type QuestionPassage = {
  id: string;
  /** Place dans le passage, à partir de 1. */
  numero: number;
  partie: number;
  niveau: Niveau;
  competence: string;
  texteId: string | null;
  enonce: string;
  choix: Choix[];
  reponse: string | null;
  /** Absente tant que la personne n'a pas répondu (ou tant que l'examen blanc n'est pas terminé). */
  correction: Correction | null;
};

export type TextePassage = { id: string; genre: string; titre: string; contenu: string };

export type Compte = { total: number; justes: number };

export type Bilan = {
  total: number;
  repondues: number;
  justes: number;
  parNiveau: Partial<Record<Niveau, Compte>>;
  parPartie: Record<string, Compte>;
  parCompetence: Record<string, Compte>;
};

export type Passage = {
  id: string;
  mode: Mode;
  examen: string;
  epreuve: string;
  partie: number | null;
  sujet: { numero: number; titre: string } | null;
  commenceLe: string;
  limiteLe: string | null;
  termineLe: string | null;
  /** L'heure de la base au moment de la réponse : sert à caler le minuteur. */
  maintenant: string;
  termine: boolean;
  bilan: Bilan | null;
  textes: TextePassage[];
  questions: QuestionPassage[];
};

export type PassageEnCours = { id: string; mode: Mode; partie: number | null; commenceLe: string; limiteLe: string | null; total: number; repondues: number };
export type Resultat = { id: string; termineLe: string; bilan: Bilan | null };

export type EpreuveOuverte = {
  examen: string;
  epreuve: string;
  /** Nombre de sujets complets ouverts. */
  sujets: number;
  /** Nombre de questions à revoir (dernière réponse fausse). */
  erreurs: number;
  enCours: PassageEnCours[];
  resultats: Resultat[];
};

export type Catalogue = {
  profil: boolean;
  acces: "ACTIF" | "ESSAI" | "EXPIRE";
  destination: string | null;
  projet: string | null;
  /** Ce que la feuille de route de la personne dit du test de langue. */
  testLangue: string;
  /** Après l'essai : questions d'entraînement ouvertes par jour. */
  entrainementJour: number;
  /** Après l'essai : examens blancs ouverts par jour (0 = réservés aux abonnés). */
  examensApresEssai: number;
  faitesAujourdhui: number;
  epreuves: EpreuveOuverte[];
};

// ---------------------------------------------------------------- Résultats affichés

export type EstimationScore =
  | {
      type: "echelle";
      /** Bornes de la fourchette, sur l'échelle de l'examen. */
      scoreMin: number;
      scoreMax: number;
      echelleMin: number;
      echelleMax: number;
      cecrlMin: Niveau | null;
      cecrlMax: Niveau | null;
      /** null = l'examen n'a pas de table NCLC. Un niveau à 0 = en dessous du plus petit niveau de la table. */
      nclc: { min: number; max: number; plancher: number; plafond: number } | null;
    }
  | {
      type: "points";
      pointsMin: number;
      pointsMax: number;
      pointsSur: number;
      /** Bonnes réponses qu'il faut pour tenir le seuil de réussite. */
      bonnesPourSeuil: number;
      seuil: number;
      niveau: Niveau;
      verdict: "au-dessus" | "autour" | "en-dessous";
    };
