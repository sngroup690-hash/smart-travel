"use client";

// La photo ronde de la personne (profil candidat), ou ses initiales, ou une silhouette : en-tête, accueil, profil.

import { UserRound } from "lucide-react";
import { cx } from "@/components/ui/base";
import { useSession } from "./Session";
import { useCarriere } from "./useCarriere";

/** La photo ronde de la personne, ou ses initiales, ou une silhouette. */
export function Avatar({ taille = 40, className }: { taille?: number; className?: string }) {
  const s = useSession();
  const { photo } = useCarriere();
  const initiales = s.nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]?.toUpperCase())
    .join("");
  return (
    <span className={cx("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 font-titre font-bold text-green-700", className)} style={{ width: taille, height: taille, fontSize: Math.round(taille * 0.38) }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" width={taille} height={taille} className="h-full w-full object-cover" />
      ) : initiales ? (
        initiales
      ) : (
        <UserRound aria-hidden size={Math.round(taille * 0.55)} />
      )}
    </span>
  );
}

