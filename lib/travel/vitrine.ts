// La vitrine des destinations : ce qui donne envie de partir, sans rien inventer.
// Les textes et les chiffres viennent de la base (table tv_vitrines, remplie depuis recherche/vitrine/*.json après contrôle),
// chaque chiffre avec sa source officielle. Les offres d'emploi sont celles que le relais collecte, en direct.
// Lu par le serveur du site (pages publiques), avec la clé publique seulement.

import type { Projet } from "./types";

export type TypeOpportunite = "travail" | "etudes" | "bourse" | "apres_etudes" | "langue" | "voyage";

export type Chiffre = { valeur: number; devise: string; unite: string; libelle: string };

export type Photo = { src: string; srcPetit: string; largeur: number; hauteur: number; og: string; auteur: string; licence: string; page: string; description: string };

export type Vitrine = {
  villePhare: string;
  accroche: string;
  /** Porte fermée en ce moment (ex. dépôts de visas suspendus) : annoncée en haut de la page. */
  alerte: string;
  atouts: { titre: string; texte: string; source: string }[];
  opportunites: { type: TypeOpportunite; titre: string; texte: string; chiffre: Chiffre | null; source: string }[];
  metiers: { nom: string; source: string }[];
  bourses: { nom: string; organisme: string; niveaux: string[]; couvre: string; periode: string; url: string }[];
  prudence: string[];
  photos: Photo[];
  verifieLe: string | null;
};

export type ResumeDestination = {
  code: string;
  nom: string;
  villePhare: string;
  accroche: string;
  alerte: boolean;
  photo: Photo | null;
  projets: Projet[];
  offres: number;
  offresVisa: number;
  formations: number;
  bourses: number;
  opportunites: number;
  /** Prix d'appel de l'aller simple depuis le Cameroun (estimation relevée sur un comparateur), ou null. */
  vol: { min: number; devise: string } | null;
};

export type MontantPublic = { montant: number | null; devise: string; detail?: string; source?: string; unite?: string; non_exige?: boolean; sans_montant_fixe?: boolean };

export type ParcoursPublic = {
  projet: Projet;
  nomVisa: string;
  resume: string;
  preuveFonds: MontantPublic | null;
  fraisVisa: MontantPublic | null;
  delai: { officiel: number | null; terrain: number | null; detail?: string; source?: string } | null;
  testLangue: string;
  etapes: number;
  verifieLe: string | null;
};

export type OffrePublique = { titre: string; employeur: string; lieu: string; url: string; source: string; visa: boolean; publieeLe: string | null };

export type DestinationPublique = {
  code: string;
  nom: string;
  devise: string;
  verifieLe: string | null;
  vitrine: Vitrine;
  parcours: ParcoursPublic[];
  offres: { total: number; visa: number; formations: number; exemples: OffrePublique[] };
  vol: { min: number | null; max: number | null; devise: string; depuis: string; note: string; source: string } | null;
};

