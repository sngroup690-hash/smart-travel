import type { Metadata } from "next";
import { PassageLangues } from "@/components/travel/langues/PassageLangues";

export const metadata: Metadata = { title: "Épreuve de langue" };

export default function PagePassage({ params }: { params: { id: string } }) {
  return <PassageLangues id={params.id} />;
}
