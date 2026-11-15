import type { Metadata } from "next";
import { Conseiller } from "@/components/travel/Conseiller";

export const metadata: Metadata = { title: "Conseiller" };

export default function PageConseiller() {
  return <Conseiller />;
}
