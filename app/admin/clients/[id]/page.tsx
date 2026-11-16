import type { Metadata } from "next";
import { FicheClient } from "@/components/travel/admin/FicheClient";

export const metadata: Metadata = { title: "Fiche client" };

export default function PageFicheClient({ params }: { params: { id: string } }) {
  return <FicheClient id={params.id} />;
}
