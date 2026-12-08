import type { Metadata } from "next";
import { FicheOffreComplete } from "@/components/travel/emploi/FicheOffreComplete";

export const metadata: Metadata = { title: "Offre d'emploi" };

// La page d'une offre : son affiche, tout son texte, comment postuler, sa source, puis « Bien postuler » (demande de Frank, 19/11/2026).
export default async function PageOffre(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <FicheOffreComplete id={params.id} />;
}
