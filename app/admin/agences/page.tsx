import type { Metadata } from "next";
import { AdminAgences } from "@/components/travel/agences/AdminAgences";

export const metadata: Metadata = { title: "Agences partenaires" };

export default function PageAdminAgences() {
  return <AdminAgences />;
}
