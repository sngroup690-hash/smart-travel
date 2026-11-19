import type { Metadata } from "next";
import { BadgePercent, CalendarClock, HandCoins, PhoneCall } from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { TitreAnime } from "@/components/travel/vitrine/Elements";
import { CandidatureTransporteur } from "@/components/travel/voyage/CandidatureTransporteur";
import css from "@/components/travel/voyage/voyage.module.css";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Compagnies de transport : devenez partenaire",
  description: "Agences de voyage routières, trains, bateaux : mettez vos tarifs et horaires à jour gratuitement sur Smart TRAVEL et recevez des voyageurs qui réservent chez vous.",
  alternates: { canonical: "/transporteurs" },
};

const ETAPES = [
  { Icone: CalendarClock, titre: "Vos tarifs à jour, par vous", texte: "Un espace gratuit, sur téléphone : vous changez vos prix, vos horaires et vos trajets quand vous voulez. Plus de « tarif non affiché »." },
  { Icone: PhoneCall, titre: "Les voyageurs vous appellent", texte: "Ils trouvent votre compagnie en cherchant « De … vers … », vous appellent ou vous écrivent sur WhatsApp, et réservent chez vous." },
  { Icone: BadgePercent, titre: "Une petite réduction pour eux", texte: "Vous choisissez une réduction pour les voyageurs Smart TRAVEL (par exemple 500 F). Votre compagnie passe devant, avec le badge « Partenaire »." },
  { Icone: HandCoins, titre: "Une commission seulement si ça marche", texte: "Smart TRAVEL touche 500 F par passager venu par nous, payés chaque semaine par Mobile Money. Aucun voyageur, rien à payer." },
];

export default function PageTransporteurs() {
  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 20% 0%, var(--fond-haut), var(--bg) 70%)" }} />
        <div aria-hidden className={css.ciel}>
          <div className={css.trace} />
          <div className={css.avion}>🚌</div>
        </div>
        <EnTetePublic />
        <div className="relative mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-8 pt-10">
          <p className="text-petit font-semibold uppercase tracking-[0.14em] text-[#FFD400]">Agences de voyage · trains · bateaux</p>
          <TitreAnime texte="Remplissez vos cars avec Smart TRAVEL" className="font-titre text-[32px] font-bold leading-tight text-ink sm:text-[46px]" />
          <p className="max-w-[640px] text-[16px] text-ink-muted">
            Chaque jour, des voyageurs d&apos;Afrique francophone cherchent comment aller d&apos;une ville à l&apos;autre sur Smart TRAVEL. Mettez vos tarifs à jour gratuitement et recevez leurs réservations.
          </p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-8 px-4 pb-10">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ETAPES.map(({ Icone, titre, texte }, i) => (
            <li key={titre} className={`${css.entre} carte flex gap-3 rounded-carte p-4`} style={{ ["--i" as string]: i }}>
              <Icone size={24} aria-hidden className="mt-0.5 shrink-0 text-[#FFD400]" />
              <span className="flex flex-col gap-1">
                <span className="font-titre text-[17px] font-semibold text-ink">{titre}</span>
                <span className="text-petit text-ink-muted">{texte}</span>
              </span>
            </li>
          ))}
        </ul>
        <section className="flex flex-col gap-3">
          <h2 className="font-titre text-[22px] font-semibold text-ink">Je veux devenir partenaire</h2>
          <p className="text-petit text-ink-muted">Laissez vos coordonnées : Frank Simo vous écrit sur WhatsApp avec le lien de votre espace.</p>
          <CandidatureTransporteur />
        </section>
        <PiedPublic />
      </main>
    </div>
  );
}
