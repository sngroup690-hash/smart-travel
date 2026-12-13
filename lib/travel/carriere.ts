// Profil candidat de Smart TRAVEL (Frank, 13/12/2026 : « créer un profil comme dans Smart Job et Smart Foods »).
// Ce que le questionnaire sait déjà (diplôme, années d'expérience, langues, destination) n'est jamais redemandé :
// le profil le reprend et ajoute la photo, le métier, les compétences, les pays visés et la disponibilité.
// Ce fichier ne contient que des calculs (testés dans carriere.test.ts) ; l'enregistrement est dans carriere-base.ts.

import type { Reponses } from "./types";

export type Disponibilite = "" | "TOUT_DE_SUITE" | "UN_MOIS" | "TROIS_MOIS" | "SIX_MOIS" | "PLUS_TARD";

export const DISPONIBILITES: { code: Exclude<Disponibilite, "">; nom: string }[] = [
  { code: "TOUT_DE_SUITE", nom: "Tout de suite" },
  { code: "UN_MOIS", nom: "Dans 1 mois" },
  { code: "TROIS_MOIS", nom: "Dans 3 mois" },
  { code: "SIX_MOIS", nom: "Dans 6 mois" },
  { code: "PLUS_TARD", nom: "Plus tard" },
];

export type Carriere = {
  /** Le métier cherché, en mots simples : « électricien », « aide-soignante ». */
  metier: string;
  competences: string[];
  /** Codes des pays visés (CA, DE…). Vide = la destination du questionnaire. */
  paysVises: string[];
  disponibilite: Disponibilite;
};

export const CARRIERE_VIDE: Carriere = { metier: "", competences: [], paysVises: [], disponibilite: "" };

const MAX_COMPETENCES = 12;
const MAX_PAYS = 5;

const texteCourt = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Relit un profil venu de la base, du compte ou du téléphone : tout ce qui est illisible est écarté. */
export function nettoyerCarriere(brut: unknown): Carriere {
  const d = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const competences = Array.isArray(d.competences) ? d.competences.map((c) => texteCourt(c, 40)).filter((c) => c.length >= 2) : [];
  const vus = new Set<string>();
  const uniques = competences.filter((c) => {
    const k = c.toLowerCase();
    if (vus.has(k)) return false;
    vus.add(k);
    return true;
  });
  const pays = Array.isArray(d.paysVises) ? d.paysVises.filter((p): p is string => typeof p === "string" && /^[A-Z]{2}$/.test(p)) : [];
  const dispo = DISPONIBILITES.some((x) => x.code === d.disponibilite) ? (d.disponibilite as Disponibilite) : "";
  return {
    metier: texteCourt(d.metier, 60),
    competences: uniques.slice(0, MAX_COMPETENCES),
    paysVises: [...new Set(pays)].slice(0, MAX_PAYS),
    disponibilite: dispo,
  };
}

/** Une photo de profil acceptable : petite image JPEG ou WebP déjà réduite dans le téléphone. */
export function photoValide(photo: unknown): photo is string {
  return typeof photo === "string" && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(photo) && photo.length < 60_000;
}

/** Les pays visés pour de vrai : ceux choisis, sinon la destination du questionnaire. */
export function paysEffectifs(c: Carriere, destination: string | null): string[] {
  if (c.paysVises.length) return c.paysVises;
  return destination ? [destination] : [];
}

/** Ce que le profil sait (ou peut déduire du CV) pour classer les offres. */
export type Contexte = {
  metier: string;
  competences: string[];
  /** Langues parlées, en toutes lettres (« Français », « Anglais »). */
  langues: string[];
};

export type Completion = { pourcent: number; manque: string[]; parties: { cle: string; nom: string; faite: boolean }[] };

/**
 * « Profil complété à 70 % » (comme Smart Job). Neuf parties de même poids. `cvAvance` : avancement du CV entre 0 et 1
 * (null quand on ne le connaît pas encore : la partie compte alors comme à faire).
 */
export function completion(c: Carriere, photo: string, r: Pick<Reponses, "diplome" | "experienceAns" | "langues" | "destination">, cvAvance: number | null): Completion {
  const parties = [
    { cle: "photo", nom: "votre photo", faite: Boolean(photo) },
    { cle: "metier", nom: "le métier cherché", faite: c.metier.trim().length >= 2 },
    { cle: "experience", nom: "vos années d'expérience", faite: r.experienceAns !== null },
    { cle: "diplome", nom: "votre diplôme", faite: r.diplome !== null },
    { cle: "langues", nom: "vos langues", faite: r.langues.length > 0 },
    { cle: "competences", nom: "3 compétences", faite: c.competences.length >= 3 },
    { cle: "pays", nom: "les pays visés", faite: paysEffectifs(c, r.destination).length > 0 },
    { cle: "disponibilite", nom: "votre disponibilité", faite: c.disponibilite !== "" },
    { cle: "cv", nom: "votre CV", faite: (cvAvance ?? 0) >= 0.5 },
  ];
  const faites = parties.filter((p) => p.faite).length;
  return { pourcent: Math.round((faites / parties.length) * 100), manque: parties.filter((p) => !p.faite).map((p) => p.nom), parties };
}

