import { TAILLE_OG, imageApercu } from "@/lib/travel/apercu-og";

export const alt = "Les destinations de Smart TRAVEL";
export const size = TAILLE_OG;
export const contentType = "image/png";

export default function Image() {
  return imageApercu("20 pays", "Où voulez-vous partir ?", "Étudier, travailler, apprendre la langue : les vraies opportunités de chaque pays, avec les montants officiels.", ["Études", "Travail", "Langues"]);
}
