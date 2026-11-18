// Calculateur de faisabilité : compare le capital de la personne au budget réel du parcours
// (preuve de fonds + frais de visa + billet d'avion), puis donne un score de préparation.
// Aucun montant n'est écrit ici : tout vient de la base (sources officielles, vérifiées et datées).

import { versEuro, type Taux } from "./devises";
import type { Apercu, Projet, Reponses } from "./types";

export type Ligne = {
  cle: string;
  libelle: string;
  montant: number | null;
  devise: string;
  euros: number | null;
  detail?: string;
  source?: string;
  /** Vrai pour le billet d'avion : c'est une fourchette constatée, pas un tarif officiel. */
  estimation?: boolean;
  /** Vrai quand la règle officielle ne demande aucune somme. */
  nonExige?: boolean;
  /** Vrai quand des fonds sont demandés sans chiffre officiel : la ligne ne peut pas être comptée. */
  sansMontantFixe?: boolean;
};

export type Niveau = "vert" | "jaune" | "rouge" | "inconnu";

export type Faisabilite = {
  /** Les lignes qui font le total : preuve de fonds, frais de visa, billet d'avion. */
  lignes: Ligne[];
  /** Les autres frais, selon le cas de chacun : montrés à part, jamais ajoutés au total. */
  autres: Ligne[];
  /** Somme des lignes dont le montant est connu. */
  totalEur: number;
  /** Vrai si au moins un montant du total manque : le total est alors un minimum. */
  incomplet: boolean;
  capitalEur: number | null;
  /** 1 = budget couvert à 100 %. Peut dépasser 1. `null` si le capital n'est pas connu. */
  couverture: number | null;
  /** Ce qu'il reste à réunir, en euros (0 si le budget est couvert). */
  ecartEur: number;
  niveau: Niveau;
  /** Le budget officiel est calculé pour une personne seule. */
  avecFamille: boolean;
  /** Quand la preuve de fonds dépend de la durée : l'unité et la durée retenue. */
  duree: { unite: "jour" | "mois"; valeur: number; max: number } | null;
};

/** Durée de séjour retenue quand la personne n'a rien indiqué. */
export const DUREE_PAR_DEFAUT = { jour: 14, mois: 6 } as const;
export const DUREE_MAX = { jour: 90, mois: 12 } as const;

export function dureeRetenue(unite: "jour" | "mois", choisie: number | null | undefined, defaut?: number, max?: number): number {
  const plafond = Math.min(DUREE_MAX[unite], max && max > 0 ? max : DUREE_MAX[unite]);
  const d = typeof choisie === "number" && Number.isFinite(choisie) ? Math.round(choisie) : defaut && defaut > 0 ? defaut : DUREE_PAR_DEFAUT[unite];
  return Math.max(1, Math.min(plafond, d));
}

function ligne(cle: string, libelle: string, montant: number | null | undefined, devise: string, taux: Taux, plus: Partial<Ligne> = {}): Ligne {
  const connu = typeof montant === "number" && Number.isFinite(montant) && montant >= 0 ? montant : null;
  return { cle, libelle, montant: connu, devise, euros: connu === null ? null : versEuro(connu, devise, taux), ...plus };
}

