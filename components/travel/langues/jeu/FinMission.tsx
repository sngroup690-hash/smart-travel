"use client";

// La fin d'une mission : les miles gagnés, la série de jours, les tampons, puis la suite.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Flame, Plane, Share2, Stamp, Target, Ticket } from "lucide-react";
import { Bouton, Carte } from "@/components/ui/base";
import { limiteAtteinte, prochainRang } from "@/lib/travel/langues/jeu/composer";
import { NOMS_GENRES, statutDe, tampon } from "@/lib/travel/langues/jeu/regles";
import type { Mission, Suite } from "@/lib/travel/langues/jeu/types";
import { CarteLimite, rebondir, useCompteur } from "./outils";

function Ligne({ Icone, titre, detail, droite }: { Icone: typeof Flame; titre: string; detail?: string; droite?: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Icone aria-hidden size={20} className="shrink-0 text-green-700" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{titre}</span>
        {detail ? <span className="block text-mention text-ink-muted">{detail}</span> : null}
      </span>
      {droite ? <span className="montant shrink-0 font-semibold text-ink">{droite}</span> : null}
    </li>
  );
}

export function FinMission({ suite, mission }: { suite: Suite; mission: Mission }) {
  const etat = suite.etat;
  const total = suite.miles + suite.primeSerie + suite.primeObjectif;
  const compteur = useCompteur(total);
  const refTotal = useRef<HTMLParagraphElement>(null);
  const [partage, setPartage] = useState(false);

  useEffect(() => {
    rebondir(refTotal.current);
    setPartage(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const prochain = etat ? prochainRang(etat) : null;
  const limite = etat ? limiteAtteinte(etat) : false;
  const faites = etat?.aujourdhui.missions.length ?? 0;
  const objectif = etat?.objectif ?? 0;
  const statut = statutDe(etat?.miles ?? 0);
  const genre = NOMS_GENRES[mission.genre];

  async function partager() {
    try {
      await navigator.share({
        title: "Smart TRAVEL",
        text: `Mon vol du jour sur Smart TRAVEL : ${suite.justes} sur ${suite.total} au jeu « ${genre.nom} »${etat && etat.serie > 1 ? `, ${etat.serie} jours de suite` : ""}.`,
        url: "https://travel.smartbookcm.com/langues",
      });
    } catch {
      // Partage annulé : rien à faire.
    }
  }

  if (suite.dejaFaite) {
    return (
      <div className="flex flex-col gap-4">
        <Carte phare className="flex flex-col gap-2 text-center">
          <h1 className="titre-lueur text-[24px]">Mission rejouée</h1>
          <p className="text-petit leading-relaxed text-ink-muted">Cette mission a déjà rapporté ses miles aujourd&apos;hui. La rejouer reste un bon entraînement.</p>
        </Carte>
        <Link href="/langues/jeu" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
          Revenir au vol du jour
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Carte phare className="flex flex-col items-center gap-1 py-7 text-center">
        <p className="text-petit text-ink-muted">{suite.parfait ? "Sans aucune faute" : suite.justes === 0 ? "Mission terminée" : "Mission réussie"}</p>
        <p ref={refTotal} className="montant font-titre text-[48px] font-semibold leading-none text-ink">
          +{compteur}
        </p>
        <p className="flex items-center gap-1.5 text-petit font-semibold text-green-700">
          <Plane aria-hidden size={16} /> miles
        </p>
      </Carte>

      <Carte>
        <ul className="divide-y divide-line">
          <Ligne Icone={Target} titre={`${suite.justes} ${suite.justes > 1 ? "bonnes réponses" : "bonne réponse"} sur ${suite.total}`} detail={suite.parfait ? "Prime sans faute comprise" : genre.nom} droite={`+${suite.miles}`} />
          {suite.premiereDuJour ? (
            <Ligne
              Icone={Flame}
              titre={etat && etat.serie > 1 ? `${etat.serie} jours de suite` : "Premier jour de votre série"}
              detail={suite.jokerUtilise ? "Votre billet flexible a couvert le jour manqué." : "Revenez demain pour la faire grandir."}
              droite={`+${suite.primeSerie}`}
            />
          ) : null}
          {suite.primeObjectif > 0 ? <Ligne Icone={Target} titre="Objectif du jour atteint" detail={`${objectif} missions faites aujourd'hui`} droite={`+${suite.primeObjectif}`} /> : null}
          {suite.jokerGagne ? <Ligne Icone={Ticket} titre="Un billet flexible offert" detail="Il sauvera votre série si vous manquez un jour." /> : null}
        </ul>
      </Carte>

      {suite.tampons.length ? (
        <Carte phare className="flex flex-col gap-3">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Stamp aria-hidden size={18} className="text-yellow-500" /> {suite.tampons.length > 1 ? "Nouveaux tampons dans votre passeport" : "Nouveau tampon dans votre passeport"}
          </p>
          <ul className="flex flex-col gap-2">
            {suite.tampons.map((code) => {
              const t = tampon(code);
              return t ? (
                <li key={code} className="animate-monter rounded-champ border border-dashed border-green-600 bg-green-100 p-3">
                  <span className="block font-titre text-[16px] font-semibold text-ink">{t.nom}</span>
                  <span className="block text-mention text-ink-muted">{t.detail}</span>
                </li>
              ) : null;
            })}
          </ul>
        </Carte>
      ) : null}

      {statut.suivant ? (
        <p className="text-center text-mention text-ink-muted">
          Statut : <strong className="text-ink">{statut.nom}</strong>. Encore <span className="montant">{statut.suivant.reste}</span> miles pour devenir {statut.suivant.nom}.
        </p>
      ) : null}

      {limite ? (
        <CarteLimite />
      ) : prochain ? (
        <Link href={`/langues/jeu/mission/${prochain}`} className="bouton-vert inline-flex min-h-[52px] items-center justify-center rounded-champ px-4 text-[16px] font-semibold">
          {faites >= objectif ? "Jouer une mission bonus" : `Mission suivante (${faites + 1} sur ${objectif})`}
        </Link>
      ) : null}

      <div className="flex gap-3">
        <Link href="/langues/jeu" className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
          Vol du jour
        </Link>
        {partage ? (
          <Bouton variante="secondaire" onClick={partager} className="flex-1">
            <Share2 aria-hidden size={18} /> Partager
          </Bouton>
        ) : null}
      </div>
    </div>
  );
}
