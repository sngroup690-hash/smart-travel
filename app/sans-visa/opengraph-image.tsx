import { TAILLE_OG, imageApercu } from "@/lib/travel/apercu-og";

export const alt = "Où aller sans visa ? Smart TRAVEL";
export const size = TAILLE_OG;
export const contentType = "image/png";

export default function Image() {
  return imageApercu("Gratuit", "Où aller sans visa ?", "Les pays ouverts à votre passeport, avec la durée du séjour, les frais et les contacts sur place.", ["Durée", "Frais", "Contacts"]);
}