type Ligne = Record<string, unknown>;
const texte = (v: unknown, max = 2000): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objet = (v: unknown): Ligne => (v && typeof v === "object" && !Array.isArray(v) ? (v as Ligne) : {});
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const entier = (v: unknown): number => Math.max(0, Math.round(nombre(v) ?? 0));
const lien = (v: unknown): string => (typeof v === "string" && /^https:\/\/[^\s<>"']+$/i.test(v.trim()) ? v.trim() : "");
const PROJETS: Projet[] = ["ETUDES", "TRAVAIL", "LANGUE", "TOURISME"];
const TYPES: TypeOpportunite[] = ["travail", "etudes", "bourse", "apres_etudes", "langue", "voyage"];

export function lirePhoto(v: unknown): Photo | null {
  const p = objet(v);
  const src = texte(p.src, 200);
  if (!/^\/destinations\/[a-z]{2}-\d\.webp$/.test(src)) return null;
  return {
    src,
    srcPetit: /^\/destinations\/[a-z]{2}-\d-800\.webp$/.test(texte(p.src_petit)) ? texte(p.src_petit) : src,
    largeur: entier(p.largeur) || 1600,
    hauteur: entier(p.hauteur) || 1000,
    og: /^\/destinations\/[a-z]{2}-og\.jpg$/.test(texte(p.og)) ? texte(p.og) : "",
    auteur: texte(p.auteur, 160),
    licence: texte(p.licence, 60),
    page: lien(p.page),
    description: texte(p.description, 200),
  };
}

/** Une vitrine lue dans la base. Tout ce qui n'a pas la bonne forme est écarté ; un chiffre sans source n'est jamais affiché. */
export function lireVitrine(v: unknown): Vitrine {
  const d = objet(v);
  return {
    villePhare: texte(d.ville_phare, 60),
    accroche: texte(d.accroche, 240),
    alerte: texte(d.alerte, 400),
    atouts: liste(d.atouts)
      .map((x) => objet(x))
      .map((x) => ({ titre: texte(x.titre, 80), texte: texte(x.texte, 400), source: lien(x.source) }))
      .filter((x) => x.titre && x.texte)
      .slice(0, 6),
    opportunites: liste(d.opportunites)
      .map((x) => objet(x))
      .map((x) => {
        const c = objet(x.chiffre);
        const source = lien(x.source);
        const valeur = nombre(c.valeur);
        const chiffre: Chiffre | null = valeur !== null && source && texte(c.libelle) ? { valeur, devise: texte(c.devise, 3).toUpperCase(), unite: texte(c.unite, 12), libelle: texte(c.libelle, 80) } : null;
        return { type: (TYPES as string[]).includes(String(x.type)) ? (x.type as TypeOpportunite) : "travail", titre: texte(x.titre, 90), texte: texte(x.texte, 600), chiffre, source };
      })
      .filter((x) => x.titre && x.texte && x.source)
      .slice(0, 8),
    metiers: liste(d.metiers_recherches)
      .map((x) => objet(x))
      .map((x) => ({ nom: texte(x.nom, 60), source: lien(x.source) }))
      .filter((x) => x.nom && x.source)
      .slice(0, 12),
    bourses: liste(d.bourses)
      .map((x) => objet(x))
      .map((x) => ({ nom: texte(x.nom, 120), organisme: texte(x.organisme, 120), niveaux: liste(x.niveaux).map((n) => texte(n, 20)).filter(Boolean).slice(0, 4), couvre: texte(x.couvre, 400), periode: texte(x.periode, 200), url: lien(x.url) }))
      .filter((x) => x.nom && x.url)
      .slice(0, 4),
    prudence: liste(d.prudence).map((x) => texte(x, 500)).filter(Boolean).slice(0, 6),
    photos: liste(d.photos).map(lirePhoto).filter((p): p is Photo => p !== null),
    verifieLe: /^\d{4}-\d{2}-\d{2}$/.test(texte(d.verifie_le)) ? texte(d.verifie_le) : null,
  };
}

export function lireResume(v: unknown): ResumeDestination | null {
  const d = objet(v);
  const code = texte(d.code, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || !texte(d.nom)) return null;
  return {
    code,
    nom: texte(d.nom, 60),
    villePhare: texte(d.villePhare, 60),
    accroche: texte(d.accroche, 240),
    alerte: d.alerte === true,
    photo: lirePhoto(d.photo),
    projets: liste(d.projets).filter((p): p is Projet => (PROJETS as unknown[]).includes(p)),
    offres: entier(d.offres),
    offresVisa: entier(d.offresVisa),
    formations: entier(d.formations),
    bourses: entier(d.bourses),
    opportunites: entier(d.opportunites),
    vol: (() => {
      const min = nombre(d.volMin);
      const devise = texte(d.volDevise, 3).toUpperCase();
      return min !== null && min > 0 && /^[A-Z]{3}$/.test(devise) ? { min, devise } : null;
    })(),
  };
}

function montantPublic(v: unknown): MontantPublic | null {
  const m = objet(v);
  if (!texte(m.devise)) return null;
  return { montant: nombre(m.montant), devise: texte(m.devise, 3), detail: texte(m.detail, 600) || undefined, source: lien(m.source) || undefined, unite: texte(m.unite, 8) || undefined, non_exige: m.non_exige === true, sans_montant_fixe: m.sans_montant_fixe === true };
}

export function lireDestination(v: unknown): DestinationPublique | null {
  const d = objet(v);
  const code = texte(d.code, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || !texte(d.nom)) return null;
  const o = objet(d.offres);
  const vol = objet(d.vol);
  return {
    code,
    nom: texte(d.nom, 60),
    devise: texte(d.devise, 3),
    verifieLe: texte(d.verifieLe) || null,
    vitrine: lireVitrine(d.vitrine),
    parcours: liste(d.parcours)
      .map((x) => objet(x))
      .filter((x) => (PROJETS as unknown[]).includes(x.projet))
      .map((x) => {
        const delai = objet(x.delai);
        return {
          projet: x.projet as Projet,
          nomVisa: texte(x.nomVisa, 160),
          resume: texte(x.resume, 1500),
          preuveFonds: montantPublic(x.preuveFonds),
          fraisVisa: montantPublic(x.fraisVisa),
          delai: x.delai ? { officiel: nombre(delai.officiel), terrain: nombre(delai.terrain), detail: texte(delai.detail, 500) || undefined, source: lien(delai.source) || undefined } : null,
          testLangue: texte(x.testLangue, 600),
          etapes: entier(x.etapes),
          verifieLe: texte(x.verifieLe) || null,
        };
      }),
    offres: {
      total: entier(o.total),
      visa: entier(o.visa),
      formations: entier(o.formations),
      exemples: liste(o.exemples)
        .map((x) => objet(x))
        .map((x) => ({ titre: texte(x.titre, 200), employeur: texte(x.employeur, 160), lieu: texte(x.lieu, 160), url: lien(x.url), source: texte(x.source, 40), visa: x.visa === true, publieeLe: texte(x.publieeLe) || null }))
        .filter((x) => x.titre && x.url)
        .slice(0, 4),
    },
    vol: texte(vol.devise) ? { min: nombre(vol.min), max: nombre(vol.max), devise: texte(vol.devise, 3), depuis: texte(vol.depuis, 60), note: texte(vol.note, 400), source: lien(vol.source) } : null,
  };
}

// ---------------------------------------------------------------- Lecture sur le serveur (pages publiques)
const URL_BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const CLE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
/** Les pages publiques se refont au plus toutes les dix minutes : le nombre d'offres reste frais, la base reste au repos. */
export const FRAICHEUR = 600;

async function appeler(fonction: string, corps: Ligne): Promise<unknown> {
  if (!URL_BASE || !CLE) return null;
  try {
    const r = await fetch(`${URL_BASE}/rest/v1/rpc/${fonction}`, {
      method: "POST",
      headers: { apikey: CLE, Authorization: `Bearer ${CLE}`, "Content-Type": "application/json" },
      body: JSON.stringify(corps),
      next: { revalidate: FRAICHEUR },
      // Jamais plus de 10 secondes : une base lente ne doit ni bloquer une page, ni la construction du site.
      signal: AbortSignal.timeout(10_000),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

export async function lireDestinationsPubliques(): Promise<ResumeDestination[]> {
  return liste(await appeler("tv_vitrines_publiques", {})).map(lireResume).filter((d): d is ResumeDestination => d !== null);
}

/** Une offre d'emploi « à la une » de la page d'accueil (sans lien : on postule depuis son espace). */
export type OffreUne = { destination: string; titre: string; employeur: string; lieu: string; visa: boolean; publieeLe: string | null };

/** Un titre écrit tout en majuscules (fréquent sur EURES) est remis en minuscules, première lettre en majuscule. */
function adoucir(t: string): string {
  return /\p{Lu}/u.test(t) && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLocaleLowerCase("fr") : t;
}

export function lireOffreUne(v: unknown): OffreUne | null {
  const o = objet(v);
  const destination = texte(o.destination, 2).toUpperCase();
  const titre = adoucir(texte(o.titre, 140));
  if (!/^[A-Z]{2}$/.test(destination) || titre.length < 4) return null;
  const date = texte(o.publieeLe, 10);
  return { destination, titre, employeur: adoucir(texte(o.employeur, 80)), lieu: adoucir(texte(o.lieu, 80)), visa: o.visa === true, publieeLe: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null };
}

export async function lireOffresALaUne(limite = 24): Promise<OffreUne[]> {
  return liste(await appeler("tv_offres_a_la_une", { p_limite: limite })).map(lireOffreUne).filter((o): o is OffreUne => o !== null);
}

export async function lireDestinationPublique(code: string): Promise<DestinationPublique | null> {
  if (!/^[a-zA-Z]{2}$/.test(code)) return null;
  return lireDestination(await appeler("tv_vitrine_publique", { p_code: code.toUpperCase() }));
}

// ---------------------------------------------------------------- Écriture des chiffres (jamais arrondis)
const NOMS_DEVISES: Record<string, string> = { EUR: "€", XAF: "FCFA", XOF: "FCFA", CAD: "dollars canadiens", AUD: "dollars australiens", GBP: "livres sterling", USD: "dollars", CHF: "francs suisses", CNY: "yuans", TRY: "livres turques", PLN: "zlotys", JPY: "yens", AED: "dirhams", MAD: "dirhams marocains", RUB: "roubles" };
const UNITES: Record<string, string> = { mois: "par mois", an: "par an", heure: "de l'heure", semaine: "par semaine", jour: "par jour" };

/** « 1 234,5 » : séparateur des milliers et décimales tels quels, sans arrondi. */
export function ecrireNombre(n: number): string {
  const [entiere, decimales] = String(n).split(".");
  const signe = entiere.startsWith("-") ? "-" : "";
  const chiffres = entiere.replace("-", "").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${signe}${chiffres}${decimales ? `,${decimales.length === 1 ? `${decimales}0` : decimales}` : ""}`;
}

/** Un chiffre de la vitrine en clair : « 870 € par mois », « 2 ans », « 20 heures par semaine ». */
export function ecrireChiffre(c: Chiffre): { valeur: string; suite: string } {
  if (c.unite === "annees") return { valeur: ecrireNombre(c.valeur), suite: c.valeur > 1 ? "ans" : "an" };
  if (c.unite === "mois_duree") return { valeur: ecrireNombre(c.valeur), suite: "mois" };
  const devise = c.devise ? NOMS_DEVISES[c.devise] ?? c.devise : "";
  // Sans monnaie, c'est un nombre d'heures ou de jours (ex. « 20 heures par semaine » de travail pendant les études).
  if (!devise) {
    const sansMonnaie: Record<string, string> = { semaine: "heures par semaine", heure: c.valeur > 1 ? "heures" : "heure", jour: c.valeur > 1 ? "jours" : "jour", mois: "par mois", an: "par an" };
    return { valeur: ecrireNombre(c.valeur), suite: sansMonnaie[c.unite] ?? "" };
  }
  return { valeur: ecrireNombre(c.valeur), suite: [devise, UNITES[c.unite] ?? ""].filter(Boolean).join(" ") };
}

/** Un montant officiel d'un parcours, en clair. */
export function ecrireMontantPublic(m: MontantPublic | null): string {
  if (!m) return "à vérifier";
  if (m.non_exige) return "aucune somme exigée";
  if (m.sans_montant_fixe) return "aucun montant officiel publié";
  if (m.montant === null) return "à confirmer";
  const devise = NOMS_DEVISES[m.devise] ?? m.devise;
  return `${ecrireNombre(m.montant)} ${devise}${m.unite === "jour" ? " par jour" : m.unite === "mois" ? " par mois" : ""}`;
}

export const NOMS_PROJETS: Record<Projet, { titre: string; verbe: string }> = {
  ETUDES: { titre: "Étudier", verbe: "étudier" },
  TRAVAIL: { titre: "Travailler", verbe: "travailler" },
  LANGUE: { titre: "Apprendre la langue", verbe: "apprendre la langue" },
  TOURISME: { titre: "Voyager", verbe: "voyager" },
};

export const NOMS_TYPES: Record<TypeOpportunite, string> = {
  travail: "Travailler",
  etudes: "Étudier",
  bourse: "Bourse",
  apres_etudes: "Après le diplôme",
  langue: "Langue",
  voyage: "Voyager",
};

/** « au Portugal », « en Espagne », « aux Pays-Bas » : la bonne préposition devant le nom du pays. */
const PREPOSITIONS: Record<string, string> = {
  CA: "au", DE: "en", FR: "en", BE: "en", LU: "au", IT: "en", GB: "au", AU: "en", TR: "en", CN: "en",
  PT: "au", ES: "en", CH: "en", NL: "aux", PL: "en", IE: "en", RU: "en", MA: "au", AE: "aux", JP: "au",
};
export function versLePays(code: string, nom: string): string {
  return `${PREPOSITIONS[code] ?? "en"} ${nom}`;
}

/** Total des offres et des pays, pour la page d'accueil. */
export function totaux(destinations: ResumeDestination[]): { pays: number; offres: number; visa: number; formations: number; bourses: number } {
  return destinations.reduce((t, d) => ({ pays: t.pays + 1, offres: t.offres + d.offres, visa: t.visa + d.offresVisa, formations: t.formations + d.formations, bourses: t.bourses + d.bourses }), { pays: 0, offres: 0, visa: 0, formations: 0, bourses: 0 });
}
