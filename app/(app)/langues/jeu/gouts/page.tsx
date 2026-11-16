import type { Metadata } from "next";
import { QuestionnaireGouts } from "@/components/travel/langues/jeu/QuestionnaireGouts";

export const metadata: Metadata = { title: "Vos goûts" };

export default function PageGouts() {
  return <QuestionnaireGouts />;
}
