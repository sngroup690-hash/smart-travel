// « Où aller sans visa ? » et « Voyager dans le pays » : lecture des tables tv_visa_* et tv_transport_* (clé publique).
// Règles d'honnêteté : un chiffre n'est affiché qu'avec sa source et sa date ; ce qui n'est pas publié est écrit
// « non affiché, appeler » avec le numéro ; une règle non vérifiée sur une source officielle est marquée « à confirmer ».

import { continentDe, nomPays, type Continent } from "./continents";

export type Regime = "libre" | "arrivee" | "evisa" | "ave" | "obligatoire";

export const REGIMES: { code: Regime; nom: string; court: string; explication: string; couleur: string }[] = [
  { code: "libre", nom: "Sans visa", court: "Sans visa", explication: "Vous montrez votre passeport (ou votre carte d'identité quand c'est indiqué) et vous entrez.", couleur: "#2bd47d" },
  { code: "arrivee", nom: "Visa à l'arrivée", court: "À l'arrivée", explication: "Le visa se prend à l'aéroport ou à la frontière, en arrivant. Prévoyez les frais.", couleur: "#FFD400" },
  { code: "evisa", nom: "Visa en ligne (e-visa)", court: "E-visa", explication: "Vous le demandez sur Internet avant de partir, sur le site officiel du pays.", couleur: "#5cc8ff" },
  { code: "ave", nom: "Autorisation électronique", court: "Autorisation", explication: "Une autorisation de voyage à remplir en ligne avant le départ (plus simple qu'un visa).", couleur: "#b48cff" },
  { code: "obligatoire", nom: "Visa obligatoire", court: "Visa obligatoire", explication: "Il faut demander un visa à l'ambassade avant de partir.", couleur: "#ff7a6b" },
];

export const nomRegime = (r: Regime) => REGIMES.find((x) => x.code === r)?.nom ?? r;

export type RegleVisa = {
  depart: string;
  arrivee: string;
  nom: string;
  continent: Continent;
  regime: Regime;
  dureeJours: number | null;
  fraisTexte: string | null;
  papiers: string | null;
  portailUrl: string | null;
  note: string | null;
  sourceNom: string;
  sourceUrl: string;
  officiel: boolean;
  verifieLe: string;
  aReverifier: boolean;
};

export type ContactVisa = {
  id: string;
  arrivee: string;
  depart: string | null;
  type: "ambassade" | "immigration" | "evisa" | "tourisme" | "agence";
  nom: string;
  ville: string | null;
  adresse: string | null;
  telephone: string | null;
  whatsapp: string | null;
  site: string | null;
  fraisTexte: string | null;
  note: string | null;
  sourceUrl: string;
  verifieLe: string;
};

export type Mode = "bus" | "train" | "avion" | "bateau";
export const MODES: { code: Mode; nom: string; emoji: string }[] = [
  { code: "bus", nom: "Car / bus", emoji: "🚌" },
  { code: "train", nom: "Train", emoji: "🚆" },
  { code: "avion", nom: "Avion", emoji: "✈️" },
  { code: "bateau", nom: "Bateau", emoji: "⛴️" },
];

export type Operateur = { id: string; pays: string; nom: string; mode: Mode; site: string | null; telephone: string | null; whatsapp: string | null; note: string | null; sourceUrl: string; verifieLe: string; partenaire: boolean; reductionFcfa: number };
export type Lieu = { id: string; pays: string; operateurId: string | null; type: "gare" | "agence" | "aeroport" | "port"; ville: string; nom: string; adresse: string | null; telephone: string | null; sourceUrl: string; verifieLe: string };
export type LigneTransport = {
  id: string;
  pays: string;
  operateurId: string | null;
  mode: Mode;
  compagnies: string | null;
  de: string;
  vers: string;
  duree: string | null;
  horaires: string | null;
  tarifMin: number | null;
  tarifMax: number | null;
  devise: string | null;
  tarifTexte: string | null;
  tarifDate: string | null;
  sourceUrl: string;
  verifieLe: string;
};

export type Transports = { operateurs: Operateur[]; lieux: Lieu[]; lignes: LigneTransport[] };

