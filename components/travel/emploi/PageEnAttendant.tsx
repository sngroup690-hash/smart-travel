"use client";

// « En attendant » dans le menu (Frank, 18/11/2026) : « quand les gens commencent leur procédure, ça ne commence pas
// à l'instant T ». Cette page le dit tout de suite, puis donne quoi faire pendant ce temps : l'anglais, le CV,
// et les opportunités de son pays (nos formations en premier, contenu de l'onglet Emploi → « En attendant »).

import Link from "next/link";
import { ArrowRight, FileText, Hourglass, Languages } from "lucide-react";
import { EnAttendant } from "./EnAttendant";

const ACTIONS = [
  { href: "/langues", titre: "Apprendre l'anglais", texte: "En jouant, 5 à 15 minutes par jour : c'est souvent la langue demandée par l'école, l'employeur ou le visa.", Icone: Languages },
  { href: "/emploi/cv", titre: "Préparer mon CV", texte: "Au format attendu par le pays, prêt à envoyer dès que les offres arrivent.", Icone: FileText },
] as const;

export function PageEnAttendant() {
  return (
    <div className="flex flex-col gap-5">
      <section className="attente-entree carte relative overflow-hidden rounded-carte p-5">
        <span aria-hidden className="attente-sablier absolute -right-3 -top-3 flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Hourglass size={34} />
        </span>
        <p className="text-mention font-bold uppercase tracking-[0.18em] text-green-700">En attendant</p>
        <h1 className="titre-lueur mt-1 max-w-[22ch] text-[26px] leading-tight">Votre départ se prépare : ne perdez pas ce temps</h1>
        <p className="mt-2 max-w-[60ch] text-petit text-ink-muted">
          Une procédure de voyage ne commence pas le jour où vous la lancez. La réponse de l&apos;école ou de l&apos;employeur, le
          rendez-vous au consulat, le visa : tout cela prend des semaines, souvent des mois. Ce temps d&apos;attente, utilisez-le
          pour arriver prêt : parler la langue, avoir un CV solide, et gagner de l&apos;argent ou un diplôme dans votre pays.
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {ACTIONS.map(({ href, titre, texte, Icone }, i) => (
          <Link key={href} href={href} style={{ animationDelay: `${120 + i * 90}ms` }} className="attente-entree carte flex items-center gap-3 rounded-carte p-4 transition hover:-translate-y-0.5 hover:border-green-600">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
              <Icone aria-hidden size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{titre}</span>
              <span className="block text-petit text-ink-muted">{texte}</span>
            </span>
            <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
          </Link>
        ))}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-titre text-[19px] font-semibold text-ink">Les opportunités dans votre pays</h2>
        <EnAttendant />
      </section>
    </div>
  );
}
