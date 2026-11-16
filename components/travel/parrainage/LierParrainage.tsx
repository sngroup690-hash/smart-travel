"use client";

// Rattache un nouvel inscrit à la personne qui l'a invité, dès que son profil existe.
// Le code a été gardé dans le téléphone par la page /invitation/<code>. Rien ne s'affiche.

import { useEffect } from "react";
import { aReessayer, codeGarde, oublierCode, rattacher } from "@/lib/travel/parrainage";
import { useSession } from "../Session";

export function LierParrainage() {
  const s = useSession();

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    const code = codeGarde();
    if (!code) return;
    let vivant = true;
    rattacher(code)
      .then((r) => {
        // Profil pas encore prêt : on garde le code et on réessaiera à la prochaine visite.
        if (vivant && !aReessayer(r)) oublierCode();
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [s.userId, s.profilEnLigne]);

  return null;
}