// ---------------------------------------------------------------- Nettoyage de ce qui vient de la base
type L = Record<string, unknown>;
const t = (v: unknown, max = 600): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const url = (v: unknown): string | null => {
  const s = t(v, 500);
  return s && /^https?:\/\/[^\s<>"']+$/i.test(s) ? s : null;
};
const REG = REGIMES.map((r) => r.code) as string[];
const MOD = MODES.map((m) => m.code) as string[];

export function lireRegle(x: L): RegleVisa | null {
  const depart = t(x.depart, 2);
  const arrivee = t(x.arrivee, 2);
  const sourceUrl = url(x.source_url);
  if (!depart || !arrivee || !REG.includes(String(x.regime)) || !sourceUrl) return null;
  return {
    depart,
    arrivee,
    nom: nomPays(arrivee),
    continent: continentDe(arrivee),
    regime: x.regime as Regime,
    dureeJours: n(x.duree_jours),
    fraisTexte: t(x.frais_texte, 200),
    papiers: t(x.papiers, 300),
    portailUrl: url(x.portail_url),
    note: t(x.note, 600),
    sourceNom: t(x.source_nom, 200) ?? "Source",
    sourceUrl,
    officiel: x.officiel === true,
    verifieLe: t(x.verifie_le, 10) ?? "",
    aReverifier: x.a_reverifier === true,
  };
}

export function lireContact(x: L): ContactVisa | null {
  const nom = t(x.nom, 160);
  const sourceUrl = url(x.source_url);
  if (!nom || !sourceUrl) return null;
  return {
    id: String(x.id),
    arrivee: t(x.arrivee, 2) ?? "",
    depart: t(x.depart, 2),
    type: (["ambassade", "immigration", "evisa", "tourisme", "agence"].includes(String(x.type)) ? x.type : "agence") as ContactVisa["type"],
    nom,
    ville: t(x.ville, 80),
    adresse: t(x.adresse, 300),
    telephone: t(x.telephone, 40),
    whatsapp: t(x.whatsapp, 40),
    site: url(x.site),
    fraisTexte: t(x.frais_texte, 400),
    note: t(x.note, 500),
    sourceUrl,
    verifieLe: t(x.verifie_le, 10) ?? "",
  };
}

export function lireOperateur(x: L): Operateur | null {
  const nom = t(x.nom, 120);
  const sourceUrl = url(x.source_url);
  if (!nom || !sourceUrl || !MOD.includes(String(x.mode))) return null;
  return { id: String(x.id), pays: t(x.pays, 2) ?? "", nom, mode: x.mode as Mode, site: url(x.site), telephone: t(x.telephone, 60), whatsapp: t(x.whatsapp, 40), note: t(x.note, 400), sourceUrl, verifieLe: t(x.verifie_le, 10) ?? "", partenaire: x.partenaire === true, reductionFcfa: Math.max(0, n(x.reduction_fcfa) ?? 0) };
}

export function lireLieu(x: L): Lieu | null {
  const nom = t(x.nom, 160);
  const ville = t(x.ville, 80);
  const sourceUrl = url(x.source_url);
  if (!nom || !ville || !sourceUrl) return null;
  return {
    id: String(x.id),
    pays: t(x.pays, 2) ?? "",
    operateurId: t(x.operateur_id, 40),
    type: (["gare", "agence", "aeroport", "port"].includes(String(x.type)) ? x.type : "agence") as Lieu["type"],
    ville,
    nom,
    adresse: t(x.adresse, 300),
    telephone: t(x.telephone, 60),
    sourceUrl,
    verifieLe: t(x.verifie_le, 10) ?? "",
  };
}

export function lireLigne(x: L): LigneTransport | null {
  const de = t(x.de, 80);
  const vers = t(x.vers, 80);
  const sourceUrl = url(x.source_url);
  if (!de || !vers || !sourceUrl || !MOD.includes(String(x.mode))) return null;
  return {
    id: String(x.id),
    pays: t(x.pays, 2) ?? "",
    operateurId: t(x.operateur_id, 40),
    mode: x.mode as Mode,
    compagnies: t(x.compagnies, 160),
    de,
    vers,
    duree: t(x.duree, 60),
    horaires: t(x.horaires, 300),
    tarifMin: n(x.tarif_min),
    tarifMax: n(x.tarif_max),
    devise: t(x.devise, 3),
    tarifTexte: t(x.tarif_texte, 300),
    tarifDate: t(x.tarif_date, 10),
    sourceUrl,
    verifieLe: t(x.verifie_le, 10) ?? "",
  };
}

// ---------------------------------------------------------------- Petits outils d'affichage
/** « 18/11/2026 » à partir de « 2026-11-18 ». */
export function dateFr(iso: string | null): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(iso);
  if (!m) return iso;
  return m[3] ? `${m[3]}/${m[2]}/${m[1]}` : `${m[2]}/${m[1]}`;
}

/** Lien d'appel : seulement les chiffres et le « + ». */
export function lienAppel(tel: string): string {
  return `tel:${tel.replace(/[^\d+]/g, "")}`;
}

