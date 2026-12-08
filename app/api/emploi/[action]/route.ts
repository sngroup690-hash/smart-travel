// Passe les demandes de l'espace emploi au relais SMART : métier recherché, aide au CV, essai de notification, clé des notifications.
// Aucune clé ici : le relais vérifie le compte grâce au jeton de connexion de la personne.

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELAIS = (process.env.NEXT_PUBLIC_RELAIS_URL || "https://relais.smartbookcm.com").replace(/\/$/, "");
const CHEMINS: Record<string, string> = { metier: "/travel/emploi/metier", cv: "/travel/cv/ia", essai: "/travel/push/essai", fiche: "/travel/emploi/fiche" };

export async function POST(requete: Request, props: { params: Promise<{ action: string }> }) {
  const params = await props.params;
  const chemin = CHEMINS[params.action];
  if (!chemin) return NextResponse.json({ erreur: "Demande inconnue." }, { status: 404 });
  let corps: unknown;
  try {
    corps = await requete.json();
  } catch {
    return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  }
  const texte = JSON.stringify(corps ?? {});
  if (texte.length > 50_000) return NextResponse.json({ erreur: "Demande trop longue." }, { status: 413 });
  try {
    const r = await fetch(`${RELAIS}${chemin}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: texte, signal: AbortSignal.timeout(58_000), cache: "no-store" });
    const reponse = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.status === 404) return NextResponse.json({ erreur: "Ce service ouvre très bientôt. Réessayez dans quelques minutes." }, { status: 503 });
    if (!reponse) return NextResponse.json({ erreur: "Le service n'a pas pu répondre. Réessayez." }, { status: 502 });
    return NextResponse.json(reponse, { status: r.status });
  } catch {
    return NextResponse.json({ erreur: "Pas de connexion avec le service. Vérifiez votre réseau puis réessayez." }, { status: 502 });
  }
}

// Clé publique des notifications du téléphone (la même tant que le relais garde sa clé de service).
export async function GET(_requete: Request, props: { params: Promise<{ action: string }> }) {
  const params = await props.params;
  if (params.action !== "cle") return NextResponse.json({ erreur: "Demande inconnue." }, { status: 404 });
  try {
    const r = await fetch(`${RELAIS}/travel/push/cle`, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
    const reponse = (await r.json().catch(() => null)) as { cle?: string } | null;
    if (!r.ok || !reponse?.cle) return NextResponse.json({ erreur: "Les notifications ne sont pas encore disponibles." }, { status: 503 });
    return NextResponse.json({ cle: reponse.cle });
  } catch {
    return NextResponse.json({ erreur: "Pas de connexion avec le service." }, { status: 502 });
  }
}
