// Tunnel d'entrée (demande de Frank, 16/11/2026) : après l'inscription, la personne rejoint le groupe WhatsApp
// de Smart TRAVEL ; le lien posé dans le groupe (/cadeau) ouvre l'accès gratuit de la période (7 jours).
// Le lien du groupe se règle dans Admin → Réglages (« groupe_tunnel ») ; vide = l'accès démarre tout seul.

import { paysDepart } from "./pays";
import { supabase } from "../supabase";

const LIEN_GROUPE = /^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com)\/\S+$/;

/**
 * Le lien d'invitation du groupe WhatsApp du tunnel : celui du pays choisi (Canada, Luxembourg…) s'il est réglé,
 * sinon le groupe général ; null si rien n'est réglé (ou si le lien est illisible).
 */
export async function lireGroupeTunnel(pays?: string | null): Promise<string | null> {
  try {
    const base = await supabase();
    const { data, error } = await base.rpc("tv_groupe_tunnel", { p_pays: pays && /^[A-Za-z]{2}$/.test(pays) ? pays.toUpperCase() : null });
    if (error) return null;
    const lien = typeof data === "string" ? data.trim() : "";
    return LIEN_GROUPE.test(lien) ? lien : null;
  } catch {
    return null;
  }
}

export type Cadeau = { jours: number; essaiFin: string | null; profil: boolean; nouveau: boolean };

/** Ouvre l'accès gratuit de la période (une seule fois par compte). La personne doit être connectée. */
export async function ouvrirCadeau(): Promise<Cadeau> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_cadeau_ouvrir");
  if (error) throw error;
  const d = (data ?? {}) as { jours?: number; essai_fin?: string | null; profil?: boolean; nouveau?: boolean };
  return { jours: Number(d.jours) || 7, essaiFin: d.essai_fin ?? null, profil: d.profil === true, nouveau: d.nouveau === true };
}

/** Vrai si la personne connectée a déjà ouvert le lien du groupe. */
export async function cadeauDejaOuvert(userId: string): Promise<boolean> {
  try {
    const base = await supabase();
    const { data } = await base.from("tv_cadeaux").select("user_id").eq("user_id", userId).maybeSingle();
    return Boolean(data);
  } catch {
    return true; // dans le doute (réseau), on ne pousse pas vers le groupe
  }
}

/** Clé du téléphone qui évite d'annoncer deux fois l'accès offert (voir AnnonceEssai et /cadeau). */
export const cleAnnonce = (userId: string) => `tv-annonce-essai:${userId}`;

/** Jours entiers qui restent avant une date (au moins 1 si la date est encore à venir). */
export function joursAvant(fin: string | null, maintenant: number = Date.now()): number {
  if (!fin) return 0;
  const t = Date.parse(fin);
  if (!Number.isFinite(t) || t <= maintenant) return 0;
  return Math.max(1, Math.ceil((t - maintenant) / 86_400_000));
}

export type Escale = { ville: string; pays: string };

/**
 * Le pays du visiteur, lu dans le témoin « tv_pays_visiteur » posé par middleware.ts (pays de la connexion donné
 * par l'hébergeur), s'il fait partie des pays de départ connus : « Abidjan, Côte d'Ivoire », « Cotonou, Bénin »…
 */
export function departDuVisiteur(temoins: string): { code: string; escale: Escale } | null {
  const code = /(?:^|;\s*)tv_pays_visiteur=([A-Za-z]{2})/.exec(temoins)?.[1]?.toUpperCase();
  const p = code ? paysDepart(code) : undefined;
  if (!p) return null;
  return { code: p.code, escale: { ville: p.villes[0] ?? p.nom, pays: p.nom } };
}

// ——— Frank (20/11/2026) : la page du lien touché sur Facebook (?suite=/langues, /emploi, /guide…) s'ouvre juste après
// l'inscription, AVANT le questionnaire ; une personne déjà inscrite sur ce téléphone y va tout de suite, sans revoir le tunnel.
const CLE_SUITE = "tv_suite";
/** Seulement une page du site (jamais une autre adresse), jamais le tunnel lui-même. */
export function suiteSure(brut: string | null | undefined): string | null {
  const s = String(brut ?? "").trim();
  return /^\/(?!\/)[^\s\\]*$/.test(s) && !s.startsWith("/inscription") ? s : null;
}
/** La page voulue : lue dans l'adresse (?suite=) puis gardée pour la visite. */
export function lireSuite(): string | null {
  if (typeof window === "undefined") return null;
  const s = suiteSure(new URLSearchParams(window.location.search).get("suite"));
  try {
    if (s) sessionStorage.setItem(CLE_SUITE, s);
    return s ?? suiteSure(sessionStorage.getItem(CLE_SUITE));
  } catch {
    return s;
  }
}
/** Vrai si cette page est celle du lien touché : la garde l'ouvre avant le questionnaire. */
export function estPageVoulue(chemin: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const s = sessionStorage.getItem(CLE_SUITE);
    return !!s && s.split("?")[0] === chemin;
  } catch {
    return false;
  }
}
