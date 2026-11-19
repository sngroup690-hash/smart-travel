// Offres d'emploi déposées par les entreprises (travel.smartbookcm.com/recruteurs) : passe les demandes au relais SMART.
// Aucun prix ici : le relais relit le prix d'une offre en base (tv_reglages « prix_offre_recruteur »).
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELAIS = (process.env.NEXT_PUBLIC_RELAIS_URL || "https://relais.smartbookcm.com").replace(/\/$/, "");

async function relais(chemin: string, init?: RequestInit) {
  try {
    const r = await fetch(`${RELAIS}${chemin}`, { ...init, signal: AbortSignal.timeout(58_000), cache: "no-store" });
    const corps = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.status === 404 && !corps?.erreur) return NextResponse.json({ erreur: "Le dépôt d'offres ouvre dans quelques minutes : réessayez bientôt." }, { status: 503 });
    return NextResponse.json(corps ?? { erreur: "Réponse illisible du service de paiement." }, { status: corps ? r.status : 502 });
  } catch {
    return NextResponse.json({ erreur: "Pas de connexion avec le service de paiement. Réessayez." }, { status: 502 });
  }
}

// GET ?ref=…&jeton=… → où en est le paiement de l'offre
export async function GET(requete: Request) {
  const q = new URL(requete.url).searchParams;
  const ref = q.get("ref") || "";
  const jeton = q.get("jeton") || "";
  if (!/^[0-9a-f-]{36}$/i.test(ref) || !jeton) return NextResponse.json({ erreur: "Référence invalide." }, { status: 400 });
  return relais(`/travel/recruteur/statut/${ref}?jeton=${encodeURIComponent(jeton)}`);
}

// POST : l'offre + le paiement (Mobile Money)
export async function POST(requete: Request) {
  let c: Record<string, unknown>;
  try { c = (await requete.json()) as Record<string, unknown>; } catch { return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 }); }
  if (!c || typeof c !== "object") return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  const champs = ["entreprise", "contact_nom", "email", "pays", "ville", "titre", "description", "postuler", "site", "affiche", "date_limite", "telephone", "operateur", "pays_paiement", "otp"] as const;
  const corps = Object.fromEntries(champs.map((k) => [k, typeof c[k] === "string" ? c[k] : ""]));
  return relais("/travel/recruteur/deposer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
}
