"use client";

// Ce qui est jouable dans l'académie et où en est la personne, relu dans la base.

import { useCallback, useEffect, useState } from "react";
import type { Catalogue } from "@/lib/travel/langues/types";
import { useSession } from "../Session";

export function useCatalogue() {
  const s = useSession();
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [tour, setTour] = useState(0);
  const cle = `${s.userId}|${s.profilEnLigne}|${s.reponses.destination}|${s.reponses.projet}|${tour}`;

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setEtat("en-cours");
    import("@/lib/travel/langues/base")
      .then(({ lireCatalogue }) => lireCatalogue())
      .then((c) => {
        if (!vivant) return;
        setCatalogue(c);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const relire = useCallback(() => setTour((t) => t + 1), []);
  return { catalogue, etat, relire };
}
