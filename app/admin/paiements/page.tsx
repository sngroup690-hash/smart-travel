import type { Metadata } from "next";
import { Paiements } from "@/components/travel/admin/Paiements";

export const metadata: Metadata = { title: "Paiements" };

export default function PagePaiements() {
  return <Paiements />;
}
