import type { Metadata } from "next";
import { Contenu } from "@/components/travel/admin/Contenu";

export const metadata: Metadata = { title: "Contenu" };

export default function PageContenu() {
  return <Contenu />;
}
