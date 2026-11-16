import type { Metadata } from "next";
import { Jeu } from "@/components/travel/langues/jeu/Jeu";

export const metadata: Metadata = { title: "Apprendre en jouant" };

export default function PageJeu() {
  return <Jeu />;
}
