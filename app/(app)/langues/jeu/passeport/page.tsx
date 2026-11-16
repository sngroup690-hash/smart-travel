import type { Metadata } from "next";
import { Passeport } from "@/components/travel/langues/jeu/Passeport";

export const metadata: Metadata = { title: "Mon passeport de langue" };

export default function PagePasseport() {
  return <Passeport />;
}
