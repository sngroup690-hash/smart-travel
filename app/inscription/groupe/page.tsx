import type { Metadata } from "next";
import { EtapeGroupe } from "@/components/travel/tunnel/EtapeGroupe";

// Juste après l'inscription (tunnel du 16/11/2026) : la personne rejoint le groupe WhatsApp de Smart TRAVEL,
// où le lien de son accès complet l'attend (comme le groupe de l'atelier Smart Gain).
export const metadata: Metadata = {
  title: "Dernière étape",
  robots: { index: false },
};

export default function Groupe() {
  return <EtapeGroupe />;
}
