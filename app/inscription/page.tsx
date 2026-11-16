import type { Metadata } from "next";
import { TunnelTravel } from "@/components/travel/tunnel/TunnelTravel";
import { lireDestinationsPubliques, lireOffresALaUne } from "@/lib/travel/vitrine";
import { apercuPartage } from "@/lib/travel/apercu";

// Tunnel d'entrée (demande de Frank, 16/11/2026), là où arrivent les publicités : le formulaire dès le premier
// écran, nom + e-mail, et la personne est dans la plateforme. Rien ici ne parle d'essai ni de gratuité.
// Une page par pays : /inscription/ca, /inscription/lu, /inscription/au…
// Refaite au plus toutes les dix minutes (compteurs d'offres) : aucune lecture de la base à chaque visite.
export const revalidate = 600;

const TEXTE = "Études, travail, langues ou voyage : ce qui est possible pour vous, les vrais montants en FCFA et chaque démarche dans l'ordre. Sans agent, sans intermédiaire.";

export const metadata: Metadata = {
  title: "Partir à l'étranger avec un vrai plan",
  description: TEXTE,
  // Lien partagé dans les groupes WhatsApp et les pubs : Frank à l'image, « Inscription gratuite ».
  ...apercuPartage({ titre: "Partir étudier ou travailler à l'étranger", texte: TEXTE, adresse: "/inscription" }),
};

export default async function Inscription() {
  const [destinations, offres] = await Promise.all([lireDestinationsPubliques().catch(() => []), lireOffresALaUne(40).catch(() => [])]);
  return <TunnelTravel destinations={destinations} offres={offres} />;
}
