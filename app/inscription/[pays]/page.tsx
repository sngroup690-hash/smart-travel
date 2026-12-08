import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TunnelTravel } from "@/components/travel/tunnel/TunnelTravel";
import { DESTINATIONS } from "@/lib/travel/pays";
import { lireDestinationPublique, lireDestinationsPubliques, lireOffresALaUne, versLePays, type OffreUne } from "@/lib/travel/vitrine";
import { apercuPartage } from "@/lib/travel/apercu";

// Page de pub d'un pays (/inscription/ca, /inscription/lu, /inscription/au…) : même tunnel, titre et photo du pays,
// et après l'inscription le groupe WhatsApp de ce pays (réglage « groupe_tunnel_ca »…, sinon le groupe général).
export const revalidate = 600;
export const dynamicParams = false;

type Params = { params: Promise<{ pays: string }> };

export function generateStaticParams() {
  return DESTINATIONS.map((d) => ({ pays: d.code.toLowerCase() }));
}

function destination(code: string) {
  return DESTINATIONS.find((d) => d.code === code.toUpperCase()) ?? null;
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;
  const d = destination(params.pays);
  if (!d) return {};
  const ou = versLePays(d.code, d.nom);
  const texte = `Études, travail ou langues ${ou} : ce qui est possible pour vous, les vrais montants en FCFA et chaque démarche dans l'ordre. Sans agent, sans intermédiaire.`;
  return {
    title: `Partir ${ou} avec un vrai plan`,
    description: texte,
    ...apercuPartage({ titre: `Partir étudier ou travailler ${ou}`, texte, adresse: `/inscription/${d.code.toLowerCase()}` }),
  };
}

export default async function InscriptionPays(props: Params) {
  const params = await props.params;
  const d = destination(params.pays);
  if (!d) notFound();
  const [destinations, offres, vitrine] = await Promise.all([
    lireDestinationsPubliques().catch(() => []),
    lireOffresALaUne(40).catch(() => []),
    lireDestinationPublique(d.code).catch(() => null),
  ]);
  // Les vraies offres du pays d'abord (sans leur lien : on postule depuis son espace, après l'inscription).
  const offresPays: OffreUne[] = (vitrine?.offres.exemples ?? []).map((o) => ({ destination: d.code, titre: o.titre, employeur: o.employeur, lieu: o.lieu, visa: o.visa, publieeLe: o.publieeLe }));
  return <TunnelTravel destinations={destinations} offres={[...offresPays, ...offres]} pays={d.code} />;
}
