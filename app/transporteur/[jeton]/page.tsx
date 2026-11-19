import type { Metadata } from "next";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { EspaceTransporteurPage } from "@/components/travel/voyage/EspaceTransporteur";

// Espace d'une compagnie de transport : lien personnel envoyé par Smart TRAVEL, jamais indexé.
export const metadata: Metadata = { title: "Espace compagnie", robots: { index: false, follow: false } };

export default function PageEspaceTransporteur({ params }: { params: { jeton: string } }) {
  return (
    <div className="min-h-dvh">
      <EnTetePublic />
      <main className="mx-auto flex w-full max-w-[860px] flex-col gap-6 px-4 pb-10 pt-4">
        <EspaceTransporteurPage jeton={params.jeton} />
        <PiedPublic />
      </main>
    </div>
  );
}
