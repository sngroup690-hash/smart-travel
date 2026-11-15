// Taux de change du jour, pour afficher chaque montant en euros et dans la monnaie de la personne.
// Deux services publics gratuits, sans clé ; le franc CFA garde toujours sa parité fixe.

import { NextResponse } from "next/server";
import { PARITE_CFA } from "@/lib/travel/devises";

export const runtime = "nodejs";
export const revalidate = 43200;

const DEVISES = ["CDF", "GNF", "CAD", "GBP", "AUD", "CNY", "TRY", "USD"];
const DOUZE_HEURES = { next: { revalidate: 43200 } } as const;

async function premierService(): Promise<{ taux: Record<string, number>; date: string | null } | null> {
  const r = await fetch("https://open.er-api.com/v6/latest/EUR", { ...DOUZE_HEURES, signal: AbortSignal.timeout(8000) });
  const j = (await r.json()) as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string };
  if (j.result !== "success" || !j.rates) return null;
  const taux: Record<string, number> = {};
  for (const d of DEVISES) if (typeof j.rates[d] === "number" && j.rates[d] > 0) taux[d] = j.rates[d];
  return { taux, date: j.time_last_update_utc ? new Date(j.time_last_update_utc).toISOString().slice(0, 10) : null };
}

async function secondService(): Promise<{ taux: Record<string, number>; date: string | null } | null> {
  const r = await fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json", { ...DOUZE_HEURES, signal: AbortSignal.timeout(8000) });
  const j = (await r.json()) as { date?: string; eur?: Record<string, number> };
  if (!j.eur) return null;
  const taux: Record<string, number> = {};
  for (const d of DEVISES) {
    const v = j.eur[d.toLowerCase()];
    if (typeof v === "number" && v > 0) taux[d] = v;
  }
  return { taux, date: j.date ?? null };
}

export async function GET() {
  let trouve: { taux: Record<string, number>; date: string | null } | null = null;
  for (const service of [premierService, secondService]) {
    try {
      trouve = await service();
      if (trouve && Object.keys(trouve.taux).length >= 5) break;
    } catch {
      trouve = null;
    }
  }
  const taux = { ...(trouve?.taux ?? {}), EUR: 1, XAF: PARITE_CFA, XOF: PARITE_CFA };
  return NextResponse.json({ taux, date: trouve?.date ?? null, complet: Boolean(trouve) }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=43200" } });
}
