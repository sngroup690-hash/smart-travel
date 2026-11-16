import type { Metadata } from "next";
import { Briefcase, GraduationCap, Sparkles } from "lucide-react";
import { Compteur, Reveler } from "@/components/travel/vitrine/Animations";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { FondPays, TitreAnime } from "@/components/travel/vitrine/Elements";
import { ListeDestinations } from "@/components/travel/vitrine/ListeDestinations";
import css from "@/components/travel/vitrine/animations.module.css";
import { lireDestinationsPubliques, totaux } from "@/lib/travel/vitrine";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Destinations",
  description: "Où partir étudier, travailler, apprendre une langue ou voyager : les opportunités réelles de chaque pays, avec les montants officiels et des offres d'emploi en direct.",
  alternates: { canonical: "/destinations" },
  openGraph: { title: "Les destinations | Smart TRAVEL", description: "Les opportunités réelles de chaque pays, avec les montants officiels et des offres d'emploi en direct.", url: "/destinations" },
};

export default async function PageDestinations() {
  const destinations = await lireDestinationsPubliques();
  const t = totaux(destinations);
  const photos = destinations.filter((d) => d.photo).slice(0, 6);

  return (
    <div className="min-h-dvh">
      <header className="relative isolate flex min-h-[62svh] flex-col overflow-hidden">
        {photos.length ? (
          <div aria-hidden className="absolute inset-0">
            {photos.map((d, i) => (
              <div key={d.code} className={`absolute inset-0 ${css.diapo}`} style={{ ["--i" as string]: i, ["--n" as string]: photos.length }}>
                <FondPays code={d.code} photo={d.photo} camera priorite={i === 0} />
              </div>
            ))}
          </div>
        ) : (
          <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 30% 10%, var(--fond-haut), var(--bg) 70%)" }} />
        )}
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(4 10 7 / 0.6) 0%, rgb(4 10 7 / 0.35) 40%, var(--bg) 100%)" }} />
        <EnTetePublic surPhoto />
        <div className="relative mx-auto mt-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-10 pt-20">
          <TitreAnime texte="Où voulez-vous partir ?" className="max-w-[18ch] font-titre text-[42px] font-bold leading-[1.04] text-[#ffffff] sm:text-[64px]" />
          <p className="max-w-[52ch] text-[18px] text-[rgba(255,255,255,0.85)]">
            {t.pays} pays, et pour chacun les portes réellement ouvertes : bourses officielles, métiers qui recrutent, offres d&apos;emploi en direct et le vrai budget du départ.
          </p>
          <ul className="flex flex-wrap gap-2">
            {[
              { Icone: Briefcase, valeur: t.offres, libelle: "offres d'emploi réelles en ce moment" },
              { Icone: Sparkles, valeur: t.visa, libelle: "offres dont l'employeur recrute aussi des personnes vivant à l'étranger" },
              { Icone: GraduationCap, valeur: t.formations, libelle: "formations en alternance payées (Allemagne)" },
            ]
              .filter((c) => c.valeur > 0)
              .map(({ Icone, valeur, libelle }) => (
                <li key={libelle} className="inline-flex items-center gap-2 rounded-full bg-[rgba(0,0,0,0.45)] px-3.5 py-2 text-petit text-[#ffffff] backdrop-blur">
                  <Icone aria-hidden size={16} className="text-[#3fe08e]" />
                  <span className="font-titre text-[16px] font-bold">
                    <Compteur valeur={valeur} />
                  </span>{" "}
                  {libelle}
                </li>
              ))}
          </ul>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-4 pb-10 pt-6">
        <ListeDestinations destinations={destinations} />
        <Reveler className="mt-10">
          <PiedPublic />
        </Reveler>
      </main>
    </div>
  );
}
