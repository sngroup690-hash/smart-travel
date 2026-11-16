// Apprendre en jouant : les règles écrites en clair (objectif du jour, retour des mots, statuts, tampons).
// Les miles, la série et les tampons sont comptés par la base (supabase/migrations/009_tv_langues_jeu.sql) :
// ce fichier sert à l'affichage et au choix des mots. Un essai vérifie que les deux disent la même chose.

import type { EtatMot, Genre } from "./types";

/** Nombre de missions de l'objectif du jour, selon les minutes choisies. */
export function objectifDe(minutes: number): number {
  return minutes >= 15 ? 7 : minutes >= 10 ? 5 : 3;
}

/** Mots nouveaux par jour, selon les minutes choisies : peu de mots, mais revus souvent. */
export function nouveauxParJour(minutes: number): number {
  return minutes >= 15 ? 7 : minutes >= 10 ? 6 : 4;
}

/** Quand trop de mots attendent d'être revus, on n'en découvre plus de nouveaux ce jour-là. */
export const RETARD_SANS_NOUVEAUTE = 16;

/** Une mission au-delà de l'objectif reste possible (missions bonus), jusqu'à ce rang. */
export const RANG_MAX = 12;

/**
 * Jours d'attente avant de revoir un mot, selon sa boîte (la boîte 0 n'existe pas).
 * Écarts qui s'allongent (répétition espacée, boîtes de Leitner) : 1, 3, 7, 16, 35 jours.
 */
export const INTERVALLES = [0, 1, 3, 7, 16, 35];

/** Un mot est « connu » à partir de cette boîte (trouvé au moins deux jours différents). */
export const BOITE_CONNU = 3;

const UN_JOUR = 86400000;

