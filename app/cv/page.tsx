import type { Metadata } from "next";
import { PageCv } from "@/components/travel/emploi/FeuilleCv";

// Hors de la coque de l'application : à l'impression, il ne reste que la feuille du CV.
export const metadata: Metadata = { title: "Mon CV", robots: { index: false } };

export default function Cv() {
  return <PageCv />;
}
