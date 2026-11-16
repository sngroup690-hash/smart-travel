// Expression écrite et orale : de la correction de l'IA (une par tâche) à la note de l'épreuve.
// L'IA donne, tâche par tâche, un niveau ou une lettre par critère de la grille officielle ; le calcul, lui, est fait ici,
// toujours de la même façon, et le résultat reste une ESTIMATION :
//   * TCF (sur 20) : moyenne des notes des tâches, puis le niveau de la grille du TCF et le NCLC de la table d'IRCC ;
//   * TEF : niveau moyen des tâches, puis la tranche de score de ce niveau et les NCLC de la table de la CCI ;
//   * Goethe : points de chaque critère d'après la lettre (A à E), une tâche dont « Erfüllung » vaut E vaut 0,
//     total multiplié par le coefficient officiel (ou déjà sur 100), réussite à 60 %.

import { nclcPour } from "./score";
import { NIVEAUX, type CritereGrille, type FicheEpreuve, type FicheExamen, type Niveau } from "./types";

export type CorrectionTache = {
  note?: number;
  niveau?: string | null;
  criteres: { nom: string; niveau?: string; note?: string; commentaire?: string }[];
  consigne?: { respectee: boolean; commentaire?: string };
  erreurs?: { extrait: string; correction: string; explication?: string }[];
  pointsForts?: string[];
  aAmeliorer?: string[];
  versionAmelioree?: string;
  formulaire?: { champ: string; reponse: string; attendu: string; juste: boolean }[];
  mots?: number;
  par?: string;
};

/** Échelle des notes sur 20 du TCF (expression) : A1 = 1, A2 = 2 à 5, B1 = 6 à 9, B2 = 10 à 13, C1 = 14 à 17, C2 = 18 à 20. */
export function niveauSur20(note: number): Niveau | null {
  if (note < 1) return null;
  if (note < 2) return "A1";
  if (note < 6) return "A2";
  if (note < 10) return "B1";
  if (note < 14) return "B2";
  if (note < 18) return "C1";
  return "C2";
}

/** Points d'une tâche Goethe d'après les lettres. Si « Erfüllung » vaut la dernière lettre (E), la tâche vaut 0. */
export function pointsTacheGoethe(criteres: CritereGrille[], correction: CorrectionTache | null): { points: number; sur: number } {
  const sur = criteres.reduce((s, c) => s + Math.max(...c.points), 0);
  if (!correction) return { points: 0, sur };
  let points = 0;
  let annule = false;
  criteres.forEach((c, i) => {
    const recu = correction.criteres.find((x) => x.nom === c.nom) ?? correction.criteres[i];
    const rang = Math.max(0, "ABCDEF".indexOf(String(recu?.note ?? "").toUpperCase()));
    const valeur = recu?.note ? c.points[Math.min(rang, c.points.length - 1)] : 0;
    if (/^erfüllung/i.test(c.nom) && c.points.length === 5 && rang === 4) annule = true;
    points += valeur;
  });
  return { points: annule ? 0 : points, sur };
}

export type EstimationProduction =
  | { type: "sur20"; note: number; niveau: Niveau | null; nclc: { min: number; plancher: number; plafond: number } | null; taches: number }
  | { type: "tef"; niveau: Niveau | null; scoreMin: number; scoreMax: number; nclcMin: number; nclcMax: number; plancher: number; plafond: number; taches: number }
  | { type: "goethe"; points: number; sur: number; seuil: number; niveau: Niveau; reussi: boolean; taches: number };

const indexNiveau = (v: string | null | undefined): number => NIVEAUX.indexOf(String(v ?? "").toUpperCase().slice(0, 2) as Niveau);

/**
 * L'estimation de l'épreuve. Rend null tant que toutes les tâches ne sont pas corrigées :
 * un entraînement sur une seule tâche ne donne pas la note de l'épreuve.
 */
export function estimerProduction(
  examen: FicheExamen,
  epreuve: FicheEpreuve,
  corrections: { partie: number; correction: CorrectionTache | null }[],
): EstimationProduction | null {
  const notation = epreuve.notation;
  if (!notation || corrections.length !== epreuve.questions || corrections.some((c) => !c.correction)) return null;
  if (notation.type === "sur20") {
    const notes = corrections.map((c) => Math.max(0, Math.min(20, Number(c.correction!.note) || 0)));
    const note = Math.round(notes.reduce((s, n) => s + n, 0) / notes.length);
    const table = examen.nclc?.tables[epreuve.code] ?? null;
    const tri = table?.length ? [...table].sort((a, b) => a.min - b.min) : null;
    return {
      type: "sur20",
      note,
      niveau: niveauSur20(note),
      nclc: tri ? { min: nclcPour(tri, note), plancher: tri[0].nclc, plafond: tri[tri.length - 1].nclc } : null,
      taches: corrections.length,
    };
  }
  if (notation.type === "tef") {
    const rangs = corrections.map((c) => indexNiveau(c.correction!.niveau));
    const moyenne = rangs.reduce((s, r) => s + Math.max(-1, r), 0) / rangs.length;
    const rang = Math.round(moyenne);
    const niveau = rang >= 0 ? NIVEAUX[rang] : null;
    const bande = niveau ? examen.bandes.find((b) => b.niveau === niveau) : null;
    const scoreMin = bande?.min ?? 0;
    const scoreMax = bande?.max ?? 99;
    const table = examen.nclc?.tables[epreuve.code] ?? [];
    const tri = [...table].sort((a, b) => a.min - b.min);
    return {
      type: "tef",
      niveau,
      scoreMin,
      scoreMax,
      nclcMin: tri.length ? nclcPour(tri, scoreMin) : 0,
      nclcMax: tri.length ? nclcPour(tri, scoreMax) : 0,
      plancher: tri[0]?.nclc ?? 0,
      plafond: tri[tri.length - 1]?.nclc ?? 0,
      taches: corrections.length,
    };
  }
  let brut = 0;
  let surBrut = 0;
  for (const c of corrections) {
    const criteres = notation.taches.find((t) => t.numero === c.partie)?.criteres ?? [];
    const { points, sur } = pointsTacheGoethe(criteres, c.correction);
    brut += points;
    surBrut += sur;
  }
  const facteur = notation.sur ? notation.sur / Math.max(1, surBrut) : (notation.coefficient ?? 1);
  const points = Math.round(brut * facteur * 10) / 10;
  const sur = notation.sur ?? Math.round(surBrut * facteur * 10) / 10;
  return { type: "goethe", points, sur, seuil: notation.seuil, niveau: notation.niveau, reussi: points >= notation.seuil * sur - 1e-9, taches: corrections.length };
}

/** Le NCLC écrit simplement (« NCLC 7 », « moins de NCLC 4 », « NCLC 10 et plus »). */
export function ecrireNclcSimple(n: number, plancher: number, plafond: number): string {
  if (n === 0) return `moins de NCLC ${plancher}`;
  return n >= plafond ? `NCLC ${plafond} et plus` : `NCLC ${n}`;
}

/** Nombre de mots comme à l'examen : un mot = tout ensemble de signes entre deux espaces. */
export function motsCopie(texte: string): number {
  return texte.trim().split(/\s+/).filter(Boolean).length;
}

/** Où en est la copie par rapport au nombre de mots demandé (max 0 = pas de maximum). */
export function etatMots(mots: number, limites: { min: number; max: number } | undefined): "court" | "bon" | "long" | null {
  if (!limites) return null;
  if (mots < limites.min) return "court";
  if (limites.max > 0 && mots > limites.max) return "long";
  return "bon";
}
