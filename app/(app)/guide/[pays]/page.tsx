import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Guide } from "@/components/travel/guide/Guide";
import { adresseGuide, codeDepuisAdresse, duPays } from "@/lib/travel/guide";
import { DESTINATIONS } from "@/lib/travel/pays";

type Params = { params: { pays: string } };

// Une page par destination : /guide/allemagne, /guide/canada… Le contenu est lu dans la base, selon la formule.
export function generateStaticParams() {
  return DESTINATIONS.map((d) => ({ pays: adresseGuide(d.code) }));
}

export const dynamicParams = false;

export function generateMetadata({ params }: Params): Metadata {
  const code = codeDepuisAdresse(params.pays);
  const d = DESTINATIONS.find((x) => x.code === code);
  return { title: d ? `Le guide ${duPays(d.code, d.nom)}` : "Guide" };
}

export default function PageGuide({ params }: Params) {
  const code = codeDepuisAdresse(params.pays);
  if (!code) notFound();
  return <Guide code={code} />;
}
