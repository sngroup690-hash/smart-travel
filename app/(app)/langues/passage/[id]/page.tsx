import type { Metadata } from "next";
import { PassageLangues } from "@/components/travel/langues/PassageLangues";

export const metadata: Metadata = { title: "Épreuve de langue" };

export default async function PagePassage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <PassageLangues id={params.id} />;
}
