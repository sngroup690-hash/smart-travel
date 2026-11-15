// Contrôle d'un sujet avant qu'il parte en base : format exact de l'épreuve, une seule bonne réponse,
// une explication pour chaque choix. Sert aux essais (npm test) : un sujet mal formé ne passe pas.

import { NIVEAUX, type FicheEpreuve, type Niveau } from "./types";

export type QuestionSujet = {
  ordre: number;
  partie?: number;
  niveau: string;
  competence?: string;
  /** Numéro (ordre) du texte à lire, s'il y en a un. */
  texte?: number | null;
  enonce: string;
  choix: { cle: string; texte: string }[];
  bonne: string;
  explication: string;
  explications: Record<string, string>;
};

export type Sujet = {
  examen: string;
  epreuve: string;
  numero: number;
  titre?: string;
  publie?: boolean;
  textes: { ordre: number; genre?: string; titre?: string; contenu: string }[];
  questions: QuestionSujet[];
};

/** Rend la liste des défauts d'un sujet. Liste vide = sujet bon pour la base. */
export function controlerSujet(sujet: Sujet, fiche: FicheEpreuve | null): string[] {
  const defauts: string[] = [];
  const ou = `${sujet.examen} ${sujet.epreuve} n° ${sujet.numero}`;
  if (!fiche) return [`${ou} : épreuve absente des fiches de format.`];
  const questions = [...sujet.questions].sort((a, b) => a.ordre - b.ordre);

  if (questions.length !== fiche.questions) defauts.push(`${ou} : ${questions.length} questions au lieu de ${fiche.questions}.`);
  questions.forEach((q, i) => {
    if (q.ordre !== i + 1) defauts.push(`${ou} : la question de rang ${i + 1} porte le numéro ${q.ordre}.`);
  });

  for (const partie of fiche.parties) {
    const n = questions.filter((q) => (q.partie ?? 1) === partie.numero).length;
    if (n !== partie.questions) defauts.push(`${ou} : la partie ${partie.numero} compte ${n} questions au lieu de ${partie.questions}.`);
  }
  if (fiche.parties.length) {
    const connues = new Set(fiche.parties.map((p) => p.numero));
    for (const q of questions) if (!connues.has(q.partie ?? 1)) defauts.push(`${ou}, question ${q.ordre} : partie ${q.partie} inconnue.`);
  }

  const ordresTextes = new Set(sujet.textes.map((t) => t.ordre));
  if (ordresTextes.size !== sujet.textes.length) defauts.push(`${ou} : deux textes portent le même numéro.`);
  for (const t of sujet.textes) {
    if (!t.contenu?.trim()) defauts.push(`${ou}, texte ${t.ordre} : vide.`);
    if (!questions.some((q) => q.texte === t.ordre)) defauts.push(`${ou}, texte ${t.ordre} : aucune question ne s'en sert.`);
  }

  for (const q of questions) {
    const ici = `${ou}, question ${q.ordre}`;
    if (!(NIVEAUX as readonly string[]).includes(q.niveau)) defauts.push(`${ici} : niveau « ${q.niveau} » inconnu.`);
    if (!q.enonce?.trim()) defauts.push(`${ici} : énoncé vide.`);
    if (q.texte != null && !ordresTextes.has(q.texte)) defauts.push(`${ici} : texte ${q.texte} introuvable.`);
    const cles = q.choix.map((c) => c.cle);
    if (cles.length < 2 || new Set(cles).size !== cles.length) defauts.push(`${ici} : choix manquants ou en double.`);
    if (q.choix.some((c) => !c.texte?.trim())) defauts.push(`${ici} : un choix est vide.`);
    if (new Set(q.choix.map((c) => c.texte.trim().toLowerCase())).size !== q.choix.length) defauts.push(`${ici} : deux choix ont le même texte.`);
    if (!cles.includes(q.bonne)) defauts.push(`${ici} : la bonne réponse « ${q.bonne} » n'est pas dans les choix.`);
    if ((q.explication ?? "").trim().length < 20) defauts.push(`${ici} : explication de la bonne réponse trop courte.`);
    for (const cle of cles) {
      if (cle === q.bonne) continue;
      if ((q.explications?.[cle] ?? "").trim().length < 15) defauts.push(`${ici} : il manque l'explication du choix ${cle}.`);
    }
    for (const cle of Object.keys(q.explications ?? {})) {
      if (!cles.includes(cle) || cle === q.bonne) defauts.push(`${ici} : explication en trop pour « ${cle} ».`);
    }
  }

  const regle = fiche.estimation;
  if (regle?.type === "echelle") {
    // Format TCF : 4 choix, difficulté progressive, tous les niveaux de A1 à C2.
    for (const q of questions) {
      if (q.choix.map((c) => c.cle).join("") !== "ABCD") defauts.push(`${ou}, question ${q.ordre} : il faut 4 choix A, B, C, D.`);
    }
    for (let i = 1; i < questions.length; i++) {
      if (NIVEAUX.indexOf(questions[i].niveau as Niveau) < NIVEAUX.indexOf(questions[i - 1].niveau as Niveau)) {
        defauts.push(`${ou}, question ${questions[i].ordre} : la difficulté doit être progressive (${questions[i - 1].niveau} puis ${questions[i].niveau}).`);
      }
    }
    for (const n of NIVEAUX) if (!questions.some((q) => q.niveau === n)) defauts.push(`${ou} : aucune question de niveau ${n}.`);
    // Les bonnes réponses ne doivent pas se deviner à la lettre.
    for (const cle of ["A", "B", "C", "D"]) {
      const part = questions.filter((q) => q.bonne === cle).length / Math.max(1, questions.length);
      if (part > 0.36 || part < 0.14) defauts.push(`${ou} : la lettre ${cle} est la bonne réponse ${Math.round(part * 100)} % du temps (attendu : autour de 25 %).`);
    }
    for (let i = 3; i < questions.length; i++) {
      if (questions[i].bonne === questions[i - 1].bonne && questions[i].bonne === questions[i - 2].bonne && questions[i].bonne === questions[i - 3].bonne) {
        defauts.push(`${ou}, questions ${questions[i - 3].ordre} à ${questions[i].ordre} : quatre fois de suite la même lettre.`);
      }
    }
  }
  if (regle?.type === "points") {
    for (const q of questions) if (q.niveau !== regle.niveau) defauts.push(`${ou}, question ${q.ordre} : niveau ${q.niveau} au lieu de ${regle.niveau}.`);
  }
  return defauts;
}

/** Nombre de mots d'un texte (un mot = une suite de signes entre deux espaces). */
export function compterMots(texte: string): number {
  return texte.trim().split(/\s+/).filter(Boolean).length;
}
