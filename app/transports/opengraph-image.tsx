import { TAILLE_OG, imageApercu } from "@/lib/travel/apercu-og";

export const alt = "Voyager dans le pays avec Smart TRAVEL";
export const size = TAILLE_OG;
export const contentType = "image/png";

export default function Image() {
  return imageApercu("Gratuit", "Voyager d'une ville à l'autre", "Car, train, avion, bateau : toutes les façons d'y aller, avec les numéros pour réserver.", ["Car", "Train", "Avion", "Bateau"]);
}
