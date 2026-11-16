// Calcul du score et des correspondances (CECRL, NCLC).
//
// Règle d'honnêteté : un résultat est TOUJOURS une estimation, donnée en fourchette.
//   * TCF : l'organisme ne publie ni son calcul ni le nombre de bonnes réponses. Notre méthode, écrite ici en clair :
//     chaque niveau (A1 à C2) vaut les points de sa tranche officielle (100 points) ; on retire la part du hasard
//     (une chance sur quatre de tomber juste) ; puis on donne une fourchette de plus ou moins « marge » points.
//   * Goethe : le calcul est public (1 point par bonne réponse, multiplié par un coefficient). La fourchette
//     vaut une question de plus ou de moins, parce que nos sujets ne sont pas ceux de l'examen.
// Les correspondances NCLC viennent de la table officielle (IRCC), jamais d'un calcul maison.

import { NIVEAUX, type Bande, type Bilan, type Compte, type EstimationEchelle, type EstimationPoints, type EstimationScore, type FicheEpreuve, type FicheExamen, type LigneNclc, type Niveau } from "./types";

const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Le niveau CECRL d'un score, d'après les tranches officielles de l'examen. */
export function niveauPour(bandes: Bande[], score: number): Niveau | null {
  if (!bandes.length) return null;
  const tri = [...bandes].sort((a, b) => a.min - b.min);
  if (score < tri[0].min) return null;
  for (const b of tri) if (score <= b.max) return b.niveau;
  return tri[tri.length - 1].niveau;
}

/** Le niveau NCLC d'un score, d'après la table officielle. 0 = en dessous du plus petit niveau de la table. */
export function nclcPour(table: LigneNclc[], score: number): number {
  if (!table.length) return 0;
  const tri = [...table].sort((a, b) => a.min - b.min);
  if (score < tri[0].min) return 0;
  for (const l of tri) if (score <= l.max) return l.nclc;
  return tri[tri.length - 1].nclc;
}

/** Part d'un niveau réellement acquise, une fois retirée la part du hasard. Entre 0 et 1. */
export function creditNiveau(compte: Compte | undefined, hasard: number): number {
  if (!compte || compte.total <= 0) return 0;
  const taux = compte.justes / compte.total;
  return borner((taux - hasard) / (1 - hasard), 0, 1);
}

/** Estimation centrale sur l'échelle de l'examen, avant la fourchette. */
export function centreEchelle(regle: EstimationEchelle, bandes: Bande[], parNiveau: Partial<Record<Niveau, Compte>>): number {
  let score = regle.min;
  for (const n of NIVEAUX) {
    const bande = bandes.find((b) => b.niveau === n);
    if (!bande) continue;
    score += (bande.max - bande.min + 1) * creditNiveau(parNiveau[n], regle.hasard);
  }
  return borner(Math.round(score), regle.min, regle.max);
}

export function estimerEchelle(regle: EstimationEchelle, bandes: Bande[], parNiveau: Partial<Record<Niveau, Compte>>, tableNclc: LigneNclc[] | null): EstimationScore {
  const centre = centreEchelle(regle, bandes, parNiveau);
  const arrondir = (v: number) => borner(Math.round(v / 5) * 5, regle.min, regle.max);
  const scoreMin = arrondir(centre - regle.marge);
  const scoreMax = arrondir(centre + regle.marge);
  const tri = tableNclc?.length ? [...tableNclc].sort((a, b) => a.min - b.min) : null;
  return {
    type: "echelle",
    scoreMin,
    scoreMax,
    echelleMin: regle.min,
    echelleMax: regle.max,
    cecrlMin: niveauPour(bandes, scoreMin),
    cecrlMax: niveauPour(bandes, scoreMax),
    nclc: tri ? { min: nclcPour(tri, scoreMin), max: nclcPour(tri, scoreMax), plancher: tri[0].nclc, plafond: tri[tri.length - 1].nclc } : null,
  };
}

const unDixieme = (v: number) => Math.round(v * 10) / 10;

