import type { Metadata } from "next";
import { Abonnement } from "@/components/travel/Abonnement";

export const metadata: Metadata = { title: "Abonnement" };

export default function PageAbonnement() {
  return <Abonnement />;
}
