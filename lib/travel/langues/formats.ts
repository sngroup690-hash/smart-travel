// Les fiches de format des examens : c'est elles qui pilotent le moteur.
// Elles viennent de data/langues/fiches.json (tiré de recherche/LANGUES.json, pages officielles lues le 15/11/2026).

import donnees from "../../../data/langues/fiches.json";
import type { Competence, FicheEpreuve, FicheExamen, FicheModule, Mode } from "./types";

const FICHES = donnees as unknown as { verifieLe: string; modules: FicheModule[]; examens: FicheExamen[] };

export const VERIFIE_LE: string = FICHES.verifieLe;
export const EXAMENS: FicheExamen[] = [...FICHES.examens].sort((a, b) => a.ordre - b.ordre);
export const MODULES: FicheModule[] = FICHES.modules;

export function ficheExamen(code: string): FicheExamen | null {
  return EXAMENS.find((e) => e.code === code) ?? null;
}

export function ficheEpreuve(examen: string, epreuve: string): FicheEpreuve | null {
  return ficheExamen(examen)?.epreuves.find((e) => e.code === epreuve) ?? null;
}

/** Adresse d'un examen dans le site : « TCF_CANADA » devient « tcf-canada ». */
export function adresseExamen(code: string): string {
  return code.toLowerCase().replace(/_/g, "-");
}

export function examenDepuisAdresse(morceau: string): FicheExamen | null {
  return ficheExamen(morceau.toUpperCase().replace(/-/g, "_"));
}

/**
 * Le module qui s'ouvre en premier dépend de la destination du profil :
 * allemand pour l'Allemagne, TCF et TEF Canada pour le Canada, TCF tout public pour la France…
 * Les autres modules restent accessibles.
 */
export function modulesPour(destination: string | null): { conseilles: FicheModule[]; autres: FicheModule[] } {
  const conseilles = destination ? MODULES.filter((m) => m.pays.includes(destination)) : [];
  return { conseilles, autres: MODULES.filter((m) => !conseilles.includes(m)) };
}

export const NOMS_MODES: Record<Mode, string> = {
  ENTRAINEMENT: "Entraînement corrigé",
  EXAMEN: "Examen blanc",
  REVISION: "Révision des erreurs",
};

/** Pourquoi une épreuve n'est pas encore jouable. Rien n'est simulé : on le dit simplement. */
export function raisonAVenir(competence: Competence): string {
  if (competence === "CO") return "Les enregistrements audio sont en préparation.";
  if (competence === "EE") return "La correction de vos textes sur la grille officielle est en préparation.";
  if (competence === "EO") return "L'enregistrement de votre voix et sa correction sur la grille officielle sont en préparation.";
  return "Les sujets de cette épreuve sont en cours d'écriture.";
}

/** Ce que la question fait travailler, dit simplement. */
export const NOMS_SAVOIR_FAIRE: Record<string, string> = {
  idee_generale: "Idée générale",
  detail: "Repérer un détail",
  intention: "Intention de l'auteur",
  implicite: "Lire entre les lignes",
  vocabulaire: "Vocabulaire",
  grammaire: "Grammaire",
};

export function nomSavoirFaire(code: string): string {
  return NOMS_SAVOIR_FAIRE[code] ?? code;
}

/** « 60 minutes », « 1 h 05 ». */
export function ecrireDuree(minutes: number): string {
  if (minutes <= 60) return `${minutes} minutes`;
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  return reste === 0 ? `${heures} heures` : `${heures} h ${String(reste).padStart(2, "0")}`;
}

/** Minuteur : « 59:07 », ou « 1:02:15 » au-delà d'une heure. */
export function ecrireMinuteur(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const reste = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${reste}` : `${m}:${reste}`;
}
