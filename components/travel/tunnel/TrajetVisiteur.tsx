"use client";

// Le trajet du haut de la page de pub, adapté à la personne (demande de Frank, 16/11/2026) :
// départ = son pays (lu par le témoin « tv_pays_visiteur » posé par middleware.ts), arrivée = le pays de la page
// ou, sur la page générale, plusieurs destinations qui défilent (Canada, Belgique, Irlande…).
// Le pays détecté devient aussi le pays de départ du questionnaire s'il n'est pas encore choisi.

import { useEffect, useState } from "react";
import { useSession } from "@/components/travel/Session";
import css from "@/components/travel/vitrine/animations.module.css";
import { departDuVisiteur, type Escale } from "@/lib/travel/tunnel";

export type { Escale };

const DEPART_PAR_DEFAUT: Escale = { ville: "Douala", pays: "Cameroun" };

function Point({ escale, cote }: { escale: Escale; cote: "depart" | "arrivee" }) {
  return (
    <div className={`min-w-0 ${cote === "arrivee" ? "text-right" : "text-left"}`}>
      <p className="text-mention uppercase tracking-wider text-[rgba(255,255,255,0.60)]">{cote === "depart" ? "Départ" : "Arrivée"}</p>
      <p className="truncate font-titre text-[18px] font-bold leading-tight text-[#ffffff] sm:text-[22px]">{escale.ville}</p>
      <p className="truncate text-mention text-[rgba(255,255,255,0.75)]">{escale.pays}</p>
    </div>
  );
}

export function TrajetVisiteur({ arrivees }: { arrivees: Escale[] }) {
  const s = useSession();
  const { changer, pret, reponses } = s;
  const [depart, setDepart] = useState<Escale>(DEPART_PAR_DEFAUT);
  const [n, setN] = useState(0);

  useEffect(() => {
    const trouve = departDuVisiteur(document.cookie);
    if (trouve) setDepart(trouve.escale);
  }, []);

  // Pays de départ du questionnaire, seulement s'il est encore vide (après la relecture du téléphone).
  useEffect(() => {
    if (!pret || reponses.paysDepart) return;
    const trouve = departDuVisiteur(document.cookie);
    if (trouve) changer({ paysDepart: trouve.code });
  }, [pret, reponses.paysDepart, changer]);

  // Plusieurs destinations : une nouvelle à chaque passage de l'avion.
  useEffect(() => {
    if (arrivees.length < 2) return;
    const minuteur = window.setInterval(() => setN((i) => (i + 1) % arrivees.length), 3600);
    return () => window.clearInterval(minuteur);
  }, [arrivees.length]);

  const arrivee = arrivees[n % Math.max(arrivees.length, 1)] ?? { ville: "Votre destination", pays: "" };

  return (
    <div className="flex max-w-[460px] items-center gap-3" aria-label={`Départ ${depart.ville}, ${depart.pays}. Arrivée ${arrivee.ville}${arrivee.pays ? `, ${arrivee.pays}` : ""}.`}>
      <Point escale={depart} cote="depart" />
      <svg viewBox="0 0 160 52" className="h-[40px] w-[110px] shrink-0 text-[#3fe08e] sm:h-[52px] sm:w-[160px]" aria-hidden>
        <path id="vol-tunnel" d="M8 46 Q80 -16 152 46" fill="none" stroke="currentColor" strokeWidth="2.5" className={css.trajet} />
        <circle cx="8" cy="46" r="4" fill="#ffd43b" />
        <circle cx="152" cy="46" r="4" fill="currentColor" />
        <g>
          <path d="M0 -5 L10 0 L0 5 L2 0 Z" fill="#ffffff" />
          <animateMotion dur="3.6s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
            <mpath href="#vol-tunnel" />
          </animateMotion>
        </g>
      </svg>
      <div key={n} className={`min-w-0 ${css.mot}`} style={{ ["--i" as string]: 0 }}>
        <Point escale={arrivee} cote="arrivee" />
      </div>
    </div>
  );
}