export function estimerPoints(regle: EstimationPoints, justes: number, total: number): EstimationScore {
  const bonnesPourSeuil = Math.ceil(regle.seuil * total - 1e-9);
  const bas = Math.max(0, justes - 1);
  const haut = Math.min(total, justes + 1);
  // Coefficient officiel (A1 : 1,66 par bonne réponse) ou épreuve ramenée sur un total (B1, B2 : 30 questions = 100 points).
  const parBonne = regle.sur ? regle.sur / Math.max(1, total) : (regle.coefficient ?? 1);
  const points = (n: number) => (regle.sur ? Math.round(n * parBonne) : unDixieme(n * parBonne));
  return {
    type: "points",
    pointsMin: points(bas),
    pointsMax: points(haut),
    pointsSur: regle.sur ?? unDixieme(total * parBonne),
    bonnesPourSeuil,
    seuil: regle.seuil,
    niveau: regle.niveau,
    verdict: bas >= bonnesPourSeuil ? "au-dessus" : haut < bonnesPourSeuil ? "en-dessous" : "autour",
  };
}

/**
 * L'estimation d'un examen blanc. Rend null quand il n'y a rien d'honnête à dire :
 * épreuve sans règle, ou passage partiel (un entraînement sur une partie ne donne pas un score d'examen).
 */
export function estimer(examen: FicheExamen, epreuve: FicheEpreuve, bilan: Bilan): EstimationScore | null {
  const regle = epreuve.estimation;
  if (!regle || bilan.total !== epreuve.questions) return null;
  if (regle.type === "points") return estimerPoints(regle, bilan.justes, bilan.total);
  if (!examen.bandes.length) return null;
  return estimerEchelle(regle, examen.bandes, bilan.parNiveau, examen.nclc?.tables[epreuve.code] ?? null);
}

// ---------------------------------------------------------------- Écriture

const nombre = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** « entre 440 et 500 sur 699 », « entre 16,6 et 19,9 points sur 24,9 ». */
export function ecrireFourchette(e: EstimationScore): string {
  if (e.type === "echelle") return e.scoreMin === e.scoreMax ? `environ ${e.scoreMin} sur ${e.echelleMax}` : `entre ${e.scoreMin} et ${e.scoreMax} sur ${e.echelleMax}`;
  return `entre ${nombre(e.pointsMin)} et ${nombre(e.pointsMax)} points sur ${nombre(e.pointsSur)}`;
}

/** « B2 », « B2 à C1 ». */
export function ecrireCecrl(e: EstimationScore): string {
  if (e.type === "points") return e.niveau;
  if (!e.cecrlMin || !e.cecrlMax) return "";
  return e.cecrlMin === e.cecrlMax ? e.cecrlMin : `${e.cecrlMin} à ${e.cecrlMax}`;
}

/** « NCLC 6 à 8 », « moins de NCLC 4 », « NCLC 10 et plus ». Vide si l'examen n'a pas de table NCLC. */
export function ecrireNclc(e: EstimationScore): string {
  if (e.type !== "echelle" || !e.nclc) return "";
  const { min, max, plancher, plafond } = e.nclc;
  const un = (n: number) => (n >= plafond ? `NCLC ${plafond} et plus` : `NCLC ${n}`);
  if (max === 0) return `moins de NCLC ${plancher}`;
  if (min === 0) return `de moins de NCLC ${plancher} à ${un(max)}`;
  if (min === max) return un(min);
  return max >= plafond ? `NCLC ${min} à ${plafond} et plus` : `NCLC ${min} à ${max}`;
}

/** L'objectif (par exemple NCLC 7) est-il dans la fourchette ? */
export function situerObjectif(e: EstimationScore, objectif: number): "atteint" | "a-portee" | "pas-encore" | null {
  if (e.type !== "echelle" || !e.nclc) return null;
  if (e.nclc.min >= objectif) return "atteint";
  if (e.nclc.max >= objectif) return "a-portee";
  return "pas-encore";
}

/** Bonnes réponses par niveau, dans l'ordre, pour le tableau du bilan. */
export function lignesParNiveau(bilan: Bilan): { niveau: Niveau; total: number; justes: number }[] {
  return NIVEAUX.filter((n) => (bilan.parNiveau[n]?.total ?? 0) > 0).map((n) => ({ niveau: n, total: bilan.parNiveau[n]!.total, justes: bilan.parNiveau[n]!.justes }));
}
