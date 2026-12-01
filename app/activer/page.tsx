import type { Metadata } from "next";
import { ActivationEspace } from "@/components/travel/tunnel/ActivationEspace";

// Juste après l'inscription par le numéro (Frank, 01/12/2026) : « votre espace voyage n'est pas encore activé,
// rejoignez le groupe WhatsApp » (comme la page qui suit l'inscription à l'atelier Smart Gain).
export const metadata: Metadata = {
  title: "Activez votre espace voyage",
  robots: { index: false },
};

export default function Activer() {
  return <ActivationEspace />;
}
