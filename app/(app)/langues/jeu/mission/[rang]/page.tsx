import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mission } from "@/components/travel/langues/jeu/Mission";
import { RANG_MAX } from "@/lib/travel/langues/jeu/regles";

type Params = { params: Promise<{ rang: string }> };

// Une page par rang de mission (1 à 12) : le contenu, lui, est composé dans le téléphone selon la personne.
export function generateStaticParams() {
  return Array.from({ length: RANG_MAX }, (_, i) => ({ rang: String(i + 1) }));
}

export const dynamicParams = false;

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;
  return { title: `Mission ${params.rang}` };
}

export default async function PageMission(props: Params) {
  const params = await props.params;
  const rang = Number(params.rang);
  if (!Number.isInteger(rang) || rang < 1 || rang > RANG_MAX) notFound();
  return <Mission key={rang} rang={rang} />;
}
