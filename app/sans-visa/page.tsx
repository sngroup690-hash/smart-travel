import type { Metadata } from "next";
import Link from "next/link";
import { Bus, Plane } from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { TitreAnime } from "@/components/travel/vitrine/Elements";
import { ListeSansVisa } from "@/components/travel/voyage/ListeSansVisa";
import { Prudence } from "@/components/travel/voyage/Briques";
import css from "@/components/travel/voyage/voyage.module.css";
import { DEPARTS_VOYAGE, nomPays } from "@/lib/travel/continents";
import { lireReglesDepuis } from "@/lib/travel/voyage";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Où aller sans visa ?",
  description: "Tous les pays où vous pouvez aller sans visa, avec un visa à l'arrivée ou un visa en ligne, depuis le Cameroun et l'Afrique francophone : durée, frais, contacts, sources officielles.",
  alternates: { canonical: "/sans-visa" },
  openGraph: { title: "Où aller sans visa ? | Smart TRAVEL", description: "Les pays ouverts à votre passeport, avec la durée, les frais et les contacts sur place.", url: "/sans-visa" },
};

export default async function PageSansVisa({ searchParams }: { searchParams: { depart?: string } }) {
  const demande = (searchParams.depart ?? "CM").toUpperCase();
  const choix = DEPARTS_VOYAGE.find((p) => p.code === demande) ?? DEPARTS_VOYAGE[0];
  const pays = { code: choix.code, nom: nomPays(choix.code) };
  const regles = await lireReglesDepuis(pays.code);
  const sansVisa = regles.filter((r) => r.regime === "libre").length;
  const facile = regles.filter((r) => r.regime === "arrivee" || r.regime === "evisa" || r.regime === "ave").length;

  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 20% 0%, var(--fond-haut), var(--bg) 70%)" }} />
        <div aria-hidden className={css.ciel}>
          <div className={css.trace} />
          <div className={css.avion}>✈️</div>
        </div>
        <EnTetePublic />
        <div className="relative mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-8 pt-10">
          <p className="text-petit font-semibold uppercase tracking-[0.14em] text-[#FFD400]">Voyager avec son passeport</p>
          <TitreAnime texte="Où aller sans visa ?" className="font-titre text-[34px] font-bold leading-tight text-ink sm:text-[48px]" />
          <p className="max-w-[640px] text-[16px] text-ink-muted">
            Avec un passeport {pays.nom === "Cameroun" ? "camerounais" : `de ${pays.nom}`}, voici les pays ouverts : {sansVisa} sans visa et {facile} avec un visa à l&apos;arrivée ou en ligne. Pour chacun : la durée, les frais, les papiers et
            les contacts sur place.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/billet" className="bouton-or inline-flex min-h-[48px] items-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
              <Plane size={18} aria-hidden /> Acheter mon billet
            </Link>
            <Link href="/transports" className="inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-4 text-[15px] font-semibold text-ink hover:border-green-600">
              <Bus size={18} aria-hidden /> Voyager dans le pays
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-4 pb-10">
        {regles.length ? (
          <ListeSansVisa regles={regles} depart={pays.code} departs={DEPARTS_VOYAGE.map((p) => ({ code: p.code, nom: nomPays(p.code) })).sort((a, b) => a.nom.localeCompare(b.nom, "fr"))} />
        ) : (
          <p className="carte rounded-carte p-4 text-petit text-ink-muted">La liste de ce pays se charge. Réessayez dans un instant.</p>
        )}

        <Prudence>
          Les règles d&apos;entrée changent. Les fiches « Source officielle » ont été lues sur le site d&apos;un gouvernement ou d&apos;une organisation régionale (CEMAC, CEDEAO) ; les fiches « À confirmer » viennent d&apos;une
          liste ouverte mise à jour chaque mois. Avant d&apos;acheter un billet, vérifiez toujours avec la compagnie aérienne et l&apos;ambassade. Il faut presque partout un passeport valable au moins 6 mois et, souvent, le carnet
          de vaccination contre la fièvre jaune. Smart TRAVEL ne délivre pas de visa et n&apos;en promet aucun.
        </Prudence>
        <PiedPublic />
      </main>
    </div>
  );
}
