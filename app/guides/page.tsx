import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ChevronRight, Globe, ShieldCheck, Sparkles } from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { Reveler } from "@/components/travel/vitrine/Animations";
import { CouvertureLivre, DrapeauxGuide } from "@/components/travel/guides/CouvertureLivre";
import { prixFormate } from "@/lib/travel/guides-ebooks";
import { guidesDuSite } from "@/lib/travel/guides-reglages";
import { VueGuide } from "@/components/travel/guides/Achat";

export const metadata: Metadata = {
  title: "Guides Pratiques d'Immigration | Smart TRAVEL",
  description:
    "Les guides PDF les plus complets pour immigrer sans agence : Luxembourg, Allemagne, Canada, Australie et 120 pays. Démarches, budget réel, visa étape par étape.",
  alternates: { canonical: "/guides" },
  openGraph: {
    title: "Guides Pratiques d'Immigration | Smart TRAVEL",
    description: "Immigrez sans agence : guides PDF pas à pas avec les vrais montants et les démarches officielles.",
    url: "/guides",
  },
};

export const revalidate = 60;

export default async function PageGuides() {
  const { guides: tous, communs } = await guidesDuSite();
  const guides = tous.filter((g) => !g.masque);
  const enAvant = guides.filter((g) => g.enAvant);
  const autres = guides.filter((g) => !g.enAvant);

  return (
    <div className="min-h-dvh">
      <VueGuide pixel={communs.pixel} />
      {/* En-tête avec fond */}
      <header className="relative isolate flex min-h-[52svh] flex-col overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 90% at 30% 10%, var(--fond-haut), var(--bg) 70%)",
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgb(4 10 7 / 0.4) 0%, var(--bg) 100%)",
          }}
        />
        <EnTetePublic surPhoto />
        <div className="relative mx-auto mt-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-10 pt-20">
          <p className="flex items-center gap-2 text-petit font-semibold tracking-wide text-green-700 uppercase">
            <BookOpen aria-hidden size={16} />
            Smart Travel Guide
          </p>
          <h1 className="max-w-[20ch] font-titre text-[36px] font-bold leading-[1.08] text-[#ffffff] sm:text-[52px]">
            Immigrez sans agence, guide en main
          </h1>
          <p className="max-w-[52ch] text-[17px] leading-relaxed text-[rgba(255,255,255,0.80)]">
            Des guides PDF complets, écrits pour les Africains qui veulent partir étudier, travailler ou
            s&apos;installer à l&apos;étranger. Chaque démarche, chaque montant, chaque lien officiel.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {[
              { Icone: ShieldCheck, texte: "Sources officielles vérifiées" },
              { Icone: Globe, texte: `${guides.length} guides disponibles` },
              { Icone: Sparkles, texte: "Paiement Mobile Money" },
            ].map(({ Icone, texte }) => (
              <li
                key={texte}
                className="inline-flex items-center gap-2 rounded-full bg-[rgba(0,0,0,0.45)] px-3.5 py-2 text-petit text-[#ffffff] backdrop-blur"
              >
                <Icone aria-hidden size={16} className="text-[#3fe08e]" />
                {texte}
              </li>
            ))}
          </ul>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-8">
        {/* Guide en avant */}
        {enAvant.map((g) => (
          <Link
            key={g.slug}
            href={`/guides/${g.slug}`}
            className="carte-phare group mb-8 flex flex-col overflow-hidden rounded-carte sm:flex-row"
          >
            <div
              className="relative shrink-0 px-16 pt-9 pb-4 sm:w-[300px] sm:px-10"
              style={{ background: "radial-gradient(90% 80% at 50% 20%, #0B3D2E, #011A14 80%)" }}
            >
              <CouvertureLivre guide={g} priorite className="max-w-[220px]" />
              {g.badge ? (
                <span className="absolute top-3 left-3 rounded-full bg-[#FFD400] px-3 py-1 text-mention font-bold text-[#011A14]">
                  {g.badge}
                </span>
              ) : null}
            </div>
            <div className="flex flex-1 flex-col justify-center gap-2 p-5 sm:p-6">
              <p className="text-mention font-semibold text-green-700 uppercase tracking-wide">
                {g.sousTitre}
              </p>
              <h2 className="font-titre text-[22px] font-bold text-ink sm:text-[26px]">
                {g.titre}
              </h2>
              <p className="text-petit leading-relaxed text-ink-muted line-clamp-3">
                {g.description}
              </p>
              <div className="mt-2 flex items-center gap-3">
                <span className="font-titre text-[22px] font-bold text-green-700">
                  {prixFormate(g.prix)}
                </span>
                <span className="inline-flex items-center gap-1 text-petit font-semibold text-ink-muted group-hover:text-green-700 transition-colors">
                  Voir le guide <ChevronRight aria-hidden size={16} />
                </span>
              </div>
            </div>
          </Link>
        ))}

        {/* Grille des autres guides */}
        <h2 className="mb-5 font-titre text-[22px] font-bold text-ink">
          Tous les guides
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {autres.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/guides/${g.slug}`}
                className="carte group flex h-full flex-col overflow-hidden rounded-carte transition-colors hover:border-green-600"
              >
                <div
                  className="relative px-14 pt-8 pb-3"
                  style={{ background: "radial-gradient(90% 80% at 50% 20%, #0B3D2E, #011A14 80%)" }}
                >
                  <CouvertureLivre guide={g} className="max-w-[190px]" />
                  {g.badge ? (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#FFD400] px-2.5 py-0.5 text-mention font-bold text-[#011A14]">
                      {g.badge}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <div className="flex items-center gap-1.5">
                    <DrapeauxGuide codes={g.drapeaux} />
                    <span className="text-mention text-ink-muted">{g.sousTitre}</span>
                  </div>
                  <h3 className="font-titre text-[17px] font-semibold text-ink leading-snug">
                    {g.titre}
                  </h3>
                  <p className="text-mention leading-relaxed text-ink-muted line-clamp-2">
                    {g.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <span className="font-titre text-[18px] font-bold text-green-700">
                      {prixFormate(g.prix)}
                    </span>
                    <ChevronRight
                      aria-hidden
                      size={18}
                      className="text-ink-muted transition-colors group-hover:text-green-700"
                    />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        {/* Bas de page */}
        <Reveler className="mt-14">
          <PiedPublic />
        </Reveler>
      </main>
    </div>
  );
}