/** Numéro du jour (AAAA-MM-JJ), pour compter des écarts sans se soucier de l'heure. */
export function numeroJour(jour: string): number {
  const t = Date.parse(`${jour.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? Math.floor(t / UN_JOUR) : 0;
}

export function joursEntre(avant: string, apres: string): number {
  return numeroJour(apres) - numeroJour(avant);
}

/** Vrai quand le mot doit revenir aujourd'hui (ou aurait dû revenir avant). */
export function estDu(mot: EtatMot, jour: string): boolean {
  const attente = INTERVALLES[Math.max(1, Math.min(5, mot.boite))] ?? 1;
  return joursEntre(mot.vuLe, jour) >= attente;
}

// ---------------------------------------------------------------- Statuts (niveaux du joueur)
export const STATUTS = [
  { miles: 0, nom: "Passager" },
  { miles: 200, nom: "Voyageur" },
  { miles: 600, nom: "Explorateur" },
  { miles: 1500, nom: "Globe-trotter" },
  { miles: 3500, nom: "Grand voyageur" },
  { miles: 7000, nom: "Commandant de bord" },
  { miles: 12000, nom: "Ambassadeur" },
] as const;

export type Statut = {
  rang: number;
  nom: string;
  /** Le statut suivant, ou null au sommet. */
  suivant: { nom: string; miles: number; reste: number } | null;
  /** Avancement vers le statut suivant, entre 0 et 1. */
  avancement: number;
};

export function statutDe(miles: number): Statut {
  const m = Math.max(0, Math.floor(miles));
  let rang = 0;
  for (let i = 0; i < STATUTS.length; i++) if (m >= STATUTS[i].miles) rang = i;
  const ici = STATUTS[rang];
  const apres = STATUTS[rang + 1];
  if (!apres) return { rang: rang + 1, nom: ici.nom, suivant: null, avancement: 1 };
  return {
    rang: rang + 1,
    nom: ici.nom,
    suivant: { nom: apres.nom, miles: apres.miles, reste: apres.miles - m },
    avancement: (m - ici.miles) / (apres.miles - ici.miles),
  };
}

// ---------------------------------------------------------------- Missions
export const NOMS_GENRES: Record<Genre, { nom: string; detail: string }> = {
  MOT: { nom: "Mot mystère", detail: "Retrouvez le mot, lettre par lettre." },
  DIALOGUE: { nom: "Dialogue", detail: "Choisissez la bonne réplique." },
  ORDRE: { nom: "Phrase en désordre", detail: "Remettez les mots dans l'ordre." },
  VRAI_FAUX: { nom: "Vrai ou faux", detail: "Tranchez, vite et bien." },
  CHRONO: { nom: "Contre la montre", detail: "Le plus de bonnes réponses avant la fin du temps." },
};

/** Miles d'une mission : la base fait le même calcul. */
export function milesMission(genre: Genre, justes: number, total: number): { miles: number; parfait: boolean } {
  const parfait = total >= 3 && justes === total;
  return { miles: (genre === "CHRONO" ? 5 : 10) * justes + (parfait ? 15 : 0), parfait };
}

export const PRIME_OBJECTIF = 30;
export const MILES_VIDEO = 20;

/** Prime de série, donnée à la première mission du jour. */
export function primeSerie(serie: number): number {
  return 5 * Math.min(Math.max(serie, 0), 7);
}

// ---------------------------------------------------------------- Tampons du passeport de langue
export type Tampon = { code: string; nom: string; detail: string; famille: "depart" | "serie" | "mots" | "jeu" | "videos" | "miles" };

export const TAMPONS: Tampon[] = [
  { code: "DECOLLAGE", nom: "Décollage", detail: "Terminer une première mission.", famille: "depart" },
  { code: "SERIE_3", nom: "Trois jours de suite", detail: "Jouer trois jours de suite.", famille: "serie" },
  { code: "SERIE_7", nom: "Une semaine de suite", detail: "Jouer sept jours de suite.", famille: "serie" },
  { code: "SERIE_14", nom: "Deux semaines de suite", detail: "Jouer quatorze jours de suite.", famille: "serie" },
  { code: "SERIE_30", nom: "Un mois de suite", detail: "Jouer trente jours de suite.", famille: "serie" },
  { code: "SANS_FAUTE_5", nom: "Sans faute", detail: "Réussir cinq missions sans aucune erreur.", famille: "jeu" },
  { code: "SANS_FAUTE_25", nom: "Main sûre", detail: "Réussir vingt-cinq missions sans aucune erreur.", famille: "jeu" },
  { code: "MOTS_25", nom: "Premiers bagages", detail: "Connaître 25 mots (trouvés deux jours différents).", famille: "mots" },
  { code: "MOTS_100", nom: "Valise pleine", detail: "Connaître 100 mots.", famille: "mots" },
  { code: "MOTS_250", nom: "Excédent de bagages", detail: "Connaître 250 mots.", famille: "mots" },
  { code: "TOUCHE_A_TOUT", nom: "Touche-à-tout", detail: "Jouer aux cinq sortes de missions.", famille: "jeu" },
  { code: "ECLAIR", nom: "Éclair", detail: "Donner 12 bonnes réponses dans un seul contre-la-montre.", famille: "jeu" },
  { code: "SPECTATEUR", nom: "Spectateur", detail: "Faire une première activité devant une vidéo.", famille: "videos" },
  { code: "CINEPHILE", nom: "Cinéphile", detail: "Faire dix activités devant des séries ou des vidéos.", famille: "videos" },
  { code: "JOURNEE_PLEINE", nom: "Journée pleine", detail: "Atteindre l'objectif du jour.", famille: "depart" },
  { code: "SEMAINE_PLEINE", nom: "Semaine pleine", detail: "Atteindre l'objectif du jour sept fois.", famille: "serie" },
  { code: "MILLE_MILES", nom: "Mille miles", detail: "Gagner 1 000 miles.", famille: "miles" },
  { code: "GRAND_VOYAGEUR", nom: "Cinq mille miles", detail: "Gagner 5 000 miles.", famille: "miles" },
];

export function tampon(code: string): Tampon | null {
  return TAMPONS.find((t) => t.code === code) ?? null;
}
