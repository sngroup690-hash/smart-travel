import type { MetadataRoute } from "next";

// Fiche d'installation : l'application s'ajoute à l'écran d'accueil du téléphone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smart TRAVEL",
    short_name: "Smart TRAVEL",
    description: "Votre projet à l'étranger, étape par étape : démarches, montants réels, adresses locales.",
    lang: "fr",
    dir: "ltr",
    id: "/",
    start_url: "/accueil",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#060D09",
    theme_color: "#060D09",
    categories: ["travel", "education", "productivity"],
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-masquable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Ma feuille de route", url: "/parcours" },
      { name: "Mes démarches locales", url: "/demarches" },
    ],
  };
}
