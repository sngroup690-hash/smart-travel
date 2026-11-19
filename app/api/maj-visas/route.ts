// Mise à jour mensuelle de « Où aller sans visa ? » (tâche programmée de Vercel, le 1er de chaque mois).
// Relit la liste ouverte Passport Index et l'envoie à la base (fonction tv_visa_signaler) qui marque
// « à revérifier » chaque pays dont la règle a changé, et ceux vérifiés il y a plus de 90 jours.
// Rien n'est jamais changé tout seul : l'administrateur relit la source officielle dans /admin/voyage.

import { NextResponse } from "next/server";
import { DEPARTS_VOYAGE } from "@/lib/travel/continents";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LISTE_URL = "https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso2.csv";
const DEPARTS = new Set(DEPARTS_VOYAGE.map((d) => d.code));

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 24 || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, erreur: "Accès refusé" }, { status: 401 });
  }
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!base || !cle) return NextResponse.json({ ok: false, erreur: "Base non réglée" }, { status: 500 });

  const r = await fetch(LISTE_URL, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) return NextResponse.json({ ok: false, erreur: `Liste ouverte illisible (${r.status})` }, { status: 502 });
  const lignes = (await r.text())
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(","))
    .filter((x) => x.length === 3 && DEPARTS.has(x[0]) && x[0] !== x[1] && x[2] !== "-1")
    .map(([depart, arrivee, valeur]) => ({ depart, arrivee, valeur }));

  const rpc = await fetch(`${base}/rest/v1/rpc/tv_visa_signaler`, {
    method: "POST",
    headers: { apikey: cle, Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_jeton: secret, p_lignes: lignes }),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const resultat = (await rpc.json().catch(() => null)) as unknown;
  return NextResponse.json({ ok: rpc.ok, lignes: lignes.length, resultat }, { status: rpc.ok ? 200 : 502 });
}
