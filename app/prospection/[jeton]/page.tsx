import type { Metadata } from "next";
import { Logo, NOM } from "@/components/travel/Coque";
import { ListeACocher } from "@/components/travel/voyage/ListeACocher";

// Liste de prospection à cocher : lien secret de Frank (envoyé dans ses « Messages enregistrés » Telegram), jamais indexé.
export const metadata: Metadata = { title: "Prospection à cocher", robots: { index: false, follow: false } };

export default async function PageProspectionACocher(props: { params: Promise<{ jeton: string }> }) {
  const params = await props.params;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col gap-4 px-4 pb-10 pt-safe">
      <div className="flex items-center gap-2 pt-4">
        <Logo taille={30} />
        <div>
          <p className="font-titre text-[17px] font-semibold text-ink">Compagnies à contacter</p>
          <p className="text-mention text-ink-muted">{NOM} · envoyez le message, puis cochez « Validé »</p>
        </div>
      </div>
      <ListeACocher jeton={params.jeton} />
    </main>
  );
}
