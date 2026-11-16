import type { Metadata } from "next";
import { EspaceEmploi } from "@/components/travel/emploi/EspaceEmploi";

export const metadata: Metadata = { title: "Emploi" };

export default function PageEmploi() {
  return <EspaceEmploi />;
}
