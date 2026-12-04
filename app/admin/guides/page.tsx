import type { Metadata } from "next";
import { AdminGuides } from "@/components/travel/admin/AdminGuides";

export const metadata: Metadata = { title: "Guides" };

export default function PageAdminGuides() {
  return <AdminGuides />;
}
