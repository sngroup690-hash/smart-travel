"use client";
// Le compte connecté est-il administrateur ? (Frank, 13/12/2026 : « Tableau de bord » dans son compte, comme sur Smart Foods.)
// La base décide (tv_est_admin) ; la réponse est gardée le temps de la visite pour ne pas la redemander à chaque page.
import { useEffect, useState } from "react";
import { useSession } from "@/components/travel/Session";

const CLE = "tv-admin";

export function useAdmin(): boolean {
  const s = useSession();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (!s.userId) return setAdmin(false);
    try {
      const garde = sessionStorage.getItem(CLE);
      if (garde === `${s.userId}:1`) return setAdmin(true);
      if (garde === `${s.userId}:0`) return setAdmin(false);
    } catch {
      // navigation privée : on demande à la base
    }
    let fini = false;
    import("./admin-base")
      .then(({ estAdmin }) => estAdmin())
      .then((oui) => {
        if (fini) return;
        setAdmin(oui);
        try {
          sessionStorage.setItem(CLE, `${s.userId}:${oui ? 1 : 0}`);
        } catch {
          // rien à garder
        }
      })
      .catch(() => undefined);
    return () => {
      fini = true;
    };
  }, [s.userId]);
  return admin;
}
