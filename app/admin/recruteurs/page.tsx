import type { Metadata } from "next";
import { AdminRecruteurs } from "@/components/travel/recruteurs/AdminRecruteurs";

export const metadata: Metadata = { title: "Offres des recruteurs" };

export default function PageAdminRecruteurs() {
  return <AdminRecruteurs />;
}
