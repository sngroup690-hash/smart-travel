// Académie de langues : passe la demande au relais SMART (écoutes, correction de l'écrit et de l'oral, examinateur).
// C'est le relais qui vérifie le compte (jeton de connexion), lit la tâche dans la base et interroge une IA gratuite.
// Aucune clé ici.

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RELAIS = (process.env.NEXT_PUBLIC_RELAIS_URL || "https://relais.smartbookcm.com").replace(/\/$/, "");
const ACTIONS = new Set(["audio", "corriger", "oral", "examinateur"]);
// Un enregistrement de voix de 5 minutes pèse environ 1,5 Mo une fois mis en texte pour l'envoi.
const TAILLE_MAX = 4_000_000;

export async function POST(requete: Request, props: { params: Promise<{ action: string }> }) {
  const params = await props.params;
  const action = params.action;
  if (!ACTIONS.has(action)) return NextResponse.json({ erreur: "Demande inconnue." }, { status: 404 });
  const texte = await requete.text().catch(() => "");
  if (!texte) return NextResponse.json({ erreur: "Demande illisible." }, { status: 400 });
  if (texte.length > TAILLE_MAX) return NextResponse.json({ erreur: "Enregistrement trop long : parlez en plusieurs fois." }, { status: 413 });
  try {
    const r = await fetch(`${RELAIS}/travel/langues/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: texte,
      // La correction peut demander deux IA de suite : on lui laisse presque tout le temps permis.
      signal: AbortSignal.timeout(57_000),
      cache: "no-store",
    });
    const reponse = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.status === 404 && !reponse) return NextResponse.json({ erreur: "Ce service arrive dans quelques minutes. Réessayez bientôt." }, { status: 503 });
    if (!reponse) return NextResponse.json({ erreur: "Le service n'a pas pu répondre. Réessayez." }, { status: 502 });
    return NextResponse.json(reponse, { status: r.status });
  } catch {
    return NextResponse.json(
      { erreur: action === "corriger" ? "La correction prend plus de temps que prévu. Elle continue : touchez de nouveau « Corriger » dans une minute." : "Pas de connexion avec le service. Vérifiez votre réseau puis réessayez." },
      { status: 504 },
    );
  }
}
