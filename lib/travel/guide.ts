// Le guide de chaque destination, réservé à la formule Complet (décision de Frank du 16/11/2026).
// Tout passe par les fonctions tv_guides et tv_guide de la base (supabase/migrations/011_tv_guides.sql) :
// fermé, le guide ne contient que « L'essentiel » et le sommaire chiffré.

import { DESTINATIONS, PROJETS } from "./pays";
import type { Delai, Montant, Projet } from "./types";

type Ligne = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const lignes = (v: unknown): Ligne[] => liste(v).filter((x): x is Ligne => Boolean(x) && typeof x === "object" && !Array.isArray(x));
const textes = (v: unknown): string[] => liste(v).filter((x): x is string => typeof x === "string" && x.trim() !== "");
const objet = (v: unknown): Ligne | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Ligne) : null);
const PROJETS_CONNUS: Projet[] = ["ETUDES", "TRAVAIL", "LANGUE", "TOURISME"];

// ---------------------------------------------------------------- Formes
export type FormuleComplete = { code: string; nom: string; prix: number | null; jours: number | null };

export type EtapeGuide = { ordre: number; titre: string; description: string; documents: string[]; ou: string; cout: Montant | null };

export type ParcoursGuide = {
  projet: Projet;
  nomVisa: string;
  resume: string;
  departExact: boolean;
  nbEtapes: number;
  /** Le reste n'arrive que quand le guide est ouvert. */
  detail: {
    conditions: string[];
    preuveFonds: Montant | null;
    fraisVisa: Montant | null;
    autresFrais: Montant[];
    delai: Delai | null;
    testLangue: string;
    motifsRefus: string[];
    conseils: { texte: string; source: string }[];
    arnaques: string[];
    sources: string[];
    verifieLe: string | null;
    etapes: EtapeGuide[];
  } | null;
};

export type Savoir = { type: "conseil" | "erreur" | "arnaque"; texte: string; livre: string; projets: string[] };

export type Sommaire = { parcours: number; etapes: number; installation: number; portails: number; incertains: number; conseils: number; erreurs: number };

export type GroupeWhatsApp = {
  /** Vrai quand la personne a payé la formule Complet (ou l'a reçue par le parrainage) : le lien lui est donné. */
  ouvert: boolean;
  /** Vrai quand Frank a déjà collé le lien du groupe dans les réglages. */
  existe: boolean;
  /** Seulement après paiement, et seulement un vrai lien d'invitation WhatsApp. */
  lien: string | null;
  /** Pour l'administrateur : le nom du réglage où coller le lien. */
  reglage: string | null;
};

export type Guide = {
  ouvert: boolean;
  /** Télécharger (PDF), copier, imprimer : seulement après paiement. Pendant l'essai, le guide se lit sur l'écran. */
  telechargement: boolean;
  groupe: GroupeWhatsApp;
  parrainageSeuil: number;
  acces: "ESSAI" | "ACTIF" | "EXPIRE";
  formule: FormuleComplete | null;
  destination: { code: string; nom: string; devise: string; verifieLe: string | null };
  depart: string;
  maDestination: boolean;
  monProjet: Projet | null;
  parcours: ParcoursGuide[];
  vol: { depuis: string; min: number | null; max: number | null; devise: string; note: string; source: string; compagnies: string[] } | null;
  installation: { titre: string; texte: string; source: string }[];
  cv: { format: string; regles: string[]; source: string } | null;
  portails: { nom: string; url: string; note: string }[];
  incertains: string[];
  savoir: Savoir[];
  sommaire: Sommaire;
};

export type CarteGuide = { code: string; nom: string; verifieLe: string | null; parcours: number; etapes: number; conseils: number };
export type ListeGuides = { ouvert: boolean; acces: Guide["acces"]; maDestination: string | null; formule: FormuleComplete | null; destinations: CarteGuide[] };

// ---------------------------------------------------------------- Lecture
export function versMontant(v: unknown): Montant | null {
  const m = objet(v);
  if (!m || !texte(m.devise)) return null;
  return {
    montant: nombre(m.montant),
    devise: texte(m.devise),
    detail: texte(m.detail) || undefined,
    source: texte(m.source) || undefined,
    libelle: texte(m.libelle) || undefined,
    unite: m.unite === "jour" || m.unite === "mois" ? m.unite : undefined,
    nonExige: m.non_exige === true ? true : undefined,
    sansMontantFixe: m.sans_montant_fixe === true ? true : undefined,
    dureeDefaut: nombre(m.duree_defaut) ?? undefined,
    dureeMax: nombre(m.duree_max) ?? undefined,
  };
}

