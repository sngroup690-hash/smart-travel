// Essai gratuit de 7 jours puis abonnement : où en est la personne.
// La vraie barrière est dans la base (fonctions tv_acces et tv_feuille) ; ce fichier sert à l'affichage.

import type { Acces, Etape } from "./types";

const JOUR = 24 * 60 * 60 * 1000;

export function etatAcces(essaiFin: string | null, abonnementFin: string | null, maintenant: Date): { acces: Acces; joursRestants: number } {
  const fin = (texte: string | null) => (texte ? new Date(texte).getTime() : 0);
  if (fin(abonnementFin) > maintenant.getTime()) {
    return { acces: "ACTIF", joursRestants: Math.ceil((fin(abonnementFin) - maintenant.getTime()) / JOUR) };
  }
  const reste = fin(essaiFin) - maintenant.getTime();
  if (reste > 0) return { acces: "ESSAI", joursRestants: Math.ceil(reste / JOUR) };
  return { acces: "EXPIRE", joursRestants: 0 };
}

export type EtatEtape = "faite" | "en-cours" | "a-venir" | "reservee";

/**
 * Déblocage progressif : la première étape non validée est « en cours », les suivantes attendent.
 * Une étape réservée aux abonnés reste fermée tant que l'accès est expiré.
 */
export function etatsEtapes(etapes: Etape[]): { etape: Etape; etat: EtatEtape }[] {
  let enCoursTrouvee = false;
  return [...etapes]
    .sort((a, b) => a.ordre - b.ordre)
    .map((etape) => {
      if (etape.faite) return { etape, etat: "faite" as const };
      if (etape.reservee) return { etape, etat: "reservee" as const };
      if (!enCoursTrouvee) {
        enCoursTrouvee = true;
        return { etape, etat: "en-cours" as const };
      }
      return { etape, etat: "a-venir" as const };
    });
}

/** Part des étapes validées, entre 0 et 1. */
export function avancement(etapes: Pick<Etape, "faite">[]): number {
  return etapes.length ? etapes.filter((e) => e.faite).length / etapes.length : 0;
}
