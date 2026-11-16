import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mission } from "@/components/travel/langues/jeu/Mission";
import { RANG_MAX } from "@/lib/travel/langues/jeu/regles";

type Params = { params: { rang: string } };

// Une page par rang de mission (1 à 12) : le contenu, lui, est composé dans le téléphone selon la personne.
export function generateStaticParams() {
  return Array.from({ length: RANG_MAX }, (_, i) => ({ rang: String(i + 1) }));
}

export const dynamicParams = false;

export function generateMetadata({ params }: Params): Metadata {
  return { title: `Mission ${params.rang}` };
}

export default function PageMission({ params }: Params) {
  const rang = Number(params.rang);
  if (!Number.isInteger(rang) || rang < 1 || rang > RANG_MAX) notFound();
  return <Mission key={rang} rang={rang} />;
}
