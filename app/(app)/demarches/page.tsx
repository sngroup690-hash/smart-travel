import type { Metadata } from "next";
import { Demarches } from "@/components/travel/Demarches";

export const metadata: Metadata = { title: "Démarches locales" };

export default function PageDemarches() {
  return <Demarches />;
}
