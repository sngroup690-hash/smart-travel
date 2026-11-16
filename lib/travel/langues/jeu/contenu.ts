// Apprendre en jouant : lecture du contenu écrit à la main (data/langues/jeu).
// Thèmes = centres d'intérêt + situations du départ. Un lexique par langue, chargé à la demande.

import themesBruts from "../../../../data/langues/jeu/themes.json";
import type { Affirmation, Dialogue, FicheLangue, LangueJeu, Lexique, Mot, NiveauRessenti, Phrase, Replique, Theme } from "./types";

type ThemesBruts = {
  gouts: Theme[];
  situations: Theme[];
  projets: Record<string, string[]>;
  langues: FicheLangue[];
};

const THEMES = themesBruts as ThemesBruts;

/** Les centres d'intérêt proposés dans le questionnaire. */
export const GOUTS: Theme[] = THEMES.gouts;
/** Les situations du départ (visa, logement, travail, université, vie de tous les jours). */
export const SITUATIONS: Theme[] = THEMES.situations;
export const FICHES_LANGUES: FicheLangue[] = THEMES.langues;
export const CODES_THEMES: string[] = [...GOUTS, ...SITUATIONS].map((t) => t.code);

export function theme(code: string): Theme | null {
  return GOUTS.find((t) => t.code === code) ?? SITUATIONS.find((t) => t.code === code) ?? null;
}

export function ficheLangue(code: string | null | undefined): FicheLangue | null {
  return FICHES_LANGUES.find((l) => l.code === code) ?? null;
}

/** Les langues conseillées pour une destination, dans l'ordre. Sans destination connue : toutes. */
export function languesPour(destination: string | null | undefined): FicheLangue[] {
  const conseillees = FICHES_LANGUES.filter((l) => destination && l.destinations.includes(destination));
  return conseillees.length ? conseillees : [];
}

/** Les situations qui comptent pour un projet (études, travail, séjour linguistique, tourisme). */
export function situationsPour(projet: string | null | undefined): string[] {
  return THEMES.projets[projet ?? ""] ?? THEMES.projets.ETUDES ?? [];
}

/** Les thèmes d'une personne : ses goûts d'abord, puis les situations de son projet, sans doublon. */
export function themesDuJoueur(gouts: string[], projet: string | null | undefined): string[] {
  const connus = new Set(CODES_THEMES);
  const sortie: string[] = [];
  // On alterne un goût et une situation : chaque mission mélange le plaisir et le projet.
  const a = gouts.filter((g) => connus.has(g));
  const b = situationsPour(projet).filter((s) => connus.has(s));
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] && !sortie.includes(a[i])) sortie.push(a[i]);
    if (b[i] && !sortie.includes(b[i])) sortie.push(b[i]);
  }
  return sortie;
}

/** Niveau de départ dans une langue, selon le niveau ressenti. */
export function niveauDepart(langue: FicheLangue, ressenti: NiveauRessenti): string {
  return langue.depart[ressenti] ?? langue.niveaux[0];
}

// ---------------------------------------------------------------- Lexiques
/** La forme des fichiers lexique-<langue>.json : compacte, pour être relue ligne à ligne. */
export type LexiqueBrut = {
  langue: string;
  themes: Record<
    string,
    {
      /** [niveau, mot, sens, phrase, sens de la phrase] */
      mots: string[][];
      dialogues: {
        n: string;
        titre: string;
        /** [qui, texte, sens] ; la réplique à trouver est celle dont le texte est vide. */
        lignes: string[][];
        /** [texte, sens] */
        bonne: string[];
        pieges: string[][];
        aide: string;
      }[];
      /** [niveau, affirmation, "V" ou "F", explication] */
      affirmations: string[][];
    }
  >;
};

