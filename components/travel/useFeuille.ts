"use client";

// La feuille de route de la personne connectée, relue dans la base (c'est elle qui décide de ce qui est ouvert).

import { useCallback, useEffect, useState } from "react";
import type { Feuille } from "@/lib/travel/types";
import { useSession } from "./Session";

export type FeuilleChargee = Feuille & { profil: boolean; departExact: boolean };

export function useFeuille() {
  const s = useSession();
  const [feuille, setFeuille] = useState<FeuilleChargee | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [action, setAction] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  // On relit quand le parcours change (destination ou projet modifiés dans le profil).
  const cle = `${s.userId}|${s.profilEnLigne}|${s.reponses.destination}|${s.reponses.projet}|${s.reponses.paysDepart}`;

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setEtat("en-cours");
    import("@/lib/travel/base")
      .then(({ lireFeuille }) => lireFeuille())
      .then((f) => {
        if (!vivant) return;
        setFeuille(f);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const valider = useCallback(async (etape: string, fait: boolean) => {
    setAction(etape);
    setMessage("");
    try {
      const { validerEtape } = await import("@/lib/travel/base");
      const f = await validerEtape(etape, fait);
      if (f) setFeuille(f);
    } catch (e) {
      const texte = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
      setMessage(/précédentes|réservée|parcours/i.test(texte) ? texte : "Pas de connexion. Réessayez dans un instant.");
    } finally {
      setAction(null);
    }
  }, []);

  return { feuille, etat, action, message, valider };
}
