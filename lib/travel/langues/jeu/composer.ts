// Apprendre en jouant : composition des missions du jour.
// Tout part des thèmes de la personne (ses goûts + les situations de son projet), de son niveau et de ce qu'elle
// a déjà vu. Même état, même jour, même rang : même mission (aucun tirage au hasard libre).

import { couperArticle, ficheLangue, jetons, motDevinable, niveauDepart, themesDuJoueur, typo } from "./contenu";
import { BOITE_CONNU, RANG_MAX, RETARD_SANS_NOUVEAUTE, estDu, nouveauxParJour, numeroJour, objectifDe } from "./regles";
import { GENRES, type Affirmation, type CarteChrono, type CarteVraiFaux, type Dialogue, type EtatJeu, type EtatMot, type Genre, type Lexique, type Mission, type Mot } from "./types";

// ---------------------------------------------------------------- Hasard tenu par une graine
function graine(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Suite de nombres entre 0 et 1, toujours la même pour un même texte de départ. */
export function hasard(texte: string): () => number {
  let a = graine(texte) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function melanger<T>(liste: readonly T[], alea: () => number): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

// ---------------------------------------------------------------- Le plan de la journée
/** Combien de mots la personne a déjà rencontrés dans cette langue. */
export function motsVus(etat: EtatJeu): number {
  return etat.mots.filter((m) => m.cle.includes("/m/")).length;
}

export function motsConnus(etat: EtatJeu): number {
  return etat.mots.filter((m) => m.cle.includes("/m/") && m.boite >= BOITE_CONNU).length;
}

/**
 * La sorte de mission d'un rang donné. Les cinq sortes tournent, et la première change chaque jour :
 * même avec une seule mission par jour, on ne joue pas deux jours de suite au même jeu.
 * Tant que la personne connaît peu de mots, la première mission du jour est le mot mystère (on y découvre les mots).
 */
export function genreDeMission(rang: number, jour: string, vus: number): Genre {
  const depart = numeroJour(jour) % GENRES.length;
  const tour = GENRES.map((_, i) => GENRES[(depart + i) % GENRES.length]);
  if (vus < 6) {
    const reste = tour.filter((g) => g !== "MOT");
    return (["MOT", ...reste] as Genre[])[(rang - 1) % GENRES.length];
  }
  return tour[(rang - 1) % GENRES.length];
}

export type Escale = { rang: number; genre: Genre; faite: boolean; miles: number; justes: number; total: number; bonus: boolean };

/** Les escales du jour : celles de l'objectif, plus les missions bonus déjà jouées. */
export function planDuJour(etat: EtatJeu): Escale[] {
  if (!etat.gouts) return [];
  const objectif = etat.objectif || objectifDe(etat.gouts.minutes);
  const faites = new Map(etat.aujourdhui.missions.map((m) => [m.rang, m]));
  const dernier = Math.min(RANG_MAX, Math.max(objectif, ...etat.aujourdhui.missions.map((m) => m.rang)));
  const vus = motsVus(etat);
  const plan: Escale[] = [];
  for (let rang = 1; rang <= dernier; rang++) {
    const f = faites.get(rang);
    plan.push({ rang, genre: f?.genre ?? genreDeMission(rang, etat.jour, vus), faite: Boolean(f), miles: f?.miles ?? 0, justes: f?.justes ?? 0, total: f?.total ?? 0, bonus: rang > objectif });
  }
  return plan;
}

/** Le rang de la prochaine mission à jouer, ou null quand tout est fait (ou que la limite du jour est atteinte). */
export function prochainRang(etat: EtatJeu): number | null {
  const faites = new Set(etat.aujourdhui.missions.map((m) => m.rang));
  if (etat.quotaMissions !== null && faites.size >= etat.quotaMissions) return null;
  for (let rang = 1; rang <= RANG_MAX; rang++) if (!faites.has(rang)) return rang;
  return null;
}

/** Vrai quand la personne n'a plus de mission ouverte aujourd'hui parce qu'elle n'a pas l'accès complet. */
export function limiteAtteinte(etat: EtatJeu): boolean {
  return etat.quotaMissions !== null && etat.aujourdhui.missions.length >= etat.quotaMissions;
}

// ---------------------------------------------------------------- Le choix des mots
type Contexte = {
  lexique: Lexique;
  etat: EtatJeu;
  themes: string[];
  vus: Map<string, EtatMot>;
  niveaux: string[];
  depart: number;
  alea: () => number;
  decalage: number;
};

function contexte(lexique: Lexique, etat: EtatJeu, rang: number): Contexte | null {
  const gouts = etat.gouts;
  const langue = ficheLangue(gouts?.langue);
  if (!gouts || !langue || lexique.langue !== gouts.langue) return null;
  const tous = themesDuJoueur(gouts.gouts, etat.projet);
  const presents = new Set(lexique.mots.map((m) => m.theme));
  const themes = tous.filter((t) => presents.has(t));
  return {
    lexique,
    etat,
    themes: themes.length ? themes : [...presents],
    vus: new Map(etat.mots.map((m) => [m.cle, m])),
    niveaux: langue.niveaux,
    depart: Math.max(0, langue.niveaux.indexOf(niveauDepart(langue, gouts.niveau))),
    alea: hasard(`${etat.jour}|${rang}|${gouts.langue}`),
    decalage: numeroJour(etat.jour) + rang,
  };
}

/** Rang d'un niveau pour la personne : son niveau de départ d'abord, puis les plus proches (le plus simple en premier). */
function ecartNiveau(c: Contexte, niveau: string): number {
  const i = c.niveaux.indexOf(niveau);
  if (i < 0) return 99;
  return Math.abs(i - c.depart) * 2 + (i > c.depart ? 1 : 0);
}

/** Place d'un thème dans le tour du jour : le tour avance chaque jour et à chaque mission. */
function tourTheme(c: Contexte, theme: string): number {
  const i = c.themes.indexOf(theme);
  return i < 0 ? 99 : (i - (c.decalage % c.themes.length) + c.themes.length) % c.themes.length;
}

/** Jamais vus : par niveau, puis un mot de chaque thème à tour de rôle. */
function ordreDecouverte<T extends { cle: string; theme: string; niveau: string }>(c: Contexte, liste: T[]): T[] {
  const place = new Map<string, number>();
  const parTheme = new Map<string, number>();
  for (const x of liste) {
    const n = parTheme.get(`${x.theme}|${x.niveau}`) ?? 0;
    place.set(x.cle, n);
    parTheme.set(`${x.theme}|${x.niveau}`, n + 1);
  }
  return [...liste].sort(
    (a, b) => ecartNiveau(c, a.niveau) - ecartNiveau(c, b.niveau) || (place.get(a.cle) ?? 0) - (place.get(b.cle) ?? 0) || tourTheme(c, a.theme) - tourTheme(c, b.theme),
  );
}

type Tri<T> = { dus: T[]; autres: T[]; nouveaux: T[] };

/** Range une liste en trois : à revoir aujourd'hui, déjà vus (les plus anciens d'abord), jamais vus. */
function trier<T extends { cle: string; theme: string; niveau: string }>(c: Contexte, liste: T[]): Tri<T> {
  const dansThemes = liste.filter((x) => c.themes.includes(x.theme));
  const etatDe = (x: T) => c.vus.get(x.cle);
  const vus = melanger(dansThemes.filter((x) => etatDe(x)), c.alea);
  const parAnciennete = (a: T, b: T) => (etatDe(a)?.vuLe ?? "").localeCompare(etatDe(b)?.vuLe ?? "") || (etatDe(a)?.boite ?? 0) - (etatDe(b)?.boite ?? 0);
  return {
    dus: vus.filter((x) => estDu(etatDe(x) as EtatMot, c.etat.jour)).sort(parAnciennete),
    autres: vus.filter((x) => !estDu(etatDe(x) as EtatMot, c.etat.jour)).sort(parAnciennete),
    nouveaux: ordreDecouverte(c, dansThemes.filter((x) => !etatDe(x))),
  };
}

/** Mots nouveaux encore permis aujourd'hui : peu de mots par jour, pour qu'ils restent. */
export function nouveauxRestants(etat: EtatJeu): number {
  if (!etat.gouts) return 0;
  const mots = etat.mots.filter((m) => m.cle.includes("/m/"));
  // Trop de mots en attente : on révise d'abord, on découvrira demain.
  if (mots.filter((m) => m.creeLe !== etat.jour && estDu(m, etat.jour)).length >= RETARD_SANS_NOUVEAUTE) return 0;
  const dejaAujourdhui = mots.filter((m) => m.creeLe === etat.jour).length;
  return Math.max(0, nouveauxParJour(etat.gouts.minutes) - dejaAujourdhui);
}

type Prise = { mots: Mot[]; decouverte: Mot[] };

/**
 * Prend `combien` mots. `dabordNouveaux` : la mission sert à découvrir (mot mystère).
 * Sinon : d'abord les mots à revoir, puis les déjà vus, et des nouveaux seulement pour compléter.
 */
function prendreMots(c: Contexte, combien: number, dabordNouveaux: boolean, minimum = 0): Prise {
  const tri = trier(c, c.lexique.mots);
  const budget = nouveauxRestants(c.etat);
  const pris: Mot[] = [];
  const decouverte: Mot[] = [];
  const ajouter = (m: Mot, nouveau: boolean) => {
    if (pris.length >= combien || pris.some((p) => p.cle === m.cle)) return;
    pris.push(m);
    if (nouveau) decouverte.push(m);
  };
  if (dabordNouveaux) {
    tri.nouveaux.slice(0, Math.min(budget, combien - Math.min(1, tri.dus.length))).forEach((m) => ajouter(m, true));
    tri.dus.forEach((m) => ajouter(m, false));
    tri.autres.forEach((m) => ajouter(m, false));
  } else {
    tri.dus.forEach((m) => ajouter(m, false));
    tri.autres.forEach((m) => ajouter(m, false));
    tri.nouveaux.slice(0, Math.max(0, budget - decouverte.length)).forEach((m) => ajouter(m, true));
  }
  // Pas assez de mots pour jouer : on en découvre quelques-uns de plus, même au-delà du compte du jour.
  const seuil = Math.max(minimum, Math.min(combien, 3));
  for (const m of tri.nouveaux) {
    if (pris.length >= seuil) break;
    ajouter(m, true);
  }
  return { mots: pris, decouverte };
}

function themesDe(liste: { theme: string }[]): string[] {
  return [...new Set(liste.map((x) => x.theme))];
}

// ---------------------------------------------------------------- Vrai ou faux
function cartesDesMots(c: Contexte, mots: Mot[]): CarteVraiFaux[] {
  const verites = mots.map(() => c.alea() < 0.5);
  // Jamais tout vrai ni tout faux : on doit vraiment lire.
  if (mots.length >= 2 && verites.every((v) => v === verites[0])) verites[verites.length - 1] = !verites[0];
  return mots.map((m, i) => {
    const autres = melanger(c.lexique.mots.filter((x) => x.cle !== m.cle && x.sens !== m.sens), c.alea);
    const leurre = autres.find((x) => x.theme === m.theme) ?? autres[0];
    const vrai = verites[i] || !leurre;
    return {
      cle: m.cle,
      texte: typo(`« ${m.mot} » veut dire : ${vrai ? m.sens : leurre.sens}.`),
      cible: m.mot,
      vrai,
      pourquoi: typo(`« ${m.mot} » veut dire : ${m.sens}.`) + ` ${m.phrase}`,
    };
  });
}

function carteAffirmation(a: Affirmation): CarteVraiFaux {
  return { cle: a.cle, texte: a.texte, cible: null, vrai: a.vrai, pourquoi: a.pourquoi };
}

// ---------------------------------------------------------------- Contre la montre
const ARTICLES_ALLEMANDS = ["der", "die", "das"];

function cartesChrono(c: Contexte, mots: Mot[]): CarteChrono[] {
  const cartes: CarteChrono[] = [];
  const langue = c.lexique.langue;
  for (const m of mots) {
    const autres = melanger(c.lexique.mots.filter((x) => x.cle !== m.cle && x.sens !== m.sens), c.alea);
    const leurre = autres.find((x) => x.theme === m.theme) ?? autres[0];
    if (leurre) cartes.push({ cle: m.cle, question: m.mot, choix: melanger([m.sens, leurre.sens], c.alea), bonne: m.sens, sorte: "SENS" });
    // En allemand, le genre du nom se joue aussi : der, die ou das ?
    const { article, coeur } = couperArticle(langue, m.mot);
    if (langue === "de" && ARTICLES_ALLEMANDS.includes(article.toLowerCase()) && !/ /.test(coeur)) {
      cartes.push({ cle: m.cle, question: `___ ${coeur}`, choix: ARTICLES_ALLEMANDS, bonne: article.toLowerCase(), sorte: "ARTICLE" });
    }
  }
  return melanger(cartes, c.alea);
}

// ---------------------------------------------------------------- Composer une mission
export const TAILLES = { MOT: 4, ORDRE: 4, DIALOGUE: 3, VRAI_FAUX: 6, CHRONO: 8 } as const;
export const SECONDES_CHRONO = 45;

/** Une phrase se prête au jeu de l'ordre si elle a entre 3 et 9 mots. */
function phraseJouable(m: Mot): boolean {
  const n = jetons(m.phrase).length;
  return n >= 3 && n <= 9;
}

export function composerMission(lexique: Lexique, etat: EtatJeu, rang: number, genreVoulu?: Genre): Mission | null {
  const c = contexte(lexique, etat, rang);
  if (!c) return null;
  const genre = genreVoulu ?? etat.aujourdhui.missions.find((m) => m.rang === rang)?.genre ?? genreDeMission(rang, etat.jour, motsVus(etat));

  if (genre === "MOT") {
    const devinable: Contexte = { ...c, lexique: { ...c.lexique, mots: c.lexique.mots.filter((m) => motDevinable(c.lexique.langue, m.mot)) } };
    const { mots, decouverte } = prendreMots(devinable, TAILLES.MOT, true);
    return mots.length ? { genre, rang, themes: themesDe(mots), decouverte, mots } : null;
  }

  if (genre === "ORDRE") {
    const jouable: Contexte = { ...c, lexique: { ...c.lexique, mots: c.lexique.mots.filter(phraseJouable) } };
    const { mots, decouverte } = prendreMots(jouable, TAILLES.ORDRE, false);
    return mots.length ? { genre, rang, themes: themesDe(mots), decouverte, mots } : null;
  }

  if (genre === "DIALOGUE") {
    const tri = trier(c, c.lexique.dialogues.filter((d) => d.trou >= 0 && d.pieges.length >= 2));
    const dialogues: Dialogue[] = [...tri.nouveaux, ...tri.dus, ...tri.autres].slice(0, TAILLES.DIALOGUE);
    return dialogues.length ? { genre, rang, themes: themesDe(dialogues), decouverte: [], dialogues } : null;
  }

  if (genre === "VRAI_FAUX") {
    const tri = trier(c, c.lexique.affirmations);
    const affirmations = [...tri.nouveaux, ...tri.dus, ...tri.autres].slice(0, 2);
    const { mots, decouverte } = prendreMots(c, TAILLES.VRAI_FAUX - affirmations.length, false);
    const cartes = melanger([...affirmations.map(carteAffirmation), ...cartesDesMots(c, mots)], c.alea);
    return cartes.length ? { genre, rang, themes: themesDe([...affirmations, ...mots]), decouverte, cartes } : null;
  }

  const { mots, decouverte } = prendreMots(c, TAILLES.CHRONO, false, 5);
  const cartes = cartesChrono(c, mots);
  return cartes.length ? { genre: "CHRONO", rang, themes: themesDe(mots), decouverte, cartes, secondes: SECONDES_CHRONO } : null;
}

// ---------------------------------------------------------------- Bilan des thèmes
export type AvancementTheme = { theme: string; total: number; vus: number; connus: number };

/** Où en est la personne dans chacun de ses thèmes (mots vus et mots connus). */
export function avancementThemes(lexique: Lexique, etat: EtatJeu): AvancementTheme[] {
  if (!etat.gouts) return [];
  const vus = new Map(etat.mots.map((m) => [m.cle, m]));
  return themesDuJoueur(etat.gouts.gouts, etat.projet).map((t) => {
    const mots = lexique.mots.filter((m) => m.theme === t);
    return {
      theme: t,
      total: mots.length,
      vus: mots.filter((m) => vus.has(m.cle)).length,
      connus: mots.filter((m) => (vus.get(m.cle)?.boite ?? 0) >= BOITE_CONNU).length,
    };
  });
}
