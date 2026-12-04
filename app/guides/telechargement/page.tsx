import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EnTetePublic } from "@/components/travel/vitrine/Coque";
import { Telechargement } from "@/components/travel/guides/Telechargement";
import { guidesDuSite } from "@/lib/travel/guides-reglages";

export const metadata: Metadata = {
  title: "Télécharger mon guide | Smart TRAVEL",
  robots: { index: false, follow: false },
};

export const revalidate = 60;

export default async function PageTelechargement() {
  const { communs } = await guidesDuSite();
  return (
    <div className="min-h-dvh">
      <header className="bg-[#011A14]">
        <EnTetePublic surPhoto />
      </header>
      <main className="mx-auto w-full max-w-[720px] px-4 pt-8 pb-16">
        <Link href="/guides" className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-petit text-ink-muted hover:text-ink">
          <ArrowLeft aria-hidden size={16} /> Tous les guides
        </Link>
        <h1 className="mb-6 font-titre text-[28px] font-bold text-ink">Votre guide</h1>
        <Telechargement pixel={communs.pixel} />
      </main>
    </div>
  );
}
