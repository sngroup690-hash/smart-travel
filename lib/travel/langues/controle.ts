// Contrôle d'un sujet avant qu'il parte en base : format exact de l'épreuve, une seule bonne réponse,
// une explication pour chaque choix, écoutes bien écrites, tâches d'expression complètes.
// Sert aux essais (npm test) : un sujet mal formé ne passe pas.

import { NIVEAUX, type FicheEpreuve, type FormeChoix, type Niveau } from "./types";

/** Les voix des écoutes : deux femmes et deux hommes par accent (voix neuronales du relais). */
export const VOIX = ["femme", "homme", "femme2", "homme2"] as const;
export type Voix = (typeof VOIX)[number];
export const ACCENTS = ["fr-FR", "fr-CA", "fr-BE", "fr-CH", "de-DE", "de-AT", "de-CH"] as const;
export type Accent = (typeof ACCENTS)[number];

export type Replique = { voix: Voix; texte: string; accent?: Accent };

export type TexteSujet = {
  ordre: number;
  genre?: string;
  titre?: string;
  /** Lecture : le document. Écoute : la transcription, fabriquée à partir des répliques (voir transcription()). */
  contenu?: string;
  /** Écoute : ce qui est dit, réplique par réplique. */
  audio?: { accent: Accent; repliques: Replique[] };
};

export type QuestionSujet = {
  ordre: number;
  partie?: number;
  niveau: string;
  competence?: string;
  /** Numéro (ordre) du texte à lire ou à écouter, s'il y en a un. */
  texte?: number | null;
  enonce: string;
  choix: { cle: string; texte: string }[];
  bonne: string;
  explication: string;
  explications: Record<string, string>;
};

export type TacheSujet = {
  ordre: number;
  partie?: number;
  titre?: string;
  /** La consigne, telle que la personne la lit (dans la langue de l'examen, comme le jour J). */
  consigne: string;
  /** Documents à lire avant d'écrire ou de parler (fait divers, deux opinions, annonce…). */
  documents?: { titre?: string; texte: string }[];
  /** Points imposés à traiter (Goethe : Leitpunkte, cartes, diapositives). */
  points?: string[];
  /** Goethe A1, Teil 1 : les cases du formulaire et les réponses acceptées. */
  formulaire?: { champ: string; attendu: string[] }[];
  /** Échange : le rôle de l'examinateur (ou du partenaire), ce qu'il sait, et sa première phrase. */
  examinateur?: { role: string; infos: string; ouverture: string };
};

export type Sujet = {
  examen: string;
  epreuve: string;
  numero: number;
  titre?: string;
  publie?: boolean;
  textes: TexteSujet[];
  questions: QuestionSujet[];
  taches?: TacheSujet[];
};

/** La transcription d'une écoute : une ligne par réplique (« — » quand la voix change). */
export function transcription(texte: TexteSujet): string {
  if (!texte.audio) return texte.contenu ?? "";
  const lignes = texte.audio.repliques.map((r) => r.texte.trim()).filter(Boolean);
  const plusieurs = new Set(texte.audio.repliques.map((r) => r.voix)).size > 1;
  return plusieurs ? lignes.map((l) => `— ${l}`).join("\n") : lignes.join("\n");
}

/** Nombre de mots d'un texte (un mot = une suite de signes entre deux espaces). */
export function compterMots(texte: string): number {
  return texte.trim().split(/\s+/).filter(Boolean).length;
}

const CLES: Partial<Record<FormeChoix, string[]>> = { ABCD: ["A", "B", "C", "D"], abc: ["a", "b", "c"], ab: ["a", "b"], RF: ["R", "F"], JN: ["J", "N"] };

function formeDe(fiche: FicheEpreuve, partie: number): FormeChoix | undefined {
  return fiche.parties.find((p) => p.numero === partie)?.choix ?? fiche.choix;
}