function versDelai(v: unknown): Delai | null {
  const d = objet(v);
  if (!d) return null;
  return { officiel: nombre(d.officiel), terrain: nombre(d.terrain), detail: texte(d.detail) || undefined, source: texte(d.source) || undefined };
}

const acces = (v: unknown): Guide["acces"] => (v === "ACTIF" || v === "ESSAI" ? v : "EXPIRE");
const projet = (v: unknown): Projet | null => (PROJETS_CONNUS.includes(v as Projet) ? (v as Projet) : null);

function versFormule(v: unknown): FormuleComplete | null {
  const f = objet(v);
  return f && texte(f.code) ? { code: texte(f.code), nom: texte(f.nom), prix: nombre(f.prix), jours: nombre(f.jours) } : null;
}

function versParcours(p: Ligne, ouvert: boolean): ParcoursGuide | null {
  const code = projet(p.projet);
  if (!code) return null;
  return {
    projet: code,
    nomVisa: texte(p.nomVisa),
    resume: texte(p.resume),
    departExact: p.departExact !== false,
    nbEtapes: nombre(p.nbEtapes) ?? 0,
    detail:
      ouvert && Array.isArray(p.etapes)
        ? {
            conditions: textes(p.conditions),
            preuveFonds: versMontant(p.preuveFonds),
            fraisVisa: versMontant(p.fraisVisa),
            autresFrais: liste(p.autresFrais).map(versMontant).filter((m): m is Montant => m !== null),
            delai: versDelai(p.delai),
            testLangue: texte(p.testLangue),
            motifsRefus: textes(p.motifsRefus),
            conseils: lignes(p.conseils).map((c) => ({ texte: texte(c.texte), source: texte(c.source) })).filter((c) => c.texte),
            arnaques: textes(p.arnaques),
            sources: textes(p.sources),
            verifieLe: texte(p.verifieLe) || null,
            etapes: lignes(p.etapes)
              .map((e) => ({ ordre: nombre(e.ordre) ?? 0, titre: texte(e.titre), description: texte(e.description), documents: textes(e.documents), ou: texte(e.ou), cout: versMontant(e.cout) }))
              .filter((e) => e.titre)
              .sort((a, b) => a.ordre - b.ordre),
          }
        : null,
  };
}

