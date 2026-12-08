import type { Metadata } from "next";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { TitreAnime } from "@/components/travel/vitrine/Elements";
import { Prudence } from "@/components/travel/voyage/Briques";
import { RechercheTransports } from "@/components/travel/voyage/RechercheTransports";
import css from "@/components/travel/voyage/voyage.module.css";
import { nomPays } from "@/lib/travel/continents";
import { lireTransports, type Transports } from "@/lib/travel/voyage";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Voyager dans le pays",
  description: "Car, train, avion, bateau entre les grandes villes de 24 pays d'Afrique francophone : compagnies, gares, numéros pour réserver, horaires et tarifs publiés.",
  alternates: { canonical: "/transports" },
  openGraph: { title: "Voyager dans le pays | Smart TRAVEL", description: "Toutes les façons d'aller d'une ville à l'autre, avec les numéros pour réserver.", url: "/transports" },
};

const ORDRE = ["CM"];

/** Seulement le pays affiché part vers le téléphone (les autres sont chargés à la demande). */
function duPays(t: Transports, pays: string): Transports {
  return { operateurs: t.operateurs.filter((o) => o.pays === pays), lieux: t.lieux.filter((l) => l.pays === pays), lignes: t.lignes.filter((l) => l.pays === pays) };
}

export default async function PageTransports(props: { searchParams: Promise<{ pays?: string }> }) {
  const searchParams = await props.searchParams;
  const t = await lireTransports();
  const codes = [...new Set(t.lignes.map((l) => l.pays))].sort((a, b) => (ORDRE.indexOf(a) + 1 || 99) - (ORDRE.indexOf(b) + 1 || 99) || nomPays(a).localeCompare(nomPays(b), "fr"));
  const demande = (searchParams.pays ?? "").toUpperCase();
  const pays = codes.includes(demande) ? demande : (codes[0] ?? "CM");

  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 80% 0%, var(--fond-haut), var(--bg) 70%)" }} />
        <div aria-hidden className={css.ciel}>
          <div className={css.trace} />
          <div className={css.avion}>🚌</div>
        </div>
        <EnTetePublic />
        <div className="relative mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-8 pt-10">
          <p className="text-petit font-semibold uppercase tracking-[0.14em] text-[#FFD400]">Car · train · avion · bateau</p>
          <TitreAnime texte="Voyager dans le pays" className="font-titre text-[34px] font-bold leading-tight text-ink sm:text-[48px]" />
          <p className="max-w-[640px] text-[16px] text-ink-muted">
            D&apos;une ville à l&apos;autre : les compagnies, les gares, les numéros pour réserver, et les tarifs quand ils sont publiés. Sinon, on vous donne le numéro à appeler.
          </p>
          <Link href="/sans-visa" className="inline-flex min-h-[48px] items-center gap-2 self-start rounded-champ border border-line px-4 text-[15px] font-semibold text-ink hover:border-green-600">
            <Globe2 size={18} aria-hidden /> Où aller sans visa ?
          </Link>
          <Link href="/transporteurs" className="text-petit font-semibold text-[#FFD400] underline">
            Vous êtes une compagnie de transport ? Devenez partenaire
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-4 pb-10">
        {t.lignes.length ? (
          <RechercheTransports t={duPays(t, pays)} pays={pays} paysDispo={codes.map((c) => ({ code: c, nom: nomPays(c) }))} />
        ) : (
          <p className="carte rounded-carte p-4 text-petit text-ink-muted">Les trajets se chargent. Réessayez dans un instant.</p>
        )}
        <Prudence>
          Les tarifs affichés sont ceux publiés sur Internet à la date indiquée : ils changent souvent (carburant, fêtes, rentrée). Appelez toujours la compagnie avant de partir. Les compagnies marquées « Partenaire » offrent une réduction aux voyageurs Smart TRAVEL et versent une petite commission à Smart TRAVEL ; les autres ne sont liées à Smart TRAVEL d&apos;aucune façon.
        </Prudence>
        <PiedPublic />
      </main>
    </div>
  );
}
