"use client";

// Ce que tout le site sait de la personne : ses réponses au questionnaire, son compte, les taux du jour.
// Avant la création du compte, les réponses restent dans le téléphone ; ensuite elles sont dans la base.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { TAUX_FIXES, versEuro, type Taux } from "@/lib/travel/devises";
import { reponsesCompletes } from "@/lib/travel/faisabilite";
import { REPONSES_VIDES, type Reponses } from "@/lib/travel/types";

const CLE = "tv-reponses-v1";

type Etat = {
  /** Vrai quand les réponses gardées dans le téléphone ont été relues. */
  pret: boolean;
  /** Vrai quand on sait si la personne est connectée ou non. */
  compteVerifie: boolean;
  email: string | null;
  userId: string | null;
  reponses: Reponses;
  /** Vrai quand le profil existe en ligne (l'essai a donc démarré). */
  profilEnLigne: boolean;
  essaiFin: string | null;
  abonnementFin: string | null;
  taux: Taux;
  tauxDate: string | null;
  changer: (morceau: Partial<Reponses>) => void;
  /** Envoie les réponses dans la base. Rend un message d'erreur, ou null si tout va bien. */
  enregistrer: (reponses?: Reponses) => Promise<string | null>;
  seDeconnecter: () => Promise<void>;
};

const Contexte = createContext<Etat | null>(null);

export function useSession(): Etat {
  const etat = useContext(Contexte);
  if (!etat) throw new Error("useSession doit être utilisé sous <FournisseurSession>.");
  return etat;
}

function lireLocal(): Reponses {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return REPONSES_VIDES;
    const lu = JSON.parse(brut) as Partial<Reponses>;
    return { ...REPONSES_VIDES, ...lu, duree: typeof lu.duree === "number" ? lu.duree : null, langues: Array.isArray(lu.langues) ? lu.langues.filter((l) => typeof l === "string") : [] };
  } catch {
    return REPONSES_VIDES;
  }
}

function ecrireLocal(r: Reponses) {
  try {
    localStorage.setItem(CLE, JSON.stringify(r));
  } catch {
    // Stockage refusé (navigation privée) : les réponses restent en mémoire le temps de la visite.
  }
}

export function FournisseurSession({ children }: { children: React.ReactNode }) {
  const [pret, setPret] = useState(false);
  const [compteVerifie, setCompteVerifie] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [reponses, setReponses] = useState<Reponses>(REPONSES_VIDES);
  const [profilEnLigne, setProfilEnLigne] = useState(false);
  const [essaiFin, setEssaiFin] = useState<string | null>(null);
  const [abonnementFin, setAbonnementFin] = useState<string | null>(null);
  const [taux, setTaux] = useState<Taux>(TAUX_FIXES);
  const [tauxDate, setTauxDate] = useState<string | null>(null);
  const reponsesRef = useRef(reponses);
  reponsesRef.current = reponses;
  const tauxRef = useRef(taux);
  tauxRef.current = taux;

  // 1. Réponses du téléphone et taux du jour.
  useEffect(() => {
    setReponses(lireLocal());
    setPret(true);
    let vivant = true;
    import("@/lib/travel/base")
      .then(({ lireTaux }) => lireTaux())
      .then((t) => {
        if (!vivant) return;
        setTaux(t.taux);
        setTauxDate(t.date);
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);

  // 2. Compte : on suit la connexion et la déconnexion.
  useEffect(() => {
    let vivant = true;
    let arreter: (() => void) | undefined;
    import("@/lib/supabase")
      .then(({ supabase }) => supabase())
      .then(async (base) => {
        const { data } = await base.auth.getSession();
        if (!vivant) return;
        setUserId(data.session?.user.id ?? null);
        setEmail(data.session?.user.email ?? null);
        if (!data.session) setCompteVerifie(true);
        const { data: ecoute } = base.auth.onAuthStateChange((_evenement, session) => {
          setUserId(session?.user.id ?? null);
          setEmail(session?.user.email ?? null);
          if (!session) {
            setProfilEnLigne(false);
            setEssaiFin(null);
            setAbonnementFin(null);
            setCompteVerifie(true);
          }
        });
        arreter = () => ecoute.subscription.unsubscribe();
      })
      .catch(() => {
        if (vivant) setCompteVerifie(true);
      });
    return () => {
      vivant = false;
      arreter?.();
    };
  }, []);

  // 3. Dès que la personne est connectée : son profil en ligne fait foi. S'il n'existe pas encore
  //    et que le questionnaire est rempli, on le crée (c'est là que l'essai de 7 jours démarre).
  useEffect(() => {
    if (!userId || !pret) return;
    let vivant = true;
    (async () => {
      try {
        const { lireProfil, enregistrerProfil, lireAbonnement } = await import("@/lib/travel/base");
        let profil = await lireProfil(userId);
        if (!profil && reponsesCompletes(reponsesRef.current)) {
          const r = reponsesRef.current;
          await enregistrerProfil(userId, r, r.capital !== null && r.devise ? versEuro(r.capital, r.devise, tauxRef.current) : null, false);
          profil = await lireProfil(userId);
        }
        if (!vivant) return;
        if (profil) {
          setReponses(profil.reponses);
          ecrireLocal(profil.reponses);
          setProfilEnLigne(true);
          setEssaiFin(profil.essaiFin);
          const fin = await lireAbonnement(userId).catch(() => null);
          if (vivant) setAbonnementFin(fin);
        }
      } catch {
        // Réseau coupé : on garde les réponses du téléphone, on réessaiera à la prochaine ouverture.
      } finally {
        if (vivant) setCompteVerifie(true);
      }
    })();
    return () => {
      vivant = false;
    };
  }, [userId, pret]);

  const changer = useCallback((morceau: Partial<Reponses>) => {
    setReponses((avant) => {
      const apres = { ...avant, ...morceau };
      ecrireLocal(apres);
      return apres;
    });
  }, []);

  const enregistrer = useCallback(
    async (donnees?: Reponses): Promise<string | null> => {
      const r = donnees ?? reponsesRef.current;
      ecrireLocal(r);
      if (!userId) return null;
      if (!reponsesCompletes(r)) return "Le questionnaire n'est pas complet.";
      try {
        const { lireProfil, enregistrerProfil } = await import("@/lib/travel/base");
        await enregistrerProfil(userId, r, r.capital !== null && r.devise ? versEuro(r.capital, r.devise, tauxRef.current) : null, profilEnLigne);
        if (!profilEnLigne) {
          const profil = await lireProfil(userId);
          if (profil) {
            setProfilEnLigne(true);
            setEssaiFin(profil.essaiFin);
          }
        }
        return null;
      } catch (e) {
        const { messageErreur } = await import("@/lib/supabase");
        return messageErreur(e);
      }
    },
    [userId, profilEnLigne],
  );

  const seDeconnecter = useCallback(async () => {
    const { supabase } = await import("@/lib/supabase");
    const base = await supabase();
    await base.auth.signOut();
    try {
      localStorage.removeItem(CLE);
    } catch {
      // Rien à faire.
    }
    setReponses(REPONSES_VIDES);
  }, []);

  const valeur = useMemo<Etat>(
    () => ({ pret, compteVerifie, email, userId, reponses, profilEnLigne, essaiFin, abonnementFin, taux, tauxDate, changer, enregistrer, seDeconnecter }),
    [pret, compteVerifie, email, userId, reponses, profilEnLigne, essaiFin, abonnementFin, taux, tauxDate, changer, enregistrer, seDeconnecter],
  );

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}