export function calculerFaisabilite(apercu: Apercu, reponses: Pick<Reponses, "capital" | "devise" | "situation" | "enfants" | "duree">, taux: Taux): Faisabilite {
  const lignes: Ligne[] = [];
  let duree: Faisabilite["duree"] = null;

  const fonds = apercu.preuveFonds;
  if (fonds) {
    if (fonds.nonExige) {
      lignes.push(ligne("fonds", "Preuve de fonds", 0, fonds.devise, taux, { detail: fonds.detail, source: fonds.source, nonExige: true }));
    } else if ((fonds.unite === "jour" || fonds.unite === "mois") && fonds.montant !== null) {
      const valeur = dureeRetenue(fonds.unite, reponses.duree, fonds.dureeDefaut, fonds.dureeMax);
      duree = { unite: fonds.unite, valeur, max: Math.min(DUREE_MAX[fonds.unite], fonds.dureeMax && fonds.dureeMax > 0 ? fonds.dureeMax : DUREE_MAX[fonds.unite]) };
      const nom = fonds.unite === "jour" ? (valeur > 1 ? "jours" : "jour") : "mois";
      lignes.push(ligne("fonds", `Preuve de fonds pour ${valeur} ${nom}`, fonds.montant * valeur, fonds.devise, taux, { detail: fonds.detail, source: fonds.source }));
    } else {
      lignes.push(ligne("fonds", "Preuve de fonds exigée", fonds.montant, fonds.devise, taux, { detail: fonds.detail, source: fonds.source, sansMontantFixe: fonds.sansMontantFixe && fonds.montant === null ? true : undefined }));
    }
  }
  if (apercu.fraisVisa) {
    lignes.push(ligne("visa", "Frais de visa", apercu.fraisVisa.montant, apercu.fraisVisa.devise, taux, { detail: apercu.fraisVisa.detail, source: apercu.fraisVisa.source }));
  }
  if (apercu.vol && apercu.vol.min !== null) {
    lignes.push(
      ligne("vol", "Billet d'avion (aller simple, à partir de)", apercu.vol.min, apercu.vol.devise, taux, {
        detail: apercu.vol.note,
        source: apercu.vol.source,
        estimation: true,
      }),
    );
  }
  const autres = apercu.autresFrais.map((f, i) => ligne(`frais-${i}`, f.libelle || "Autre frais", f.montant, f.devise, taux, { detail: f.detail, source: f.source }));

  const totalEur = lignes.reduce((somme, l) => somme + (l.euros ?? 0), 0);
  const incomplet = lignes.some((l) => l.euros === null);
  const capitalEur = reponses.capital !== null && reponses.devise ? versEuro(reponses.capital, reponses.devise, taux) : null;
  const couverture = capitalEur === null ? null : totalEur > 0 ? capitalEur / totalEur : 1;
  const ecartEur = capitalEur === null ? totalEur : Math.max(0, totalEur - capitalEur);
  const niveau: Niveau = couverture === null ? "inconnu" : couverture >= 1 ? "vert" : couverture >= 0.6 ? "jaune" : "rouge";

  return {
    lignes,
    autres,
    totalEur,
    incomplet,
    capitalEur,
    couverture,
    ecartEur,
    niveau,
    avecFamille: reponses.situation === "MARIE" || reponses.enfants > 0,
    duree,
  };
}

export type PointScore = { cle: string; libelle: string; obtenu: number; sur: number; conseil: string };

/** Nombre de mois entiers entre aujourd'hui et la date donnée (négatif si la date est passée). */
export function moisRestants(date: string | null, aujourdhui: Date): number | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const fin = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(fin.getTime())) return null;
  const mois = (fin.getUTCFullYear() - aujourdhui.getUTCFullYear()) * 12 + (fin.getUTCMonth() - aujourdhui.getUTCMonth());
  return fin.getUTCDate() < aujourdhui.getUTCDate() ? mois - 1 : mois;
}

const SANS_TEST: Projet[] = ["TOURISME"];

/**
 * Score de préparation sur 100. Il mesure où en est le dossier, pas les chances d'obtenir le visa :
 * la décision appartient toujours au consulat.
 */
