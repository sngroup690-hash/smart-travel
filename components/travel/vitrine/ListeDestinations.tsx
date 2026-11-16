"use client";

// Toutes les destinations, à trier selon le projet : étudier, travailler, apprendre la langue, voyager.

import { useMemo, useState } from "react";
import { Puce } from "@/components/ui/base";
import type { Projet } from "@/lib/travel/types";
import { NOMS_PROJETS, type ResumeDestination } from "@/lib/travel/vitrine";
import { Reveler } from "./Animations";
import { CartePays } from "./Elements";

const FILTRES: { cle: Projet | "TOUS"; nom: string }[] = [
  { cle: "TOUS", nom: "Toutes" },
  { cle: "ETUDES", nom: NOMS_PROJETS.ETUDES.titre },
  { cle: "TRAVAIL", nom: NOMS_PROJETS.TRAVAIL.titre },
  { cle: "LANGUE", nom: NOMS_PROJETS.LANGUE.titre },
  { cle: "TOURISME", nom: NOMS_PROJETS.TOURISME.titre },
];

export function ListeDestinations({ destinations }: { destinations: ResumeDestination[] }) {
  const [filtre, setFiltre] = useState<Projet | "TOUS">("TOUS");
  const visibles = useMemo(() => {
    const l = filtre === "TOUS" ? destinations : destinations.filter((d) => d.projets.includes(filtre));
    // Pour « Travailler », les pays qui ont le plus d'offres réelles d'abord.
    return filtre === "TRAVAIL" ? [...l].sort((a, b) => b.offres - a.offres) : l;
  }, [destinations, filtre]);

  return (
    <div className="flex flex-col gap-5">
      <div role="toolbar" aria-label="Trier selon le projet" className="flex flex-wrap gap-2">
        {FILTRES.map((f) => (
          <Puce key={f.cle} active={filtre === f.cle} onClick={() => setFiltre(f.cle)}>
            {f.nom}
          </Puce>
        ))}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((d, i) => (
          <Reveler key={d.code} comme="li" delai={(i % 3) * 80}>
            <CartePays d={d} priorite={i < 3} large />
          </Reveler>
        ))}
      </ul>
      {!visibles.length ? <p className="text-petit text-ink-muted">Aucune destination pour ce projet pour l&apos;instant.</p> : null}
    </div>
  );
}
