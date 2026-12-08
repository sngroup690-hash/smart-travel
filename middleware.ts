import { NextResponse, type NextRequest } from "next/server";

// Pays du visiteur (demande de Frank, 16/11/2026) : la page de pub affiche « Départ Abidjan, Côte d'Ivoire »
// pour une personne en Côte d'Ivoire, « Départ Cotonou, Bénin » au Bénin… L'hébergeur (Vercel) donne le pays
// de la connexion dans l'en-tête x-vercel-ip-country, gratuitement. On le garde dans un petit témoin lu par la page,
// qui reste ainsi une page fixe et rapide (pas de lecture à chaque visite).
export function middleware(requete: NextRequest) {
  const reponse = NextResponse.next();
  const pays = (requete.headers.get("cf-ipcountry") ?? requete.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
  if (/^[A-Z]{2}$/.test(pays) && requete.cookies.get("tv_pays_visiteur")?.value !== pays) {
    reponse.cookies.set("tv_pays_visiteur", pays, { path: "/", maxAge: 60 * 60 * 24 * 7, sameSite: "lax" });
  }
  return reponse;
}

export const config = {
  matcher: ["/", "/inscription", "/inscription/:pays", "/bienvenue", "/destinations/:pays*"],
};
