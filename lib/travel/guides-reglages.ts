// Réglages des guides PDF modifiables dans Admin → Guides (table tv_guides).
// Le site garde ses textes par défaut (guides-ebooks.ts) : un champ rempli dans l'admin remplace seulement ce champ.
// La ligne « _commun » porte ce qui vaut pour toutes les pages : textes des boutons d'achat, barre fixe, pixel des guides.

import { GUIDES, type GuideEbook } from "./guides-ebooks";

export type ReglagesGuide = {
  titre?: string;
  sousTitre?: string;
  description?: string;
  prix?: number;
  prixBarre?: number;
  lienAchat?: string;
  badge?: string;
  /** Petite phrase de promotion affichée près du prix (ex. « Offre de lancement »). */
  promo?: string;
  /** Textes des boutons d'achat de ce guide (sinon ceux de « _commun »). */
  boutons?: string[];
  masque?: boolean;
};

export type ReglagesCommuns = {
  boutons?: string[];
  /** Texte du bouton de la barre toujours visible en bas de l'écran. */
  barre?: string;
  /** Identifiant du pixel Meta des guides (chiffres seulement). */
  pixel?: string;
};

export const SLUG_COMMUN = "_commun";

export const BOUTONS_DEFAUT = [
  "Télécharger maintenant",
  "Profiter du guide",
  "Profiter de la promotion",
  "Bénéficier de l'offre",
  "Je veux ce guide",
];

export const BARRE_DEFAUT = "Télécharger maintenant";

type Brut = Record<string, unknown>;

function texte(v: unknown, max = 300): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
}
function nombre(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1_000_000 ? Math.round(v) : undefined;
}
function lien(v: unknown): string | undefined {
  const t = texte(v, 500);
  return t && /^https:\/\/[^\s"'<>]+$/.test(t) ? t : undefined;
}
function textes(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const l = v.map((x) => texte(x, 60)).filter((x): x is string => !!x).slice(0, 10);
  return l.length ? l : undefined;
}

export function lireGuide(b: unknown): ReglagesGuide {
  const o = (b && typeof b === "object" ? b : {}) as Brut;
  return {
    titre: texte(o.titre, 160),
    sousTitre: texte(o.sousTitre, 80),
    description: texte(o.description, 600),
    prix: nombre(o.prix),
    prixBarre: nombre(o.prixBarre),
    lienAchat: lien(o.lienAchat),
    badge: texte(o.badge, 40),
    promo: texte(o.promo, 120),
    boutons: textes(o.boutons),
    masque: o.masque === true ? true : undefined,
  };
}

export function lireCommuns(b: unknown): ReglagesCommuns {
  const o = (b && typeof b === "object" ? b : {}) as Brut;
  const pixel = texte(o.pixel, 30);
  return { boutons: textes(o.boutons), barre: texte(o.barre, 40), pixel: pixel && /^\d{6,20}$/.test(pixel) ? pixel : undefined };
}

/** Le guide avec les champs remplis dans l'admin. */
export function appliquer(g: GuideEbook, r: ReglagesGuide): GuideEbook & { promo?: string; boutons?: string[]; masque?: boolean } {
  return {
    ...g,
    titre: r.titre ?? g.titre,
    sousTitre: r.sousTitre ?? g.sousTitre,
    description: r.description ?? g.description,
    prix: r.prix ?? g.prix,
    prixBarre: r.prixBarre ?? g.prixBarre,
    lienAchat: r.lienAchat ?? g.lienAchat,
    badge: r.badge ?? g.badge,
    promo: r.promo,
    boutons: r.boutons,
    masque: r.masque,
  };
}

export type GuideAffiche = ReturnType<typeof appliquer>;

// ---------------------------------------------------------------- Lecture sur le serveur (pages publiques)
const URL_BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const CLE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

async function lireBase(): Promise<Brut> {
  if (!URL_BASE || !CLE) return {};
  try {
    const r = await fetch(`${URL_BASE}/rest/v1/rpc/tv_guides_publics`, {
      method: "POST",
      headers: { apikey: CLE, Authorization: `Bearer ${CLE}`, "Content-Type": "application/json" },
      body: "{}",
      // Une modification dans l'admin se voit en une minute au plus.
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!r.ok) return {};
    const d = await r.json();
    return d && typeof d === "object" ? (d as Brut) : {};
  } catch {
    return {};
  }
}

/** Tous les guides (cachés compris, pour la page directe) + les réglages communs. */
export async function guidesDuSite(): Promise<{ guides: GuideAffiche[]; communs: ReglagesCommuns }> {
  const base = await lireBase();
  return {
    guides: GUIDES.map((g) => appliquer(g, lireGuide(base[g.slug]))),
    communs: lireCommuns(base[SLUG_COMMUN]),
  };
}
