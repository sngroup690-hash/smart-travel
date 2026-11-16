import type { Metadata } from "next";
import { VueEnsemble } from "@/components/travel/admin/VueEnsemble";

export const metadata: Metadata = { title: "Vue d'ensemble" };

export default function PageAdmin() {
  return <VueEnsemble />;
}
