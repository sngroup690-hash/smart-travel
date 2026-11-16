// Séries, chaînes et vidéos gratuites et légales, avec une activité à faire en regardant.
// Le catalogue (data/langues/jeu/ressources.json) est composé par scripts/langues-ressources.mjs, qui ouvre chaque
// adresse et ne garde que celles qui répondent. Rien n'est copié : un titre, une adresse officielle, une activité.

import brut from "../../../../data/langues/jeu/ressources.json";
import { hasard, melanger } from "./composer";
import { ficheLangue, situationsPour, themesDuJoueur } from "./contenu";
import type { EtatJeu, GenreRessource, LangueJeu, Lexique, Mot, NiveauRessenti, Ressource } from "./types";

const CATALOGUE = brut as unknown as { verifieLe: string; ressources: Ressource[] };

export const RESSOURCES: Ressource[] = CATALOGUE.ressources;
/** Date du dernier contrôle de tous les liens. */
export const LIENS_VERIFIES_LE: string = CATALOGUE.verifieLe;

export const NOMS_GENRES_RESSOURCES: Record<GenreRessource, string> = {
  serie: "Série",
  chaine: "Chaîne",
  emission: "Émission",
  cours_video: "Cours en vidéo",
  podcast_video: "Podcast",
};

export type Activite = { code: string; nom: string; consigne: string };

/** Les activités à faire en regardant. Aucune ne demande de recopier des sous-titres ou des paroles. */
export const ACTIVITES: Record<string, Activite> = {
  BINGO: { code: "BINGO", nom: "Bingo d'écoute", consigne: "Regardez trois à six minutes. Touchez un mot de la grille dès que vous l'entendez ou que vous le lisez à l'écran. Trois mots suffisent." },
  TROIS_MOTS: { code: "TROIS_MOTS", nom: "Trois mots attrapés", consigne: "Regardez trois à six minutes. Attrapez trois mots ou expressions que vous comprenez, et écrivez-les ici." },
  PARI: { code: "PARI", nom: "Le pari", consigne: "Avant de lancer l'épisode, lisez son titre et pariez : de quoi va-t-il parler ? Regardez trois à six minutes, puis dites si vous aviez vu juste." },
  ACTEUR: { code: "ACTEUR", nom: "Faites l'acteur", consigne: "Choisissez une phrase courte de la vidéo. Mettez sur pause et répétez-la trois fois à voix haute, avec le même ton que la personne." },
};

export function activiteDe(ressource: Ressource): Activite {
  return ACTIVITES[ressource.activite] ?? ACTIVITES.TROIS_MOTS;
}

/** Les niveaux qui conviennent à la personne, d'après son niveau ressenti. */
export function niveauxConseilles(langue: LangueJeu, ressenti: NiveauRessenti): string[] {
  if (langue === "fr") return ressenti === "AVANCE" ? ["B2", "C1"] : ressenti === "MOYEN" ? ["B2", "C1"] : ["B1", "B2"];
  return ressenti === "DEBUTANT" ? ["A1", "A2"] : ressenti === "BASES" ? ["A2", "B1"] : ressenti === "MOYEN" ? ["B1", "B2"] : ["B2", "C1"];
}

export type Selection = { pourVous: Ressource[]; autres: Ressource[] };

/**
 * Les ressources de la langue de la personne : d'abord celles qui croisent ses goûts ou son projet ET son niveau.
 * Dans chaque groupe, les goûts passent devant le projet : on apprend mieux avec ce qu'on aime.
 */
export function ressourcesPour(etat: EtatJeu, catalogue: Ressource[] = RESSOURCES): Selection {
  const gouts = etat.gouts;
  if (!gouts) return { pourVous: [], autres: [] };
  const situations = situationsPour(etat.projet);
  const niveaux = niveauxConseilles(gouts.langue, gouts.niveau);
  // Un seul goût en commun pèse plus que toutes les situations du projet réunies.
  const note = (r: Ressource) => r.themes.reduce((n, t) => n + (gouts.gouts.includes(t) ? 10 : situations.includes(t) ? 1 : 0), 0);
  const auNiveau = (r: Ressource) => r.niveaux.some((n) => niveaux.includes(n));
  const toutes = catalogue.filter((r) => r.langue === gouts.langue);
  const tri = (a: Ressource, b: Ressource) => note(b) - note(a) || a.titre.localeCompare(b.titre);
  const pourVous = toutes.filter((r) => auNiveau(r) && note(r) > 0).sort(tri);
  const autres = toutes.filter((r) => !pourVous.includes(r)).sort((a, b) => Number(auNiveau(b)) - Number(auNiveau(a)) || tri(a, b));
  return { pourVous, autres };
}

/** Neuf mots pour le bingo d'écoute : pris dans les thèmes de la ressource, puis dans ceux de la personne. */
export function grilleBingo(lexique: Lexique, etat: EtatJeu, ressource: Ressource): Mot[] {
  if (!etat.gouts) return [];
  const langue = ficheLangue(etat.gouts.langue);
  const mesThemes = themesDuJoueur(etat.gouts.gouts, etat.projet);
  const simples = (langue?.niveaux ?? []).slice(0, 2);
  const courts = lexique.mots.filter((m) => m.mot.split(" ").length <= 3);
  const alea = hasard(`bingo|${ressource.id}|${etat.jour}`);
  const duSujet = melanger(courts.filter((m) => ressource.themes.includes(m.theme) && simples.includes(m.niveau)), alea);
  const aMoi = melanger(courts.filter((m) => mesThemes.includes(m.theme) && !ressource.themes.includes(m.theme) && simples.includes(m.niveau)), alea);
  const reste = melanger(courts.filter((m) => ressource.themes.includes(m.theme) && !simples.includes(m.niveau)), alea);
  return [...duSujet, ...aMoi, ...reste].slice(0, 9);
}

/** Vrai quand la personne sans accès complet a fait son activité vidéo du jour. */
export function limiteVideos(etat: EtatJeu): boolean {
  return etat.quotaVideos !== null && etat.aujourdhui.videos.length >= etat.quotaVideos;
}
