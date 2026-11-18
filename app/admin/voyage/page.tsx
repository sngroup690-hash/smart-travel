import type { Metadata } from "next";
import { AdminVoyage } from "@/components/travel/admin/AdminVoyage";

export const metadata: Metadata = { title: "Voyage" };

export default function PageAdminVoyage() {
  return <AdminVoyage />;
}
