import type { Metadata } from "next";
import { Questionnaire } from "@/components/travel/Questionnaire";

export const metadata: Metadata = { title: "Modifier mon projet" };

export default function PageProjet() {
  return <Questionnaire modification />;
}