function controlerTaches(sujet: Sujet, fiche: FicheEpreuve, ou: string): string[] {
  const defauts: string[] = [];
  const taches = [...(sujet.taches ?? [])].sort((a, b) => a.ordre - b.ordre);
  if (sujet.questions.length) defauts.push(`${ou} : une épreuve d'expression n'a pas de questions à choix.`);
  if (taches.length !== fiche.questions) defauts.push(`${ou} : ${taches.length} tâches au lieu de ${fiche.questions}.`);
  taches.forEach((t, i) => {
    const ici = `${ou}, tâche ${t.ordre}`;
    if (t.ordre !== i + 1) defauts.push(`${ou} : la tâche de rang ${i + 1} porte le numéro ${t.ordre}.`);
    const partie = fiche.parties.find((p) => p.numero === (t.partie ?? t.ordre));
    if (!partie) {
      defauts.push(`${ici} : partie ${t.partie ?? t.ordre} inconnue.`);
      return;
    }
    if ((t.consigne ?? "").trim().length < 40) defauts.push(`${ici} : consigne trop courte.`);
    for (const d of t.documents ?? []) if (!d.texte?.trim()) defauts.push(`${ici} : un document est vide.`);
    if (partie.formulaire) {
      if ((t.formulaire ?? []).length !== 5) defauts.push(`${ici} : le formulaire doit avoir 5 cases à remplir.`);
      for (const c of t.formulaire ?? []) if (!c.champ?.trim() || !c.attendu?.length || c.attendu.some((a) => !a.trim())) defauts.push(`${ici} : case « ${c.champ} » sans réponse acceptée.`);
    }
    const mode = fiche.production === "ecrit" ? "ecrit" : partie.mode;
    if (mode === "dialogue") {
      const e = t.examinateur;
      if (!e || e.role.trim().length < 10 || e.infos.trim().length < 20 || e.ouverture.trim().length < 5) defauts.push(`${ici} : il faut le rôle de l'examinateur, ce qu'il sait et sa première phrase.`);
    }
    for (const p of t.points ?? []) if (!p.trim()) defauts.push(`${ici} : un point imposé est vide.`);
  });
  return defauts;
}

