// Achat d'un guide PDF sur Smart TRAVEL : passe la demande au relais SMART (Mobile Money ou carte, sans compte).
// Aucun prix ici : le relais relit le prix du guide en base (tv_guide_prix).

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELAIS = (process.env.NEXT_PUBLIC_RELAIS_URL || "https://relais.smartbookcm.com").replace(/\/$/, "");

async function relais(chemin: string, init?: RequestInit) {
  try {
    const r = await fetch(`${RELAIS}${chemin}`, { ...init, signal: AbortSignal.timeout(58_000), cache: "no-store" });
    const corps = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.status === 404 && !corps?.erreur) return NextResponse.json({ erreur: "L'achat en ligne s'ouvre dans quelques minutes. Réessayez bientôt." }, { status: 503 });
    return NextResponse.json(corps ?? { erreur: "Réponse illisible du service de paiement." }, { status: corps ? r.status : 502 });
  } catch {
    return NextResponse.json({ erreur: "Pas de connexion avec le service de paiement. Réessayez." }, { status: 502 });
  }
}

// GET ?ref=…&jeton=… → où en est l'achat (et, une fois payé, les liens de téléchargement)
export async function GET(requete: Request) {
  const q = new URL(requete.url).searchParams;
  const ref = q.get("ref") || "";
  const jeton = q.get("jeton") || "";
  if (!/^[0-9a-f-]{36}$/i.test(ref) || !/^[\w-]{10,64}$/.test(jeton)) return NextResponse.json({ erreur: "Lien invalide." }, { status: 400 });
  // ?remise=1 : la réduction sur l'abonnement offerte après cet achat (prix réduit de chaque formule).
  if (q.get("remise")) return relais(`/travel/guide/remise/${ref}?jeton=${encodeURIComponent(jeton)}`);
  // ?entrer=1 : « Ouvrir mon espace Smart TRAVEL » (1 mois offert avec le guide) : jeton de connexion pour le compte de l'achat.
  if (q.get("entrer")) return relais(`/travel/guide/entrer/${ref}?jeton=${encodeURIComponent(jeton)}`);
  return relais(`/travel/guide/statut/${ref}?jeton=${encodeURIComponent(jeton)}`);
}

export async function POST(requete: Request) {
  let corps: Record<string, unknown>;
  try {
    corps = (await requete.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  }
  if (!corps || typeof corps !== "object") return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  // rubrique « Guides pratiques » de l'application : guide offert avec l'accès complet (ou déjà acheté avec l'e-mail du compte)
  if (corps.abonne === true) {
    if (typeof corps.jeton !== "string" || corps.jeton.length > 4000) return NextResponse.json({ erreur: "Connectez-vous pour ouvrir vos guides." }, { status: 401 });
    if (corps.guide !== undefined && (typeof corps.guide !== "string" || !/^[a-z0-9-]{2,60}$/.test(corps.guide))) return NextResponse.json({ erreur: "Guide inconnu." }, { status: 400 });
    return relais("/travel/guide/abonne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton: corps.jeton, guide: corps.guide }) });
  }
  const { guide, email, nom, operateur, pays, telephone, otp, consentement, fbp, fbc } = corps;
  if (typeof guide !== "string" || !/^[a-z0-9-]{2,60}$/.test(guide)) return NextResponse.json({ erreur: "Guide inconnu." }, { status: 400 });
  // 10/12/2026 : l'appareil, l'adresse et les cookies de Meta du visiteur, pour que le serveur relie la vente à la pub cliquée
  // (API Conversions). Le relais ne voit que notre serveur : on les lui transmet.
  const h = requete.headers;
  const adresse_ip = (h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0] || "").trim() || undefined;
  const navigateur = h.get("user-agent")?.slice(0, 500) || undefined;
  return relais("/travel/guide/payer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ guide, email, nom, operateur, pays, telephone, otp, retour: `https://travel.smartbookcm.com/guides/telechargement`,
      consentement, fbp, fbc, adresse_ip, navigateur }),
  });
}
