// Tunnel d'entrée (demande de Frank, 16/11/2026) : après l'inscription, la personne rejoint le groupe WhatsApp
// de Smart TRAVEL ; le lien posé dans le groupe (/cadeau) ouvre l'accès gratuit de la période (7 jours).
// Le lien du groupe se règle dans Admin → Réglages (« groupe_tunnel ») ; vide = l'accès démarre tout seul.

import { supabase } from "../supabase";

const LIEN_GROUPE = /^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com)\/\S+$/;

/** Le lien d'invitation du groupe WhatsApp du tunnel, ou null s'il n'est pas réglé (ou illisible). */
export async function lireGroupeTunnel(): Promise<string | null> {
  try {
    const base = await supabase();
    const { data, error } = await base.rpc("tv_groupe_tunnel");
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