// ---------------------------------------------------------------- Offres « pour vous »

const VIDES = new Set(
  "les des une pour avec dans sur par aux du de la le et en au ou un est son ses vos nos plus tout tous toute toutes sans the and for with from your our job jobs work der die das und mit fur bei von zur zum ein eine sie wir".split(" "),
);

/** Minuscules, sans accents, mots d'au moins 3 lettres (les petits mots sont ignorés). */
export function mots(t: string): string[] {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((m) => m.length >= 3 && !VIDES.has(m));
}

/** Deux mots se valent s'ils sont égaux, ou s'ils partagent leurs 5 premières lettres (pluriels, féminins : « infirmier » / « infirmière »). */
function proches(a: string, b: string): boolean {
  if (a === b) return true;
  return a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5);
}

const contient = (texte: string[], mot: string) => texte.some((t) => proches(t, mot));

/** Langue de l'annonce (code) → langue parlée (nom du questionnaire). */
const LANGUE_DE: Record<string, string> = { fr: "Français", en: "Anglais", de: "Allemand", it: "Italien", es: "Espagnol", pt: "Portugais", nl: "Néerlandais", pl: "Polonais", ru: "Russe", tr: "Turc", ja: "Japonais", zh: "Mandarin", ar: "Arabe" };

export type OffreAClasser = { titre: string; resume: string; langue?: string; visa?: boolean };
export type Classement = { score: number; raisons: string[] };

/**
 * À quel point une offre ressemble au profil (0 à 100), et pourquoi, en mots simples.
 * Métier dans le titre : 45 ; dans le texte : 20 ; chaque compétence retrouvée : 10 (30 au plus) ;
 * annonce dans une langue parlée : 15 ; employeur qui recrute à l'étranger : 10.
 */
export function classerOffre(o: OffreAClasser, ctx: Contexte): Classement {
  const titre = mots(o.titre);
  const texte = mots(`${o.titre} ${o.resume}`);
  const raisons: string[] = [];
  let score = 0;

  const motsMetier = mots(ctx.metier);
  if (motsMetier.length) {
    const dansTitre = motsMetier.filter((m) => contient(titre, m)).length;
    const dansTexte = motsMetier.filter((m) => contient(texte, m)).length;
    if (dansTitre) {
      score += Math.round(45 * Math.min(1, dansTitre / Math.min(2, motsMetier.length)));
      raisons.push("votre métier");
    } else if (dansTexte) {
      score += 20;
      raisons.push("votre métier");
    }
  }

  const retrouvees = ctx.competences.filter((c) => {
    const m = mots(c);
    return m.length > 0 && m.every((x) => contient(texte, x));
  });
  if (retrouvees.length) {
    score += Math.min(30, retrouvees.length * 10);
    raisons.push(retrouvees.length === 1 ? `votre compétence « ${retrouvees[0]} »` : `${retrouvees.length} de vos compétences`);
  }

  const langue = o.langue ? LANGUE_DE[o.langue] : undefined;
  if (langue && ctx.langues.includes(langue)) {
    score += 15;
    raisons.push(`annonce en ${langue.toLowerCase()}`);
  }
  if (o.visa) {
    score += 10;
    raisons.push("recrute aussi à l'étranger");
  }
  return { score: Math.min(100, score), raisons };
}

/** Seuil à partir duquel une offre porte l'étiquette « Pour vous ». */
export const SEUIL_POUR_VOUS = 45;

/** Range les offres : les plus proches du profil d'abord, l'ordre d'origine (les plus récentes) en cas d'égalité. */
export function rangerPourMoi<T extends OffreAClasser>(offres: T[], ctx: Contexte): { offre: T; classement: Classement }[] {
  return offres
    .map((offre, i) => ({ offre, classement: classerOffre(offre, ctx), i }))
    .sort((a, b) => b.classement.score - a.classement.score || a.i - b.i)
    .map(({ offre, classement }) => ({ offre, classement }));
}

/** Vrai quand le profil en sait assez pour classer les offres. */
export const contexteUtile = (ctx: Contexte): boolean => mots(ctx.metier).length > 0 || ctx.competences.length > 0;
