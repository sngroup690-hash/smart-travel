// Passe les demandes de paiement au relais SMART (le même que Smart Book).
// Aucune clé ici, aucun prix : le relais relit la formule en base (tv_formules) et vérifie le compte.

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELAIS = (process.env.NEXT_PUBLIC_RELAIS_URL || "https://relais.smartbookcm.com").replace(/\/$/, "");
const PAYS = /^[A-Z]{2}$/;
/** Page où le service de paiement renvoie la personne après un paiement par page sécurisée. */
const RETOUR = "https://travel.smartbookcm.com/abonnement";

async function relais(chemin: string, init?: RequestInit) {
  try {
    const r = await fetch(`${RELAIS}${chemin}`, { ...init, signal: AbortSignal.timeout(58_000), cache: "no-store" });
    const corps = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.status === 404 && !corps?.erreur) return NextResponse.json({ erreur: "Le paiement n'est pas encore ouvert. Il arrive très bientôt." }, { status: 503 });
    return NextResponse.json(corps ?? { erreur: "Réponse illisible du service de paiement." }, { status: corps ? r.status : 502 });
  } catch {
    return NextResponse.json({ erreur: "Pas de connexion avec le service de paiement. Réessayez." }, { status: 502 });
  }
}

// GET ?operateurs=1&pays=CM  → moyens de paiement du pays
// GET ?ref=…&jeton=…         → où en est le paiement
export async function GET(requete: Request) {
  const q = new URL(requete.url).searchParams;
  if (q.get("operateurs")) {
    const pays = String(q.get("pays") || "CM").toUpperCase();
    if (!PAYS.test(pays)) return NextResponse.json({ erreur: "Pays inconnu." }, { status: 400 });
    return relais(`/operateurs?pays=${pays}&carte=1`);
  }
  const ref = q.get("ref") || "";
  const jeton = q.get("jeton") || "";
  if (!/^[0-9a-f-]{36}$/i.test(ref) || !jeton) return NextResponse.json({ erreur: "Référence invalide." }, { status: 400 });
  return relais(`/travel/statut/${ref}?jeton=${encodeURIComponent(jeton)}`);
}

export async function POST(requete: Request) {
  let corps: Record<string, unknown>;
  try {
    corps = (await requete.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  }
  if (!corps || typeof corps !== "object") return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  // On ne transmet que ce que le relais attend : jamais de prix, de durée ni de niveau.
  // guide_ref / guide_jeton : réduction offerte après l'achat d'un guide, vérifiée et calculée par le relais.
  const { jeton, formule, operateur, pays, telephone, otp, guide_ref, guide_jeton } = corps;
  return relais("/travel/payer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jeton, formule, operateur, pays, telephone, otp, guide_ref, guide_jeton, retour: RETOUR }),
  });
}
