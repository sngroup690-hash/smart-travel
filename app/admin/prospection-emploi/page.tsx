import type { Metadata } from "next";
import { ProspectionEmploi } from "@/components/travel/admin/ProspectionEmploi";

export const metadata: Metadata = { title: "Prospection emploi" };

// Les entreprises qui recrutent en ce moment, à inviter à publier leurs offres sur Smart Travel (19/11/2026).
export default function PageProspectionEmploi() {
  return <ProspectionEmploi />;
}
