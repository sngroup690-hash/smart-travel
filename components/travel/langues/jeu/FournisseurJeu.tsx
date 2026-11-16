"use client";

// Ce que tous les écrans du jeu partagent : l'état de la personne (relu dans la base) et le lexique de sa langue.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { EtatJeu, Lexique } from "@/lib/travel/langues/jeu/types";
import { useSession } from "../../Session";

type Contexte = {
  etat: EtatJeu | null;
  lexique: Lexique | null;
  chargement: "en-cours" | "" | "erreur";
  relire: () => void;
  /** Pose l'état rendu par la base après une mission, sans la relire. */
  poser: (etat: EtatJeu | null) => void;
};

const ContexteJeu = createContext<Contexte | null>(null);

export function useJeu(): Contexte {
  const c = useContext(ContexteJeu);
  if (!c) throw new Error("useJeu doit être utilisé sous <FournisseurJeu>.");
  return c;
}

export function FournisseurJeu({ children }: { children: React.ReactNode }) {
  const s = useSession();
  const [etat, setEtat] = useState<EtatJeu | null>(null);
  const [lexique, setLexique] = useState<Lexique | null>(null);
  const [chargement, setChargement] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [tour, setTour] = useState(0);
  const cle = `${s.userId}|${s.profilEnLigne}|${tour}`;

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setChargement("en-cours");
    import("@/lib/travel/langues/jeu/base")
      .then(({ lireEtat }) => lireEtat())
      .then((e) => {
        if (!vivant) return;
        setEtat(e);
        setChargement(e ? "" : "erreur");
      })
      .catch(() => vivant && setChargement("erreur"));
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const langue = etat?.gouts?.langue ?? null;
  useEffect(() => {
    if (!langue) return;
    let vivant = true;
    import("@/lib/travel/langues/jeu/contenu")
      .then(({ chargerLexique }) => chargerLexique(langue))
      .then((l) => vivant && setLexique(l))
      .catch(() => vivant && setChargement("erreur"));
    return () => {
      vivant = false;
    };
  }, [langue]);

  const relire = useCallback(() => setTour((t) => t + 1), []);
  const poser = useCallback((e: EtatJeu | null) => {
    if (e) setEtat(e);
  }, []);

  const valeur = useMemo(() => ({ etat, lexique: lexique && lexique.langue === langue ? lexique : null, chargement, relire, poser }), [etat, lexique, langue, chargement, relire, poser]);
  return <ContexteJeu.Provider value={valeur}>{children}</ContexteJeu.Provider>;
}
