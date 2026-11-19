// Note du CV pour une offre : « votre CV correspond à 62 % ; ajoutez ces 3 mots » (Frank, 19/11/2026).
// Calcul fait dans le téléphone, sans IA ni réseau : on compare les mots de l'annonce au texte du CV.
import { avancementCv, type Cv } from "./cv";

export type NoteCv = {
  /** De 0 à 100. */
  pourcent: number;
  /** Mots de l'annonce déjà présents dans le CV. */
  presents: string[];
  /** Mots de l'annonce absents du CV (les 3 premiers sont proposés). */
  manquants: string[];
  /** Vrai quand le titre du CV reprend déjà le poste de l'offre. */
  titreRepris: boolean;
};

/** Minuscules, sans accents ni ponctuation : « Comptabilité » et « comptabilite » se retrouvent. */
export function simplifier(t: string): string {
  return ` ${t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()} `;
}

const MOTS_VIDES = new Set(["de", "des", "du", "la", "le", "les", "et", "en", "un", "une", "pour", "a", "au", "aux", "h", "f", "hf", "m"]);

/** Tout le texte du CV, simplifié, en une seule chaîne. */
export function texteDuCv(cv: Cv): string {
  return simplifier(
    [
      cv.identite.titre,
      cv.resume,
      ...cv.experiences.flatMap((e) => [e.poste, e.employeur, ...e.taches]),
      ...cv.formations.flatMap((f) => [f.diplome, f.etablissement, f.detail]),
      ...cv.competences,
      ...cv.certifications,
      ...cv.langues.map((l) => l.langue),
    ].join(" "),
  );
}

/** Un mot (ou une expression) de l'annonce est présent si tous ses mots utiles sont dans le CV. */
function present(texte: string, mot: string): boolean {
  const morceaux = simplifier(mot)
    .trim()
    .split(" ")
    .filter((m) => m.length > 1 && !MOTS_VIDES.has(m));
  if (!morceaux.length) return true;
  return morceaux.every((m) => texte.includes(` ${m} `) || (m.length >= 6 && texte.includes(` ${m.slice(0, -1)}`)));
}

export function noterCv(cv: Cv, motsCles: string[], titreOffre: string): NoteCv {
  const texte = texteDuCv(cv);
  const mots = [...new Set(motsCles.map((m) => m.trim()).filter(Boolean))];
  const presents = mots.filter((m) => present(texte, m));
  const manquants = mots.filter((m) => !present(texte, m));
  const titreRepris = Boolean(titreOffre.trim()) && present(simplifier(cv.identite.titre), titreOffre);
  // 65 % les mots de l'annonce, 20 % le titre du poste en haut du CV, 15 % un CV complet.
  const partMots = mots.length ? presents.length / mots.length : 0.5;
  const pourcent = Math.round(65 * partMots + (titreRepris ? 20 : 0) + 15 * avancementCv(cv));
  return { pourcent: Math.max(0, Math.min(100, pourcent)), presents, manquants, titreRepris };
}

/** Ajoute des mots aux compétences du CV, sans doublon. */
export function ajouterCompetences(cv: Cv, mots: string[]): Cv {
  const deja = new Set(cv.competences.map((c) => simplifier(c)));
  const nouveaux = mots.map((m) => m.trim()).filter((m) => m && !deja.has(simplifier(m)));
  return { ...cv, competences: [...cv.competences, ...nouveaux] };
}

/** Met le poste de l'offre en titre du CV. */
export function reprendreTitre(cv: Cv, titreOffre: string): Cv {
  return { ...cv, identite: { ...cv.identite, titre: titreOffre.trim().slice(0, 120) } };
}
