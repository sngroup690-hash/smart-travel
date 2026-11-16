import type { Metadata } from "next";
import { Invitation } from "@/components/travel/parrainage/Invitation";

type Params = { params: { code: string } };

const TITRE = "Votre invitation Smart TRAVEL";
const TEXTE = "Un proche vous invite à préparer votre départ à l'étranger : visas, budget réel, chaque étape et un guide pour chaque pays.";

// L'aperçu du lien partagé sur WhatsApp : titre, texte et image de Smart TRAVEL.
export const metadata: Metadata = {
  title: TITRE,
  description: TEXTE,
  openGraph: { title: TITRE, description: TEXTE, images: [{ url: "/apercu-inscription.jpg", width: 1200, height: 630, alt: TITRE }] },
  twitter: { card: "summary_large_image", title: TITRE, description: TEXTE, images: ["/apercu-inscription.jpg"] },
};

export default function PageInvitation({ params }: Params) {
  return <Invitation code={decodeURIComponent(params.code).trim().toUpperCase()} />;
}
