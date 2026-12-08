import type { Metadata } from "next";
import { DemandeBillet } from "@/components/travel/agences/DemandeBillet";

// Côté voyageur : demander son billet d'avion à une agence partenaire validée (référence « ST-… »).
export const metadata: Metadata = {
  title: "Billet d'avion",
  description: "Achetez votre billet d'avion auprès d'une agence de voyage partenaire vérifiée par Smart TRAVEL : elle vous fait ses propositions sur WhatsApp.",
  alternates: { canonical: "/billet" },
};

export default async function PageBillet(props: { searchParams: Promise<{ destination?: string | string[] }> }) {
  const searchParams = await props.searchParams;
  const brut = Array.isArray(searchParams.destination) ? searchParams.destination[0] : searchParams.destination;
  const destination = brut && /^[A-Za-z]{2}$/.test(brut) ? brut.toUpperCase() : null;
  return <DemandeBillet destinationDepart={destination} />;
}
