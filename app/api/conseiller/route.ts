// Passe la question au relais SMART. C'est lui qui vérifie le compte (jeton de connexion), lit le parcours de la personne
// dans la base, interroge une IA gratuite et contrôle chaque chiffre de la réponse. Aucune clé ici.

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELAIS = (process.env.NEXT_PUBLIC_RELAIS_URL || "https://relais.smartbookcm.com").replace(/\/$/, "");

export async function POST(requete: Request) {
  let corps: unknown;
  try {
    corps = await requete.json();
  } catch {
    return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  }
  const texte = JSON.stringify(corps ?? {});
  if (texte.length > 30_000) return NextResponse.json({ erreur: "Message trop long." }, { status: 413 });
  try {
    const r = await fetch(`${RELAIS}/travel/conseiller`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: texte,
      // Le relais peut interroger l'IA deux fois (réponse refusée puis corrigée) : on lui laisse le temps.
      signal: AbortSignal.timeout(58_000),
      cache: "no-store",
    });
    const reponse = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.status === 404) return NextResponse.json({ erreur: "Le conseiller n'est pas encore ouvert. Il arrive très bientôt." }, { status: 503 });
    if (!reponse) return NextResponse.json({ erreur: "Le conseiller n'a pas pu répondre. Réessayez." }, { status: 502 });
    return NextResponse.json(reponse, { status: r.status });
  } catch {
    return NextResponse.json({ erreur: "Pas de connexion avec le conseiller. Vérifiez votre réseau puis réessayez." }, { status: 502 });
  }
}
