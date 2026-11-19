// Trajets d'un seul pays (compagnies, gares, lignes), chargés à la demande par la page Transports.
// Données publiques ; réponse gardée une heure en cache.
import { NextResponse } from "next/server";
import { lireTransports } from "@/lib/travel/voyage";

export const revalidate = 3600;

export async function GET(req: Request) {
  const pays = (new URL(req.url).searchParams.get("pays") ?? "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(pays)) return NextResponse.json({ erreur: "Pays inconnu." }, { status: 400 });
  const t = await lireTransports(pays);
  return NextResponse.json(t, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
