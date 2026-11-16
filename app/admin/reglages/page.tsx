import type { Metadata } from "next";
import { Reglages } from "@/components/travel/admin/Reglages";

export const metadata: Metadata = { title: "Réglages" };

export default function PageReglages() {
  return <Reglages />;
}
