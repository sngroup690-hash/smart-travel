import type { Metadata } from "next";
import { PageInscription } from "@/components/travel/tunnel/PageInscription";

// Tunnel d'entrée (demande de Frank, 16/11/2026), façon atelier Smart Gain : le formulaire dès le premier écran,
// nom + e-mail, et la personne est dans la plateforme. Rien ici ne parle d'essai ni de gratuité.
export const metadata: Metadata = {
  title: "Accéder à Smart TRAVEL",
  description: "Études, travail, séjour linguistique ou voyage : votre feuille de route, les vrais montants et les adresses de votre ville.",
};

export default function Inscription() {
  return <PageInscription />;
}
