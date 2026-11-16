// Apprendre en jouant : les formes communes au jeu (goûts, missions, mots, récompenses, vidéos).
// Le contenu vit dans data/langues/jeu ; ce qui est propre à la personne vit dans la base (migration 009).

export const LANGUES_JEU = ["de", "en", "fr", "it"] as const;
export type LangueJeu = (typeof LANGUES_JEU)[number];

export const NIVEAUX_RESSENTIS = ["DEBUTANT", "BASES", "MOYEN", "AVANCE"] as const;
export type NiveauRessenti = (typeof NIVEAUX_RESSENTIS)[number];

export const MINUTES = [5, 10, 15] as const;
export type Minutes = (typeof MINUTES)[number];

/** Les cinq sortes de missions. L'ordre sert à faire tourner les missions d'un jour à l'autre. */
export const GENRES = ["MOT", "DIALOGUE", "ORDRE", "VRAI_FAUX", "CHRONO"] as const;
export type Genre = (typeof GENRES)[number];

export type Gouts = { langue: LangueJeu; niveau: NiveauRessenti; minutes: Minutes; gouts: string[] };

// ---------------------------------------------------------------- Ce que la base sait de la personne
/** Où en est un mot, un dialogue ou une affirmation : boîte 1 (à revoir demain) à 5 (bien connu). */
export type EtatMot = { cle: string; boite: number; justes: number; fautes: number; creeLe: string; vuLe: string };

export type MissionFaite = { rang: number; genre: Genre; justes: number; total: number; miles: number };

export type EtatJeu = {
  profil: boolean;
  /** Vrai : tout est ouvert. Faux : un nombre de missions et de vidéos par jour. */
  complet: boolean;
  destination: string | null;
  projet: string | null;
  /** La date du jour à Douala (AAAA-MM-JJ) : c'est la base qui la donne, jamais le téléphone. */
  jour: string;
  gouts: Gouts | null;
  /** Nombre de missions de l'objectif du jour. */
  objectif: number;
  miles: number;
  serie: number;
  joueAujourdhui: boolean;
  /** Vrai quand un seul jour a été manqué et qu'un billet flexible va sauver la série à la prochaine mission. */
  jokerEnJeu: boolean;
  record: number;
  jokers: number;
  missions: number;
  parfaites: number;
  videos: number;
  objectifs: number;
  quotaMissions: number | null;
  quotaVideos: number | null;
  aujourdhui: { missions: MissionFaite[]; videos: string[] };
  semaine: { jour: string; missions: number; videos: number }[];
  mots: EtatMot[];
  videosVues: string[];
  tampons: { code: string; gagneLe: string }[];
};

export type Resultat = { cle: string; juste: boolean };

/** Ce que la base rend à la fin d'une mission ou d'une activité vidéo. */
export type Suite = {
  dejaFaite: boolean;
  justes: number;
  total: number;
  miles: number;
  parfait: boolean;
  primeSerie: number;
  primeObjectif: number;
  premiereDuJour: boolean;
  jokerUtilise: boolean;
  jokerGagne: boolean;
  tampons: string[];
  etat: EtatJeu | null;
};

// ---------------------------------------------------------------- Le contenu
export type Mot = {
  cle: string;
  theme: string;
  niveau: string;
  /** Le mot ou l'expression dans la langue apprise (avec son article quand il y en a un). */
  mot: string;
  /** Le sens en français (pour le français : une définition simple). */
  sens: string;
  /** Une phrase courte qui emploie le mot. */
  phrase: string;
  phraseSens: string;
};

export type Replique = { qui: "A" | "B"; texte: string; sens: string };
export type Phrase = { texte: string; sens: string };

export type Dialogue = {
  cle: string;
  theme: string;
  niveau: string;
  titre: string;
  lignes: Replique[];
  /** Place de la réplique à trouver dans `lignes`. */
  trou: number;
  bonne: Phrase;
  /** Deux phrases justes dans la langue, mais qui ne répondent pas à la situation. */
  pieges: Phrase[];
  aide: string;
};

export type Affirmation = { cle: string; theme: string; niveau: string; texte: string; vrai: boolean; pourquoi: string };

export type Lexique = {
  langue: LangueJeu;
  mots: Mot[];
  dialogues: Dialogue[];
  affirmations: Affirmation[];
};

export type Theme = { code: string; nom: string; detail: string };

export type FicheLangue = {
  code: LangueJeu;
  nom: string;
  /** Code du pays pour le drapeau. */
  pays: string;
  /** Code de la voix du téléphone (lecture à voix haute). */
  voix: string;
  /** Destinations pour lesquelles cette langue est conseillée. */
  destinations: string[];
  /** Les niveaux du contenu, du plus simple au plus difficile. */
  niveaux: string[];
  /** Niveau de départ selon le niveau ressenti. */
  depart: Record<NiveauRessenti, string>;
};

// ---------------------------------------------------------------- Une mission prête à jouer
export type CarteVraiFaux = {
  cle: string;
  texte: string;
  /** Le morceau dans la langue apprise, pour l'écouter. */
  cible: string | null;
  vrai: boolean;
  pourquoi: string;
};

export type CarteChrono = { cle: string; question: string; choix: string[]; bonne: string; sorte: "SENS" | "ARTICLE" };

type Commun = { rang: number; themes: string[]; /** Mots jamais vus : montrés avant de jouer. */ decouverte: Mot[] };

export type Mission =
  | (Commun & { genre: "MOT"; mots: Mot[] })
  | (Commun & { genre: "ORDRE"; mots: Mot[] })
  | (Commun & { genre: "DIALOGUE"; dialogues: Dialogue[] })
  | (Commun & { genre: "VRAI_FAUX"; cartes: CarteVraiFaux[] })
  | (Commun & { genre: "CHRONO"; cartes: CarteChrono[]; secondes: number });

// ---------------------------------------------------------------- Séries et vidéos
export type GenreRessource = "serie" | "chaine" | "emission" | "cours_video" | "podcast_video";

export type Ressource = {
  id: string;
  langue: LangueJeu;
  titre: string;
  editeur: string;
  genre: GenreRessource;
  /** Adresse officielle (site de l'éditeur ou sa chaîne officielle). */
  url: string;
  niveaux: string[];
  themes: string[];
  pourquoi: string;
  /** L'activité à faire en regardant. */
  activite: string;
};
