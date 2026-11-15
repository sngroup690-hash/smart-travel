import type { Metadata } from "next";
import { Questionnaire } from "@/components/travel/Questionnaire";

export const metadata: Metadata = {
  title: "Mon projet",
  description: "Cinq étapes pour savoir si votre projet à l'étranger est faisable, avec les montants officiels.",
};

export default function PageBienvenue() {
  return <Questionnaire />;
}
