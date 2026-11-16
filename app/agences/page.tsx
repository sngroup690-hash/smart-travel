import type { Metadata } from "next";
import { PageAgences } from "@/components/travel/agences/PageAgences";

// Agences de voyage partenaires (demande de Frank, 16/11/2026) : présentation et inscription.
export const metadata: Metadata = {
  title: "Agences de voyage partenaires",
  description: "Agences de voyage et vendeurs de billets d'avion : inscrivez-vous gratuitement et recevez les demandes de billet des voyageurs de Smart TRAVEL.",
  alternates: { canonical: "/agences" },
  openGraph: {
    title: "Agences de voyage : devenez partenaire de Smart TRAVEL",
    description: "Recevez les demandes de billet d'avion des voyageurs de Smart TRAVEL. Inscription gratuite, commission seulement sur les billets vendus.",
    url: "/agences",
  },
};

export default function Agences() {
  return <PageAgences />;
}
