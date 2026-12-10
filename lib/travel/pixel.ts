// Pixel Meta propre à Smart TRAVEL (créé le 16/11/2026 dans le Gestionnaire d'évènements, compte Arthur OASIS).
// Règle de Frank : chaque produit a son pixel (les campagnes apprennent sur ses seuls inscrits), jamais celui d'un autre site.
// Inscription d'un voyageur = « Lead » (Prospect) + « CompleteRegistration », envoyés au seul pixel de Smart TRAVEL.

export const PIXEL_META = process.env.NEXT_PUBLIC_META_PIXEL_ID || "3367682476775699";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[] };
declare global {
  interface Window {
    fbq?: Fbq;
  }
}

/** Envoie un évènement au seul pixel de Smart TRAVEL (sans effet si le pixel n'est pas chargé). */
export function evenementPixel(nom: string, donnees: Record<string, unknown> = {}, eventID?: string) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  try {
    window.fbq("trackSingle", PIXEL_META, nom, donnees, eventID ? { eventID } : undefined);
  } catch {
    // Le suivi ne doit jamais gêner l'inscription.
  }
}

/** Un voyageur vient de créer son compte : prospect + inscription terminée (même identifiant pour éviter les doublons). */
function cookie(nom: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${nom}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

/**
 * Cookies de Meta du visiteur (_fbp = ce navigateur, _fbc = clic sur une pub), joints à la demande de paiement (10/12/2026) :
 * le serveur les donne à Meta (API Conversions) pour relier la vente à la pub cliquée. Le site charge le pixel sans
 * bandeau de cookies : « consentement » suit cette règle (oui).
 */
export function contexteMeta(): { consentement: "oui"; fbp?: string; fbc?: string } {
  let fbc = cookie("_fbc");
  if (!fbc && typeof window !== "undefined") {
    const clic = new URLSearchParams(window.location.search).get("fbclid");
    if (clic) fbc = `fb.1.${Date.now()}.${clic}`;
  }
  return { consentement: "oui", fbp: cookie("_fbp"), fbc };
}

export function inscriptionPixel() {
  const id = `tv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  evenementPixel("Lead", { content_name: "Inscription Smart TRAVEL" }, `${id}-lead`);
  evenementPixel("CompleteRegistration", { content_name: "Inscription Smart TRAVEL", status: true }, `${id}-inscription`);
}