/** Rend la liste des défauts d'un sujet. Liste vide = sujet bon pour la base. */
export function controlerSujet(sujet: Sujet, fiche: FicheEpreuve | null): string[] {
  const defauts: string[] = [];
  const ou = `${sujet.examen} ${sujet.epreuve} n° ${sujet.numero}`;
  if (!fiche) return [`${ou} : épreuve absente des fiches de format.`];
  if (fiche.production) return controlerTaches(sujet, fiche, ou);
  if ((sujet.taches ?? []).length) defauts.push(`${ou} : une épreuve à choix n'a pas de tâches d'expression.`);
  const questions = [...sujet.questions].sort((a, b) => a.ordre - b.ordre);
  const ecoute = fiche.competence === "CO";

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
    // Les parties se suivent dans l'ordre des questions.
    for (let i = 1; i < questions.length; i++) if ((questions[i].partie ?? 1) < (questions[i - 1].partie ?? 1)) defauts.push(`${ou}, question ${questions[i].ordre} : les parties doivent se suivre dans l'ordre.`);
  }

  const ordresTextes = new Set(sujet.textes.map((t) => t.ordre));
  if (ordresTextes.size !== sujet.textes.length) defauts.push(`${ou} : deux textes portent le même numéro.`);
  const langue = sujet.examen.startsWith("GOETHE") ? "de" : "fr";
  for (const t of sujet.textes) {
    const ici = `${ou}, texte ${t.ordre}`;
    if (ecoute) {
      if (!t.audio) defauts.push(`${ici} : une écoute doit avoir ses répliques (audio).`);
      else {
        if (!(ACCENTS as readonly string[]).includes(t.audio.accent) || !t.audio.accent.startsWith(langue)) defauts.push(`${ici} : accent « ${t.audio.accent} » inconnu ou dans la mauvaise langue.`);
        if (!t.audio.repliques.length) defauts.push(`${ici} : aucune réplique.`);
        for (const r of t.audio.repliques) {
          if (!(VOIX as readonly string[]).includes(r.voix)) defauts.push(`${ici} : voix « ${r.voix} » inconnue (femme, homme, femme2, homme2).`);
          if (!r.texte?.trim()) defauts.push(`${ici} : une réplique est vide.`);
          if (r.accent && (!(ACCENTS as readonly string[]).includes(r.accent) || !r.accent.startsWith(langue))) defauts.push(`${ici} : accent « ${r.accent} » inconnu.`);
          if (/[<>{}[\]]/.test(r.texte ?? "")) defauts.push(`${ici} : une réplique contient des signes qui ne se disent pas (< > { } [ ]).`);
        }
        if (compterMots(transcription(t)) > 900) defauts.push(`${ici} : écoute trop longue (plus de 900 mots).`);
      }
    } else if (!t.contenu?.trim()) defauts.push(`${ici} : vide.`);
    if (!questions.some((q) => q.texte === t.ordre)) defauts.push(`${ici} : aucune question ne s'en sert.`);
  }
  if (ecoute) for (const q of questions) if (q.texte == null) defauts.push(`${ou}, question ${q.ordre} : une question d'écoute doit renvoyer à son enregistrement.`);

  for (const q of questions) {
    const ici = `${ou}, question ${q.ordre}`;
    if (!(NIVEAUX as readonly string[]).includes(q.niveau)) defauts.push(`${ici} : niveau « ${q.niveau} » inconnu.`);
    if (!q.enonce?.trim()) defauts.push(`${ici} : énoncé vide.`);
    if (q.texte != null && !ordresTextes.has(q.texte)) defauts.push(`${ici} : texte ${q.texte} introuvable.`);
    const cles = q.choix.map((c) => c.cle);
    if (cles.length < 2 || cles.length > 12 || new Set(cles).size !== cles.length) defauts.push(`${ici} : choix manquants, trop nombreux ou en double.`);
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
    const forme = formeDe(fiche, q.partie ?? 1);
    const attendues = forme ? CLES[forme] : undefined;
    if (attendues && cles.join("|") !== attendues.join("|")) defauts.push(`${ici} : les choix doivent être ${attendues.join(", ")}.`);
    if (forme === "melange" && cles.join("|") !== "R|F" && cles.join("|") !== "a|b|c") defauts.push(`${ici} : choix R, F ou a, b, c.`);
  }

  // Bonnes réponses qui ne se devinent pas à la lettre : réparties à peu près également, jamais 4 fois de suite.
  const formeEpreuve = fiche.choix;
  if (formeEpreuve === "ABCD") {
    for (const cle of ["A", "B", "C", "D"]) {
      const part = questions.filter((q) => q.bonne === cle).length / Math.max(1, questions.length);
      if (part > 0.36 || part < 0.14) defauts.push(`${ou} : la lettre ${cle} est la bonne réponse ${Math.round(part * 100)} % du temps (attendu : autour de 25 %).`);
    }
  }
  for (let i = 3; i < questions.length; i++) {
    const quatre = questions.slice(i - 3, i + 1);
    const memeForme = quatre.every((q) => q.choix.length === quatre[0].choix.length);
    if (memeForme && quatre[0].choix.length > 2 && quatre.every((q) => q.bonne === quatre[0].bonne)) defauts.push(`${ou}, questions ${quatre[0].ordre} à ${quatre[3].ordre} : quatre fois de suite la même lettre.`);
  }

  if (fiche.progressif) {
    for (let i = 1; i < questions.length; i++) {
      if (NIVEAUX.indexOf(questions[i].niveau as Niveau) < NIVEAUX.indexOf(questions[i - 1].niveau as Niveau)) {
        defauts.push(`${ou}, question ${questions[i].ordre} : la difficulté doit être progressive (${questions[i - 1].niveau} puis ${questions[i].niveau}).`);
      }
    }
  }
  if (fiche.niveaux) {
    for (const n of NIVEAUX) {
      const attendu = fiche.niveaux[n] ?? 0;
      const vu = questions.filter((q) => q.niveau === n).length;
      if (vu !== attendu) defauts.push(`${ou} : ${vu} questions de niveau ${n} au lieu de ${attendu}.`);
    }
  }
  const regle = fiche.estimation;
  if (regle?.type === "echelle") for (const n of NIVEAUX) if (!questions.some((q) => q.niveau === n)) defauts.push(`${ou} : aucune question de niveau ${n}.`);
  if (regle?.type === "points") {
    for (const q of questions) if (q.niveau !== regle.niveau) defauts.push(`${ou}, question ${q.ordre} : niveau ${q.niveau} au lieu de ${regle.niveau}.`);
  }
  return defauts;
}
