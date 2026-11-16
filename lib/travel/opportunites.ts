// « En attendant les offres » : ce que la personne peut faire dans son pays (formations, bourses, programmes
// d'emploi des jeunes, stages, concours, création d'activité), avec NOS formations (Frank Simo) toujours en premier.
// Les données viennent de la base (tv_opportunites_pour_moi, migration 020) ; ce fichier les lit et les met en mots.

import { paysDepart } from "./pays";

export type TypeOpportunite = "formation" | "bourse" | "emploi" | "stage" | "concours" | "entrepreneuriat";
export type EtatOpportunite = "ouvert" | "permanent" | "recurrent";

/** Une de nos formations : l'atelier Smart Gain IA, une formation en présentiel, ou une ligne ajoutée dans l'admin. */
export type NotreFormation = {
  genre: "atelier" | "presentiel" | "autre";
  titre: string;
  nomCourt: string;
  debut: string | null;
  jours: number;
  duree: string;
  prixFcfa: number | null;
  places: number | null;
  gratuit: boolean | null;
  lieu: string;
  texte: string;
  periode: string;
  dateLimite: string | null;
  url: string;
  image: string | null;
};

export type Opportunite = {
  id: string;
  local: boolean;
  type: TypeOpportunite;
  titre: string;
  organisme: string;
  texte: string;
  public: string;
  gratuit: boolean | null;
  lieu: string;
  etat: EtatOpportunite;
  periode: string;
  dateLimite: string | null;
  url: string;
  source: string;
  verifieLe: string | null;
};

export type MesOpportunites = {
  profil: boolean;
  pays: string | null;
  ville: string | null;
  nous: NotreFormation[];
  opportunites: Opportunite[];
  verifieLe: string | null;
};

export const TYPES: { code: TypeOpportunite; nom: string; pluriel: string }[] = [
  { code: "formation", nom: "Formation", pluriel: "Formations" },
  { code: "bourse", nom: "Bourse", pluriel: "Bourses" },
  { code: "emploi", nom: "Emploi des jeunes", pluriel: "Emploi des jeunes" },
  { code: "stage", nom: "Stage", pluriel: "Stages" },
  { code: "concours", nom: "Concours", pluriel: "Concours" },
  { code: "entrepreneuriat", nom: "Créer son activité", pluriel: "Créer son activité" },
];

export const ETATS: Record<EtatOpportunite, string> = {
  ouvert: "Inscriptions ouvertes",
  permanent: "Toute l'année",
  recurrent: "Revient chaque année",
};

/** « au Cameroun », « en Côte d'Ivoire »… */
const DANS: Record<string, string> = {
  CM: "au Cameroun",
  CI: "en Côte d'Ivoire",
  SN: "au Sénégal",
  CD: "en RD Congo",
  BJ: "au Bénin",
  TG: "au Togo",
  ML: "au Mali",
  BF: "au Burkina Faso",
  GN: "en Guinée",
  GA: "au Gabon",
  CG: "au Congo",
  TD: "au Tchad",
  NE: "au Niger",
  CF: "en Centrafrique",
};

export function dansLePays(code: string | null | undefined): string {
  if (!code) return "dans votre pays";
  return DANS[code] ?? (paysDepart(code)?.nom ? `au pays (${paysDepart(code)?.nom})` : "dans votre pays");
}

export function nomType(code: string): string {
  return TYPES.find((t) => t.code === code)?.nom ?? "Opportunité";
}

