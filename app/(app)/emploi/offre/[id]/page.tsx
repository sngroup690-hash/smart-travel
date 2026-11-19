import type { Metadata } from "next";
import { FicheOffreComplete } from "@/components/travel/emploi/FicheOffreComplete";

export const metadata: Metadata = { title: "Offre d'emploi" };

// La page d'une offre : son affiche, tout son texte, comment postuler, sa source, puis « Bien postuler » (demande de Frank, 19/11/2026).
export default function PageOffre({ params }: { params: { id: string } }) {
  return <FicheOffreComplete id={params.id} />;
}
