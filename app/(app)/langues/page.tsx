import type { Metadata } from "next";
import { Academie } from "@/components/travel/langues/Academie";

export const metadata: Metadata = { title: "Académie de langues" };

export default function PageLangues() {
  return <Academie />;
}