export function versGuide(v: unknown): Guide | null {
  const g = objet(v);
  const d = objet(g?.destination);
  if (!g || !d || !texte(d.code)) return null;
  const ouvert = g.ouvert === true;
  const s = objet(g.sommaire) ?? {};
  const vol = objet(g.vol);
  const cv = objet(g.cv);
  const groupe = objet(g.groupe) ?? {};
  const lien = texte(groupe.lien);
  return {
    ouvert,
    telechargement: g.telechargement === true,
    groupe: {
      ouvert: groupe.ouvert === true,
      existe: groupe.existe === true,
      lien: groupe.ouvert === true && estLienWhatsApp(lien) ? lien : null,
      reglage: texte(groupe.reglage) || null,
    },
    parrainageSeuil: nombre(g.parrainageSeuil) ?? 50,
    acces: acces(g.acces),
    formule: versFormule(g.formule),
    destination: { code: texte(d.code), nom: texte(d.nom), devise: texte(d.devise), verifieLe: texte(d.verifieLe) || null },
    depart: texte(g.depart) || "CM",
    maDestination: g.maDestination === true,
    monProjet: projet(g.monProjet),
    parcours: lignes(g.parcours)
      .map((p) => versParcours(p, ouvert))
      .filter((p): p is ParcoursGuide => p !== null)
      .sort((a, b) => PROJETS_CONNUS.indexOf(a.projet) - PROJETS_CONNUS.indexOf(b.projet)),
    vol: vol && texte(vol.devise) ? { depuis: texte(vol.depuis), min: nombre(vol.min), max: nombre(vol.max), devise: texte(vol.devise), note: texte(vol.note), source: texte(vol.source), compagnies: textes(vol.compagnies) } : null,
    installation: ouvert ? lignes(g.installation).map((i) => ({ titre: texte(i.titre), texte: texte(i.texte), source: texte(i.source) })).filter((i) => i.texte) : [],
    cv: ouvert && cv && texte(cv.format) ? { format: texte(cv.format), regles: textes(cv.regles), source: texte(cv.source) } : null,
    portails: ouvert ? lignes(g.portails).map((p) => ({ nom: texte(p.nom), url: texte(p.url), note: texte(p.note) })).filter((p) => p.nom && /^https:\/\//.test(p.url)) : [],
    incertains: ouvert ? textes(g.incertains) : [],
    savoir: ouvert
      ? lignes(g.savoir)
          .map((x) => ({ type: x.type === "erreur" || x.type === "arnaque" ? x.type : "conseil", texte: texte(x.texte), livre: texte(x.livre), projets: textes(x.projets) }) as Savoir)
          .filter((x) => x.texte)
      : [],
    sommaire: {
      parcours: nombre(s.parcours) ?? 0,
      etapes: nombre(s.etapes) ?? 0,
      installation: nombre(s.installation) ?? 0,
      portails: nombre(s.portails) ?? 0,
      incertains: nombre(s.incertains) ?? 0,
      conseils: nombre(s.conseils) ?? 0,
      erreurs: nombre(s.erreurs) ?? 0,
    },
  };
}

export function versListe(v: unknown): ListeGuides | null {
  const g = objet(v);
  if (!g) return null;
  return {
    ouvert: g.ouvert === true,
    acces: acces(g.acces),
    maDestination: texte(g.maDestination) || null,
    formule: versFormule(g.formule),
    destinations: lignes(g.destinations)
      .map((d) => ({ code: texte(d.code), nom: texte(d.nom), verifieLe: texte(d.verifieLe) || null, parcours: nombre(d.parcours) ?? 0, etapes: nombre(d.etapes) ?? 0, conseils: nombre(d.conseils) ?? 0 }))
      .filter((d) => d.code),
  };
}

export async function lireGuides(): Promise<ListeGuides | null> {
  const { supabase } = await import("../supabase");
  const base = await supabase();
  const { data, error } = await base.rpc("tv_guides");
  if (error) throw error;
  return versListe(data);
}

export async function lireGuide(code: string): Promise<Guide | null> {
  const { supabase } = await import("../supabase");
  const base = await supabase();
  const { data, error } = await base.rpc("tv_guide", { p_destination: code });
  if (error) throw error;
  return versGuide(data);
}

/** Seul un lien d'invitation de groupe WhatsApp est accepté (rien d'autre ne s'ouvre depuis le guide). */
export function estLienWhatsApp(url: string): boolean {
  return /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{8,40}(\?[A-Za-z0-9_=&-]{0,60})?$/.test(url.trim());
}

/** Le numéro en filigrane, à moitié caché : « +237 6•• ••• •56 ». */
export function numeroMasque(telephone: string): string {
  const chiffres = telephone.replace(/[^0-9+]/g, "");
  if (chiffres.length < 8) return "";
  return `${chiffres.slice(0, 4)} ${chiffres.slice(4, 5)}•• ••• •${chiffres.slice(-2)}`;
}

// ---------------------------------------------------------------- Adresses et mots
function nomCourt(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** /guide/allemagne, /guide/royaume-uni… */
export function adresseGuide(code: string): string {
  const d = DESTINATIONS.find((x) => x.code === code);
  return d ? nomCourt(d.nom) : code.toLowerCase();
}

export function codeDepuisAdresse(adresse: string): string | null {
  return DESTINATIONS.find((d) => nomCourt(d.nom) === adresse || d.code.toLowerCase() === adresse)?.code ?? null;
}

/** « de l'Allemagne », « du Canada »… */
export const DU_PAYS: Record<string, string> = { CA: "du Canada", DE: "de l'Allemagne", FR: "de la France", BE: "de la Belgique", LU: "du Luxembourg", IT: "de l'Italie", GB: "du Royaume-Uni", AU: "de l'Australie", TR: "de la Turquie", CN: "de la Chine", PT: "du Portugal", ES: "de l'Espagne", CH: "de la Suisse", NL: "des Pays-Bas", PL: "de la Pologne", IE: "de l'Irlande", RU: "de la Russie", MA: "du Maroc", AE: "des Émirats arabes unis", JP: "du Japon" };
/** « en Allemagne », « au Canada »… */
export const AU_PAYS: Record<string, string> = { CA: "au Canada", DE: "en Allemagne", FR: "en France", BE: "en Belgique", LU: "au Luxembourg", IT: "en Italie", GB: "au Royaume-Uni", AU: "en Australie", TR: "en Turquie", CN: "en Chine", PT: "au Portugal", ES: "en Espagne", CH: "en Suisse", NL: "aux Pays-Bas", PL: "en Pologne", IE: "en Irlande", RU: "en Russie", MA: "au Maroc", AE: "aux Émirats arabes unis", JP: "au Japon" };

export function duPays(code: string, nom: string): string {
  return DU_PAYS[code] ?? `de ${nom}`;
}

export function auPays(code: string, nom: string): string {
  return AU_PAYS[code] ?? `en ${nom}`;
}

export function nomProjet(p: Projet): string {
  return PROJETS.find((x) => x.code === p)?.nom ?? p;
}

/** « 90 jours » devient « environ 3 mois » : un délai se lit mieux en semaines ou en mois. */
export function dureeEnClair(jours: number | null | undefined): string {
  if (jours === null || jours === undefined || !Number.isFinite(jours) || jours <= 0) return "non publié";
  if (jours < 14) return `${Math.round(jours)} jour${Math.round(jours) > 1 ? "s" : ""}`;
  if (jours < 60) return `environ ${Math.round(jours / 7)} semaines`;
  const mois = Math.round(jours / 30);
  return mois >= 12 && mois % 12 === 0 ? `environ ${mois / 12} an${mois > 12 ? "s" : ""}` : `environ ${mois} mois`;
}

/** Nom court d'un site pour un lien de source : « www.make-it-in-germany.com » devient « make-it-in-germany.com ». */
export function nomDeSite(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Toutes les sources du guide, sans doublon, dans l'ordre où elles apparaissent. */
export function toutesLesSources(g: Guide): string[] {
  const vues = new Set<string>();
  const ajouter = (u: string | undefined) => {
    if (u && /^https:\/\//.test(u)) vues.add(u);
  };
  for (const p of g.parcours) {
    if (!p.detail) continue;
    p.detail.sources.forEach(ajouter);
    [p.detail.preuveFonds, p.detail.fraisVisa, ...p.detail.autresFrais].forEach((m) => ajouter(m?.source));
    ajouter(p.detail.delai?.source);
    p.detail.conseils.forEach((c) => ajouter(c.source));
    p.detail.etapes.forEach((e) => ajouter(e.cout?.source));
  }
  g.installation.forEach((i) => ajouter(i.source));
  ajouter(g.cv?.source);
  g.portails.forEach((p) => ajouter(p.url));
  ajouter(g.vol?.source);
  return [...vues];
}

/** Les arnaques des quatre parcours, sans doublon. */
export function toutesLesArnaques(g: Guide): string[] {
  return [...new Set(g.parcours.flatMap((p) => p.detail?.arnaques ?? []))];
}

/** Les conseils tirés des livres de Frank, rangés par livre. */
export function conseilsParLivre(g: Guide): { livre: string; conseils: Savoir[] }[] {
  const parLivre = new Map<string, Savoir[]>();
  for (const s of g.savoir.filter((x) => x.type === "conseil")) {
    const cle = s.livre || "Les livres de Frank Simo";
    parLivre.set(cle, [...(parLivre.get(cle) ?? []), s]);
  }
  return [...parLivre.entries()].map(([livre, conseils]) => ({ livre, conseils }));
}

// ---------------------------------------------------------------- Chapitres
export type Chapitre = { id: string; titre: string; /** Ce que le chapitre contient, en clair : « 29 étapes détaillées ». */ contenu: string; libre: boolean };

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** Les chapitres du guide, dans l'ordre d'un départ. Le premier est toujours libre ; les autres, seulement guide ouvert. */
export function chapitres(g: Guide): Chapitre[] {
  const s = g.sommaire;
  const ou = auPays(g.destination.code, g.destination.nom);
  const liste: Chapitre[] = [
    { id: "essentiel", titre: "L'essentiel", contenu: `${pluriel(s.parcours, "parcours", "parcours")} et le billet d'avion`, libre: true },
    { id: "depart", titre: "Avant le départ : votre visa", contenu: `${pluriel(s.etapes, "étape détaillée", "étapes détaillées")}, le budget et les délais`, libre: false },
    { id: "arrivee", titre: `À l'arrivée : s'installer ${ou}`, contenu: pluriel(s.installation, "démarche des premières semaines", "démarches des premières semaines"), libre: false },
    { id: "travail", titre: "Trouver du travail", contenu: `le CV à la forme du pays et ${pluriel(s.portails, "site d'emploi", "sites d'emploi")}`, libre: false },
    { id: "pieges", titre: "Erreurs et arnaques à éviter", contenu: `les motifs de refus, les arnaques${s.erreurs ? ` et ${pluriel(s.erreurs, "erreur relevée", "erreurs relevées")} dans les livres de Frank` : ""}`, libre: false },
  ];
  if (s.conseils > 0) liste.push({ id: "conseils", titre: "Les conseils de Frank Simo", contenu: pluriel(s.conseils, "conseil tiré de ses livres", "conseils tirés de ses livres"), libre: false });
  liste.push({ id: "verifier", titre: "À vérifier avant de partir", contenu: `${pluriel(s.incertains, "point encore incertain", "points encore incertains")} et toutes les sources officielles`, libre: false });
  return liste.map((c) => ({ ...c, libre: c.libre || g.ouvert }));
}

/** Le parcours affiché d'abord : celui du projet de la personne si c'est sa destination, sinon le premier. */
export function parcoursParDefaut(g: Guide): Projet | null {
  if (g.monProjet && g.parcours.some((p) => p.projet === g.monProjet)) return g.monProjet;
  return g.parcours[0]?.projet ?? null;
}
