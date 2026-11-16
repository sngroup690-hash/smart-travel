import type { Metadata } from "next";
import { Videos } from "@/components/travel/langues/jeu/Videos";

export const metadata: Metadata = { title: "Séries et vidéos" };

export default function PageVideos() {
  return <Videos />;
}
