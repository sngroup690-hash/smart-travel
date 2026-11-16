import type { Metadata } from "next";
import { EspaceAgence } from "@/components/travel/agences/EspaceAgence";

// Espace d'une agence partenaire : demandes de billet reçues, ventes, commission à verser.
export const metadata: Metadata = {
  title: "Espace agence",
  description: "Les demandes de billet reçues par votre agence, vos ventes et la commission à verser à Smart TRAVEL.",
  robots: { index: false },
};

export default function PageEspaceAgence() {
  return <EspaceAgence />;
}
