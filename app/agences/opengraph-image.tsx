import { TAILLE_OG, imageApercu } from "@/lib/travel/apercu-og";

export const alt = "Agences de voyage partenaires de Smart TRAVEL";
export const size = TAILLE_OG;
export const contentType = "image/png";

export default function Image() {
  return imageApercu("Partenaires", "Agences de voyage : vendez vos billets", "Smart TRAVEL vous envoie des voyageurs prêts à acheter leur billet d'avion.", ["Billets d'avion", "Commission"]);
}
