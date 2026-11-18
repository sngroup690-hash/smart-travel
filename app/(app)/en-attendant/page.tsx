import type { Metadata } from "next";
import { PageEnAttendant } from "@/components/travel/emploi/PageEnAttendant";

export const metadata: Metadata = { title: "En attendant" };

export default function EnAttendantPage() {
  return <PageEnAttendant />;
}
