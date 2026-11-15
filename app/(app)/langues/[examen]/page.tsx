import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageExamen } from "@/components/travel/langues/PageExamen";
import { EXAMENS, adresseExamen, examenDepuisAdresse } from "@/lib/travel/langues/formats";

type Params = { params: { examen: string } };

// Une page par fiche de format : un nouvel examen dans data/langues/fiches.json a sa page sans nouveau code.
export function generateStaticParams() {
  return EXAMENS.map((e) => ({ examen: adresseExamen(e.code) }));
}

export const dynamicParams = false;

export function generateMetadata({ params }: Params): Metadata {
  const examen = examenDepuisAdresse(params.examen);
  return { title: examen ? examen.nom : "Académie de langues" };
}

export default function PageDunExamen({ params }: Params) {
  const examen = examenDepuisAdresse(params.examen);
  if (!examen) notFound();
  return <PageExamen examen={examen} />;
}