/** Lien WhatsApp (wa.me) à partir d'un numéro international. */
export function lienWhatsApp(tel: string, message?: string): string | null {
  const chiffres = tel.replace(/\D/g, "");
  if (chiffres.length < 8) return null;
  return `https://wa.me/${chiffres}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

/** Premier numéro d'une liste « +237 … / +237 … ». */
export function premierNumero(tel: string | null): string | null {
  if (!tel) return null;
  const m = tel.match(/\+?\d[\d\s.-]{6,}\d/);
  return m ? m[0].trim() : null;
}

export function formatTarif(l: LigneTransport): string | null {
  const f = (v: number) => new Intl.NumberFormat("fr-FR").format(v);
  const dev = l.devise === "XAF" || l.devise === "XOF" ? "F CFA" : (l.devise ?? "");
  if (l.tarifMin !== null && l.tarifMax !== null && l.tarifMax !== l.tarifMin) return `${f(l.tarifMin)} à ${f(l.tarifMax)} ${dev}`.trim();
  if (l.tarifMin !== null) return `${f(l.tarifMin)} ${dev}`.trim();
  return l.tarifTexte;
}

/** Comparer des noms de villes sans les accents ni les majuscules. */
export function simple(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Lien pour voir le prix du jour d'un vol (Google Vols), sans rien inventer. */
export function lienPrixVol(villeDepart: string, paysArrivee: string): string {
  return `https://www.google.com/travel/flights?hl=fr&q=${encodeURIComponent(`Vols de ${villeDepart} vers ${nomPays(paysArrivee)}`)}`;
}

// ---------------------------------------------------------------- Lecture sur le serveur
const URL_BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const CLE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const FRAICHEUR_VOYAGE = 3600;
/** À augmenter après chaque chargement de données : Vercel garde ses lectures d'une mise en ligne à l'autre. */
const VERSION_DONNEES = "2026-11-19-d";

async function lireTable(table: string, filtre: string): Promise<L[]> {
  if (!URL_BASE || !CLE) return [];
  try {
    const r = await fetch(`${URL_BASE}/rest/v1/${table}?${filtre}`, {
      headers: { apikey: CLE, Authorization: `Bearer ${CLE}`, Range: "0-1999", "X-Version-Donnees": VERSION_DONNEES },
      next: { revalidate: FRAICHEUR_VOYAGE },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return [];
    const j = (await r.json()) as unknown;
    return Array.isArray(j) ? (j as L[]) : [];
  } catch {
    return [];
  }
}

const garder = <T>(v: T | null): v is T => v !== null;

export async function lireReglesDepuis(depart: string): Promise<RegleVisa[]> {
  if (!/^[A-Z]{2}$/.test(depart)) return [];
  const lignes = await lireTable("tv_visa_regles", `select=*&depart=eq.${depart}&order=arrivee`);
  return lignes.map(lireRegle).filter(garder).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

export async function lireRegle1(depart: string, arrivee: string): Promise<RegleVisa | null> {
  if (!/^[A-Z]{2}$/.test(depart) || !/^[A-Z]{2}$/.test(arrivee)) return null;
  const [l] = await lireTable("tv_visa_regles", `select=*&depart=eq.${depart}&arrivee=eq.${arrivee}`);
  return l ? lireRegle(l) : null;
}

export async function lireContactsPour(depart: string, arrivee: string): Promise<ContactVisa[]> {
  if (!/^[A-Z]{2}$/.test(depart) || !/^[A-Z]{2}$/.test(arrivee)) return [];
  // « arrivee » = pays concerné ; « depart » = pays de départ concerné (ambassade dans sa capitale, ou la nôtre là-bas), ou vide.
  const lignes = await lireTable("tv_visa_contacts", `select=*&arrivee=eq.${arrivee}&or=(depart.is.null,depart.eq.${depart})&order=type`);
  return lignes.map(lireContact).filter(garder);
}

/** Les pays qui ont au moins une règle (pays de départ suivis). */
export async function lireDepartsSuivis(): Promise<string[]> {
  const lignes = await lireTable("tv_visa_regles", "select=depart&arrivee=eq.RW");
  return [...new Set(lignes.map((l) => String(l.depart)))];
}

export async function lireTransports(pays?: string): Promise<Transports> {
  const f = pays && /^[A-Z]{2}$/.test(pays) ? `&pays=eq.${pays}` : "";
  const [o, l, g] = await Promise.all([
    lireTable("tv_transport_operateurs", `select=*${f}&order=partenaire.desc,nom`),
    lireTable("tv_transport_lieux", `select=*${f}&order=ville`),
    lireTable("tv_transport_lignes", `select=*${f}&order=de`),
  ]);
  return { operateurs: o.map(lireOperateur).filter(garder), lieux: l.map(lireLieu).filter(garder), lignes: g.map(lireLigne).filter(garder) };
}