type Ligne = Record<string, unknown>;
const texte = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const lien = (v: unknown): string => (typeof v === "string" && /^https:\/\/[^\s<>"']+$/i.test(v.trim()) ? v.trim() : "");
const liste = (v: unknown): Ligne[] => (Array.isArray(v) ? v.filter((x): x is Ligne => Boolean(x) && typeof x === "object") : []);
const jour = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const booleen = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);

export function notreFormation(l: Ligne): NotreFormation | null {
  const url = lien(l.url);
  const titre = texte(l.titre);
  if (!url || !titre) return null;
  const genre = l.genre === "atelier" || l.genre === "presentiel" ? l.genre : "autre";
  return {
    genre,
    titre,
    nomCourt: texte(l.nomCourt) || titre,
    debut: texte(l.debut) || null,
    jours: Math.max(1, nombre(l.jours) ?? 1),
    duree: texte(l.duree),
    prixFcfa: nombre(l.prixFcfa),
    places: nombre(l.places),
    gratuit: booleen(l.gratuit),
    lieu: texte(l.lieu),
    texte: texte(l.texte),
    periode: texte(l.periode),
    dateLimite: jour(l.dateLimite),
    url,
    image: lien(l.image) || null,
  };
}

export function opportunite(l: Ligne): Opportunite | null {
  const url = lien(l.url);
  const titre = texte(l.titre);
  const type = TYPES.some((t) => t.code === l.type) ? (l.type as TypeOpportunite) : null;
  if (!url || !titre || !type) return null;
  const etat = l.etat === "ouvert" || l.etat === "permanent" ? l.etat : "recurrent";
  return {
    id: texte(l.id) || url,
    local: l.local === true,
    type,
    titre,
    organisme: texte(l.organisme),
    texte: texte(l.texte),
    public: texte(l.public),
    gratuit: booleen(l.gratuit),
    lieu: texte(l.lieu),
    etat,
    periode: texte(l.periode),
    dateLimite: jour(l.dateLimite),
    url,
    source: lien(l.source),
    verifieLe: jour(l.verifieLe),
  };
}

export function lireReponse(data: unknown): MesOpportunites {
  const d = (data && typeof data === "object" ? data : {}) as Ligne;
  return {
    profil: d.profil === true,
    pays: texte(d.pays) || null,
    ville: texte(d.ville) || null,
    nous: liste(d.nous).map(notreFormation).filter((x): x is NotreFormation => x !== null),
    opportunites: liste(d.opportunites).map(opportunite).filter((x): x is Opportunite => x !== null),
    verifieLe: jour(d.verifieLe),
  };
}

export async function lireOpportunites(): Promise<MesOpportunites> {
  const { supabase } = await import("../supabase");
  const base = await supabase();
  const { data, error } = await base.rpc("tv_opportunites_pour_moi");
  if (error) throw error;
  return lireReponse(data);
}

// ---------------------------------------------------------------- Mise en mots (heure de Douala)
const FUSEAU = "Africa/Douala";

function date(iso: string | null): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** « 19 h », « 17 h 30 » (heure de Douala). */
export function heure(iso: string | null): string {
  const d = date(iso);
  if (!d) return "";
  const t = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU });
  const [h, m] = t.split(":");
  return `${Number(h)} h${m && m !== "00" ? ` ${m}` : ""}`;
}

/** « mercredi 18 novembre 2026 » */
export function jourLong(iso: string | null): string {
  const d = date(iso);
  return d ? d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU }) : "";
}

/** Plusieurs soirées : « du vendredi 18 au dimanche 20 décembre 2026 ». */
export function plage(iso: string | null, jours: number): string {
  const d = date(iso);
  if (!d) return "";
  if (jours <= 1) return `le ${jourLong(iso)}`;
  const fin = new Date(d.getTime() + (jours - 1) * 86400000);
  const opt = (avecMois: boolean): Intl.DateTimeFormatOptions => ({ weekday: "long", day: "numeric", ...(avecMois ? { month: "long" } : {}), timeZone: FUSEAU });
  const memeMois = d.toLocaleDateString("fr-FR", { month: "long", timeZone: FUSEAU }) === fin.toLocaleDateString("fr-FR", { month: "long", timeZone: FUSEAU });
  const annee = fin.toLocaleDateString("fr-FR", { year: "numeric", timeZone: FUSEAU });
  return `du ${d.toLocaleDateString("fr-FR", opt(!memeMois))} au ${fin.toLocaleDateString("fr-FR", opt(true))} ${annee}`;
}

/** « 37 000 FCFA » (espaces insécables remplacés par des espaces simples pour la lecture et les essais). */
export function prix(fcfa: number | null): string {
  if (fcfa === null) return "";
  if (fcfa === 0) return "Gratuit";
  return `${fcfa.toLocaleString("fr-FR").replace(/[  ]/g, " ")} FCFA`;
}

/** « 12/12/2026 » à partir de « 2026-12-12 ». */
export function dateCourte(iso: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** La ligne « quand » d'une de nos formations. */
export function quand(f: NotreFormation): string {
  if (f.genre === "atelier") {
    const p = plage(f.debut, f.jours);
    const h = heure(f.debut);
    return p ? `${p.charAt(0).toUpperCase()}${p.slice(1)}${h ? `, ${f.jours > 1 ? "chaque soir " : ""}à ${h} (heure de Douala)` : ""}` : "";
  }
  if (f.genre === "presentiel") {
    const j = jourLong(f.debut);
    const h = heure(f.debut);
    return j ? `Début le ${j}${h ? ` à ${h}` : ""}` : "";
  }
  if (f.dateLimite) return `Inscription jusqu'au ${dateCourte(f.dateLimite)}`;
  return f.periode;
}

/** Combien d'opportunités par type (pour les filtres). */
export function compterParType(liste: Opportunite[]): Record<TypeOpportunite, number> {
  const n = Object.fromEntries(TYPES.map((t) => [t.code, 0])) as Record<TypeOpportunite, number>;
  for (const o of liste) n[o.type] += 1;
  return n;
}
