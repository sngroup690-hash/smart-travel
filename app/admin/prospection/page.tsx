import type { Metadata } from "next";
import { ProspectionTransport } from "@/components/travel/admin/ProspectionTransport";

export const metadata: Metadata = { title: "Prospection" };

export default function PageProspection() {
  return <ProspectionTransport />;
}
