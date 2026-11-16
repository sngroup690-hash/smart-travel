import type { Metadata } from "next";
import { EditeurCv } from "@/components/travel/emploi/EditeurCv";

export const metadata: Metadata = { title: "Mon CV" };

export default function PageEditeurCv() {
  return <EditeurCv />;
}
