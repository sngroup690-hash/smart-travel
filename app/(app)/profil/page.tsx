import type { Metadata } from "next";
import { Profil } from "@/components/travel/Profil";

export const metadata: Metadata = { title: "Profil" };

export default function PageProfil() {
  return <Profil />;
}