export function scorePreparation(
  reponses: Reponses,
  couverture: number | null,
  langueDestination: string,
  avancement: number,
  aujourdhui: Date,
): { score: number; points: PointScore[] } {
  const points: PointScore[] = [];

  // 1. Passeport (20 points)
  const mois = reponses.passeport ? moisRestants(reponses.passeportExpire, aujourdhui) : null;
  if (!reponses.passeport) {
    points.push({ cle: "passeport", libelle: "Passeport", obtenu: 0, sur: 20, conseil: "Sans passeport, rien ne peut commencer. C'est la première démarche à lancer." });
  } else if (mois === null) {
    points.push({ cle: "passeport", libelle: "Passeport", obtenu: 10, sur: 20, conseil: "Indiquez la date de fin de validité pour vérifier qu'il couvre tout le projet." });
  } else if (mois >= 12) {
    points.push({ cle: "passeport", libelle: "Passeport", obtenu: 20, sur: 20, conseil: "Passeport valable assez longtemps." });
  } else if (mois >= 6) {
    points.push({ cle: "passeport", libelle: "Passeport", obtenu: 10, sur: 20, conseil: "Il expire dans moins d'un an. Pour un long séjour, mieux vaut le renouveler avant de déposer." });
  } else {
    points.push({ cle: "passeport", libelle: "Passeport", obtenu: 0, sur: 20, conseil: "Il expire dans moins de 6 mois : à renouveler avant toute demande de visa." });
  }

  // 2. Budget (40 points)
  const part = couverture === null ? 0 : Math.max(0, Math.min(1, couverture));
  points.push({
    cle: "budget",
    libelle: "Budget",
    obtenu: Math.round(part * 40),
    sur: 40,
    conseil:
      couverture === null
        ? "Indiquez votre capital pour savoir si le budget est couvert."
        : part >= 1
          ? "Le budget exigé est couvert."
          : "Le budget exigé n'est pas encore couvert : c'est le premier point à travailler.",
  });

  // 3. Langue (15 points) : pas de test pour un court séjour.
  const sansTest = reponses.projet !== null && SANS_TEST.includes(reponses.projet);
  const langueOk = sansTest || reponses.langues.some((l) => langueDestination.toLowerCase().includes(l.toLowerCase()));
  points.push({
    cle: "langue",
    libelle: "Langue",
    obtenu: langueOk ? 15 : 0,
    sur: 15,
    conseil: sansTest ? "Pas de test de langue pour un court séjour." : langueOk ? "Vous parlez déjà une langue du pays. Il restera à le prouver par un test si le visa le demande." : `La langue du pays (${langueDestination.toLowerCase()}) est à apprendre : commencez tôt, c'est souvent le plus long.`,
  });

  // 4. Diplôme et expérience (15 points)
  let diplome = 15;
  let conseilDiplome = "Aucun diplôme n'est exigé pour ce projet.";
  if (reponses.projet === "ETUDES") {
    const ok = reponses.diplome !== null && !["AUCUN", "BEPC"].includes(reponses.diplome);
    diplome = ok ? 15 : 0;
    conseilDiplome = ok ? "Votre diplôme permet de candidater dans le supérieur." : "Le baccalauréat (ou équivalent) est le minimum pour entrer à l'université.";
  } else if (reponses.projet === "TRAVAIL") {
    const qualifie = reponses.diplome !== null && ["CERTIFICAT_PRO", "BTS", "LICENCE", "MASTER", "DOCTORAT"].includes(reponses.diplome);
    const experience = (reponses.experienceAns ?? 0) >= 2;
    diplome = (qualifie ? 10 : reponses.diplome === "BAC" ? 5 : 0) + (experience ? 5 : 0);
    conseilDiplome = qualifie
      ? experience
        ? "Diplôme et expérience : un profil que les employeurs peuvent parrainer."
        : "Diplôme reconnu. Deux ans d'expérience prouvée renforcent beaucoup le dossier."
      : "Les visas de travail qualifié demandent un diplôme ou un certificat reconnu. La formation en alternance peut être une autre porte.";
  }
  points.push({ cle: "diplome", libelle: "Diplôme et expérience", obtenu: diplome, sur: 15, conseil: conseilDiplome });

  // 5. Avancement des étapes (10 points)
  const fait = Math.max(0, Math.min(1, avancement));
  points.push({ cle: "etapes", libelle: "Étapes validées", obtenu: Math.round(fait * 10), sur: 10, conseil: fait >= 1 ? "Toutes les étapes sont validées." : "Chaque étape validée fait monter le score." });

  return { score: points.reduce((s, p) => s + p.obtenu, 0), points };
}

/** Vrai quand les 4 premières étapes du questionnaire sont remplies. */
export function reponsesCompletes(r: Reponses): boolean {
  return Boolean(r.projet && r.paysDepart && r.villeDepart && r.destination && r.diplome && r.passeport !== null && r.situation && r.capital !== null && r.devise);
}
