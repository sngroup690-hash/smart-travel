import type { Metadata } from "next";
import { GuideOffert } from "@/components/travel/GuideOffert";

export const metadata: Metadata = { title: "Mon guide pratique offert" };

export default function PageGuideOffert() {
  return <GuideOffert />;
}
