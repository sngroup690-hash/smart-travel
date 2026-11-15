import type { Metadata } from "next";
import { TableauDeBord } from "@/components/travel/TableauDeBord";

export const metadata: Metadata = { title: "Accueil" };

export default function PageAccueil() {
  return <TableauDeBord />;
}
