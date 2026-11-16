import type { Metadata } from "next";
import { ListeGuides } from "@/components/travel/guide/ListeGuides";

export const metadata: Metadata = { title: "Guides des destinations" };

export default function PageGuides() {
  return <ListeGuides />;
}
