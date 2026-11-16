import type { Metadata } from "next";
import { PageCadeau } from "@/components/travel/tunnel/PageCadeau";

// Le lien posé dans le groupe WhatsApp de Smart TRAVEL (tunnel du 16/11/2026) : il ouvre l'accès gratuit
// de la période, une seule fois par compte, et l'annonce (« c'est gratuit pour vous pendant 7 jours »).
export const metadata: Metadata = {
  title: "Votre accès",
  description: "Votre accès complet à Smart TRAVEL : feuille de route, conseiller, guides, emploi et langues.",
  robots: { index: false },
};

export default function Cadeau() {
  return <PageCadeau />;
}
