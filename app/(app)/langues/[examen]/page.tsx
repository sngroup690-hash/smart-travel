import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageExamen } from "@/components/travel/langues/PageExamen";
import { EXAMENS, adresseExamen, examenDepuisAdresse } from "@/lib/travel/langues/formats";

type Params = { params: Promise<{ examen: string }> };

// Une page par fiche de format : un nouvel examen dans data/langues/fiches.json a sa page sans nouveau code.
export function generateStaticParams() {
  return EXAMENS.map((e) => ({ examen: adresseExamen(e.code) }));
}

export const dynamicParams = false;

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;
  const examen = examenDepuisAdresse(params.examen);
  return { title: examen ? examen.nom : "Académie de langues" };
}

export default async function PageDunExamen(props: Params) {
  const params = await props.params;
  const examen = examenDepuisAdresse(params.examen);
  if (!examen) notFound();
  return <PageExamen examen={examen} />;
}
