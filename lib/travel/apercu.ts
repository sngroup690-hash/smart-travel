import type { Metadata } from "next";

// Aperçu des liens partagés (WhatsApp, Facebook, SMS) des pages d'inscription : Frank Simo à l'image et
// « Inscription gratuite » (jamais l'essai gratuit avant l'entrée). Image fabriquée par scripts/apercu-inscription.mjs.
export const IMAGE_APERCU = {
  url: "/apercu-inscription.jpg",
  width: 1200,
  height: 630,
  alt: "Partir étudier ou travailler à l'étranger avec Smart TRAVEL et Frank Simo",
};

export function apercuPartage({ titre, texte, adresse }: { titre: string; texte: string; adresse: string }): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type: "website", locale: "fr_FR", siteName: "Smart TRAVEL", url: adresse, title: titre, description: texte, images: [IMAGE_APERCU] },
    twitter: { card: "summary_large_image", title: titre, description: texte, images: [IMAGE_APERCU.url] },
  };
}
