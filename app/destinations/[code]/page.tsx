import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageDestination } from "@/components/travel/vitrine/PageDestination";
import { lireDestinationPublique, lireDestinationsPubliques, versLePays } from "@/lib/travel/vitrine";

// Page fabriquée à la première visite, puis gardée et refaite au plus toutes les dix minutes (nombre d'offres d'emploi frais).
// Aucune page pays n'est fabriquée pendant la construction du site : elle ne dépend donc jamais du réseau à ce moment-là.
export const revalidate = 600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata(props: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const params = await props.params;
  const d = await lireDestinationPublique(params.code);
  if (!d) return { title: "Destination" };
  const titre = `Partir ${versLePays(d.code, d.nom)}`;
  const description = d.vitrine.accroche || `Études, travail, langue, voyage : les vraies démarches, les vrais montants et les opportunités réelles pour partir ${versLePays(d.code, d.nom)}.`;
  const image = d.vitrine.photos[0]?.og;
  return {
    title: titre,
    description,
    alternates: { canonical: `/destinations/${d.code.toLowerCase()}` },
    openGraph: { title: `${titre} | Smart TRAVEL`, description, type: "website", url: `/destinations/${d.code.toLowerCase()}`, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: titre }] } : {}) },
    twitter: { card: "summary_large_image", title: titre, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function PageUneDestination(props: { params: Promise<{ code: string }> }) {
  const params = await props.params;
  const [d, toutes] = await Promise.all([lireDestinationPublique(params.code), lireDestinationsPubliques()]);
  if (!d) notFound();
  // Quatre autres pays à découvrir : ceux qui ont une photo d'abord, en tournant d'un pays à l'autre.
  const autres = toutes.filter((x) => x.code !== d.code);
  const depart = Math.max(0, toutes.findIndex((x) => x.code === d.code));
  const proposes = [...autres.slice(depart), ...autres.slice(0, depart)].sort((a, b) => Number(Boolean(b.photo)) - Number(Boolean(a.photo))).slice(0, 4);
  return <PageDestination d={d} autres={proposes} />;
}
