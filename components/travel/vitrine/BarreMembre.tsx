"use client";

// Pages publiques (Sans visa, Transports, Destinations, Agences…) ouvertes par un membre connecté : il garde la barre
// d'onglets de son espace, pour ne jamais avoir à faire « retour » (Frank, 19/11/2026).
import { BarreOnglets } from "@/components/travel/Coque";
import { useSession } from "@/components/travel/Session";

export function BarreMembre() {
  const s = useSession();
  if (!s.userId) return null;
  return (
    <>
      {/* place réservée en bas de page : la barre fixe ne cache jamais le dernier lien */}
      <div aria-hidden className="h-[96px] lg:hidden" />
      <BarreOnglets />
    </>
  );
}
