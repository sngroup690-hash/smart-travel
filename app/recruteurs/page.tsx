import type { Metadata } from "next";
import { BadgeCheck, Globe2, ShieldCheck, Users } from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { TitreAnime } from "@/components/travel/vitrine/Elements";
import { FormulaireOffre } from "@/components/travel/recruteurs/FormulaireOffre";
import css from "@/components/travel/voyage/voyage.module.css";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Entreprises : publiez votre offre d'emploi",
  description: "Vous recrutez ? Publiez votre offre d'emploi sur Smart TRAVEL pour 1 000 FCFA : elle est vue par des milliers de candidats d'Afrique francophone qui cherchent du travail dans leur pays.",
  alternates: { canonical: "/recruteurs" },
};

// 💼 Page des entreprises qui recrutent (Frank, 19/11/2026) : déposer une offre d'emploi pour 1 000 FCFA (Mobile Money),
// relue avant publication, puis visible dans l'onglet « Dans mon pays » de l'espace des membres.
const ATOUTS = [
  { Icone: Users, titre: "Des candidats motivés", texte: "Des milliers de membres de Smart TRAVEL cherchent un emploi dans leur pays et reçoivent les nouvelles offres." },
  { Icone: Globe2, titre: "Votre offre en tête", texte: "Les offres déposées par les entreprises passent avant les autres dans la liste de leur pays, avec leur propre page." },
  { Icone: BadgeCheck, titre: "1 000 FCFA, une seule fois", texte: "Pas d'abonnement : vous payez l'offre par Mobile Money, les candidats vous contactent directement." },
  { Icone: ShieldCheck, titre: "Relue pour protéger tout le monde", texte: "Chaque offre est vérifiée avant publication. Smart TRAVEL refuse les offres qui demandent de l'argent aux candidats." },
];

export default function PageRecruteurs() {
  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 20% 0%, var(--fond-haut), var(--bg) 70%)" }} />
        <EnTetePublic />
        <div className="relative mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-8 pt-10">
          <p className="text-petit font-semibold uppercase tracking-[0.14em] text-[#FFD400]">Entreprises qui recrutent</p>
          <TitreAnime texte="Trouvez vos prochains employés avec Smart TRAVEL" className="font-titre text-[32px] font-bold leading-tight text-ink sm:text-[46px]" />
          <p className="max-w-[640px] text-[16px] text-ink-muted">
            Publiez votre offre d&apos;emploi pour 1 000 FCFA : elle est vue par les membres de Smart TRAVEL qui cherchent du travail dans votre pays.
          </p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-8 px-4 pb-10">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ATOUTS.map(({ Icone, titre, texte }, i) => (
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
          <h2 className="font-titre text-[22px] font-semibold text-ink">Déposer mon offre</h2>
          <FormulaireOffre />
        </section>
        <PiedPublic />
      </main>
    </div>
  );
}