/** Nom court d'un mot, pour sa clé : minuscules, sans accent, tirets. */
export function nomCourt(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Typographie française : « ? », « ! », « : », « ; » et les guillemets ne se détachent jamais de leur mot. */
export function typo(texte: string): string {
  return texte.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

const phrase = (l: string[] | undefined, francais: boolean): Phrase => ({ texte: francais ? typo(l?.[0] ?? "") : (l?.[0] ?? ""), sens: typo(l?.[1] ?? "") });

export function lireLexique(brut: LexiqueBrut): Lexique {
  const langue = brut.langue as LangueJeu;
  // En français, les phrases du jeu suivent elles aussi la typographie française.
  const fr = langue === "fr";
  const cible = (t: string) => (fr ? typo(t) : t);
  const mots: Mot[] = [];
  const dialogues: Dialogue[] = [];
  const affirmations: Affirmation[] = [];
  for (const [code, contenu] of Object.entries(brut.themes)) {
    for (const m of contenu.mots ?? []) {
      mots.push({ cle: `${langue}/${code}/m/${nomCourt(m[1] ?? "")}`, theme: code, niveau: m[0] ?? "", mot: m[1] ?? "", sens: typo(m[2] ?? ""), phrase: cible(m[3] ?? ""), phraseSens: typo(m[4] ?? "") });
    }
    (contenu.dialogues ?? []).forEach((d, i) => {
      const lignes: Replique[] = (d.lignes ?? []).map((l) => ({ qui: l[0] === "B" ? "B" : "A", texte: cible(l[1] ?? ""), sens: typo(l[2] ?? "") }));
      dialogues.push({
        cle: `${langue}/${code}/d/${i + 1}`,
        theme: code,
        niveau: d.n,
        titre: typo(d.titre),
        lignes,
        trou: lignes.findIndex((l) => l.texte === ""),
        bonne: phrase(d.bonne, fr),
        pieges: (d.pieges ?? []).map((p) => phrase(p, fr)),
        aide: typo(d.aide ?? ""),
      });
    });
    (contenu.affirmations ?? []).forEach((a, i) => {
      affirmations.push({ cle: `${langue}/${code}/v/${i + 1}`, theme: code, niveau: a[0] ?? "", texte: typo(a[1] ?? ""), vrai: a[2] === "V", pourquoi: typo(a[3] ?? "") });
    });
  }
  return { langue, mots, dialogues, affirmations };
}

const CHARGEURS: Record<LangueJeu, () => Promise<{ default: unknown }>> = {
  de: () => import("../../../../data/langues/jeu/lexique-de.json"),
  en: () => import("../../../../data/langues/jeu/lexique-en.json"),
  fr: () => import("../../../../data/langues/jeu/lexique-fr.json"),
  it: () => import("../../../../data/langues/jeu/lexique-it.json"),
};

const dejaLus = new Map<LangueJeu, Promise<Lexique>>();

/** Le lexique d'une langue : chargé une seule fois, et seulement celui dont la personne a besoin. */
export function chargerLexique(langue: LangueJeu): Promise<Lexique> {
  const connu = dejaLus.get(langue);
  if (connu) return connu;
  const lu = CHARGEURS[langue]().then((m) => lireLexique(m.default as LexiqueBrut));
  dejaLus.set(langue, lu);
  lu.catch(() => dejaLus.delete(langue));
  return lu;
}

// ---------------------------------------------------------------- Petits outils sur les mots
/** Une lettre des quatre langues (accents, ß, œ compris). */
const LETTRE = /[A-Za-zÀ-ÖØ-öø-ÿŒœ]/;
const ARTICLES: Record<LangueJeu, RegExp> = {
  de: /^(der|die|das) /i,
  en: /^(to|the|an|a) /i,
  fr: /^(le |la |les |l['’]|un |une |des |se |s['’])/i,
  it: /^(il |lo |la |i |gli |le |l['’]|un |una |uno |un['’])/i,
};

/** Sépare l'article (ou « to ») du mot à deviner : « der Ball » donne « der » et « Ball ». */
export function couperArticle(langue: LangueJeu, mot: string): { article: string; coeur: string } {
  const trouve = mot.match(ARTICLES[langue]);
  if (!trouve) return { article: "", coeur: mot };
  return { article: trouve[0].trim(), coeur: mot.slice(trouve[0].length) };
}

/** Un mot se devine lettre par lettre s'il reste court : les longues expressions se jouent dans les autres missions. */
export function motDevinable(langue: LangueJeu, mot: string): boolean {
  const { coeur } = couperArticle(langue, mot);
  const lettres = coeur.split("").filter((c) => LETTRE.test(c)).length;
  return lettres >= 2 && lettres <= 14 && coeur.trim().split(/\s+/).length <= 2;
}

/** Les mots d'une phrase, ponctuation collée, pour la phrase en désordre. */
export function jetons(phraseEntiere: string): string[] {
  const sortie: string[] = [];
  for (const j of phraseEntiere.trim().split(/\s+/).filter(Boolean)) {
    // En français, « ? », « ! » et « : » sont séparés du mot par une espace : on les garde collés à leur mot.
    if (sortie.length && (/^[?!:;»…]+$/.test(j) || sortie[sortie.length - 1] === "«")) sortie[sortie.length - 1] += ` ${j}`;
    else sortie.push(j);
  }
  return sortie;
}

/** Deux phrases sont les mêmes si leurs mots se suivent pareil (espaces et majuscule de tête mis à part). */
export function memePhrase(a: string, b: string): boolean {
  const propre = (t: string) => t.trim().replace(/\s+/g, " ");
  return propre(a) === propre(b);
}

/** La phrase avec le mot remplacé par un blanc, ou null si le mot n'y figure pas tel quel. */
export function phraseATrou(phraseEntiere: string, coeur: string): string | null {
  const bas = phraseEntiere.toLowerCase();
  const cherche = coeur.toLowerCase();
  const lettre = LETTRE;
  let i = bas.indexOf(cherche);
  // Le mot entier seulement : « Tor » ne doit pas être trouvé dans « Tore ».
  while (i >= 0) {
    const avant = i > 0 ? phraseEntiere[i - 1] : "";
    const apres = phraseEntiere[i + coeur.length] ?? "";
    if (!lettre.test(avant) && !lettre.test(apres)) return `${phraseEntiere.slice(0, i)}_____${phraseEntiere.slice(i + coeur.length)}`;
    i = bas.indexOf(cherche, i + 1);
  }
  return null;
}
