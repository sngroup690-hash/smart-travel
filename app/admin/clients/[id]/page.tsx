import type { Metadata } from "next";
import { FicheClient } from "@/components/travel/admin/FicheClient";

export const metadata: Metadata = { title: "Fiche client" };

export default async function PageFicheClient(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <FicheClient id={params.id} />;
}
