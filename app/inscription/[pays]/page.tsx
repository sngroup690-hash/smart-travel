import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TunnelTravel } from "@/components/travel/tunnel/TunnelTravel";
import { DESTINATIONS } from "@/lib/travel/pays";
import { lireDestinationsPubliques, versLePays } from "@/lib/travel/vitrine";

// Page de pub d'un pays (/inscription/ca, /inscription/lu, /inscription/au…) : même tunnel, titre et photo du pays,
// et après l'inscription le groupe WhatsApp de ce pays (réglage « groupe_tunnel_ca »…, sinon le groupe général).
export const revalidate = 600;
export const dynamicParams = false;

type Params = { params: { pays: string } };

export function generateStaticParams() {
  return DESTINATIONS.map((d) => ({ pays: d.code.toLowerCase() }));
}

function destination(code: string) {
  return DESTINATIONS.find((d) => d.code === code.toUpperCase()) ?? null;
}

export function generateMetadata({ params }: Params): Metadata {
  const d = destination(params.pays);
  if (!d) return {};
  const ou = versLePays(d.code, d.nom);
  return {
    title: `Partir ${ou} avec un vrai plan`,
    description: `Études, travail ou langues ${ou} : ce qui est possible pour vous, les vrais montants en FCFA et chaque démarche dans l'ordre. Sans agent, sans intermédiaire.`,
  };
}

export default async function InscriptionPays({ params }: Params) {
  const d = destination(params.pays);
  if (!d) notFound();
  const destinations = await lireDestinationsPubliques().catch(() => []);
  return <TunnelTravel destinations={destinations} pays={d.code} />;
}
