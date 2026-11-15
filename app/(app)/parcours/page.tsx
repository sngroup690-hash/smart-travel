import type { Metadata } from "next";
import { FeuilleDeRoute } from "@/components/travel/FeuilleDeRoute";

export const metadata: Metadata = { title: "Ma feuille de route" };

export default function PageParcours() {
  return <FeuilleDeRoute />;
}
