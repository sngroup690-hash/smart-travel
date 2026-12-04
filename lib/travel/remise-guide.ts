// Réduction sur l'abonnement offerte après l'achat d'un guide PDF (réglée dans Admin → Guides).
// Le site ne fait que transporter la référence de l'achat : le relais vérifie l'achat, le délai, et calcule le prix réduit.

import type { Formule } from "./paiement";

export const CLE_REMISE = "tg-remise";

export type AchatGuide = { ref: string; jeton: string };
export type RemiseGuide = {
  ref: string;
  jeton: string;
  pourcentage: number;
  jusquau: string;
  titre: string;
  formules: { code: string; nom: string; jours: number; niveau: number; prix: number; prixRemise: number }[];
};

/** Garde l'achat dans le téléphone, pour retrouver la réduction après la connexion ou l'inscription. */
export function garderAchatGuide(a: AchatGuide) {
  try {
    localStorage.setItem(CLE_REMISE, JSON.stringify(a));
  } catch {
    // Stockage indisponible : la réduction passe quand même par le lien.
  }
}

export function oublierAchatGuide() {
  try {
    localStorage.removeItem(CLE_REMISE);
  } catch {
    // Stockage indisponible.
  }
}

/** L'achat vient du lien (?guide=…&gj=…), sinon de ce qui a été gardé dans le téléphone. */
export function achatGuideConnu(): AchatGuide | null {
  try {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("guide");
    const jeton = q.get("gj");
    if (ref && jeton && /^[0-9a-f-]{36}$/i.test(ref)) {
      garderAchatGuide({ ref, jeton });
      return { ref, jeton };
    }
    const g = JSON.parse(localStorage.getItem(CLE_REMISE) || "null") as AchatGuide | null;
    return g?.ref && g.jeton ? g : null;
  } catch {
    return null;
  }
}

export async function lireRemise(a: AchatGuide): Promise<RemiseGuide | null> {
  const r = await fetch(`/api/guide?remise=1&ref=${a.ref}&jeton=${encodeURIComponent(a.jeton)}`, { cache: "no-store" }).catch(() => null);
  const d = (r?.ok ? await r.json().catch(() => null) : null) as (Omit<RemiseGuide, "ref" | "jeton"> & { valable?: boolean }) | null;
  if (!d?.valable || !(d.pourcentage > 0)) return null;
  return { ...d, ref: a.ref, jeton: a.jeton, formules: Array.isArray(d.formules) ? d.formules : [] };
}

/** Les formules avec le prix réduit à la place du prix normal (le relais encaisse ce même prix). */
export function formulesAvecRemise(formules: Formule[], remise: RemiseGuide | null): Formule[] {
  if (!remise) return formules;
  return formules.map((f) => {
    const r = remise.formules.find((x) => x.code === f.code);
    return r && r.prixRemise > 0 && r.prixRemise < f.prixFcfa ? { ...f, prixFcfa: r.prixRemise } : f;
  });
}

export const dateCourte = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
