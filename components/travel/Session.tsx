"use client";

// Ce que tout le site sait de la personne : ses réponses au questionnaire, son compte, les taux du jour.
// Avant la création du compte, les réponses restent dans le téléphone ; ensuite elles sont dans la base.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { contactSuffisant, garderNumeroEnAttente, nomPropre, numeroEnAttente } from "@/lib/travel/contact";
import { TAUX_FIXES, versEuro, type Taux } from "@/lib/travel/devises";
import { reponsesCompletes } from "@/lib/travel/faisabilite";
import type { MonAbonnement } from "@/lib/travel/paiement";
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
  /** Essai, formule en cours (Essentiel ou Complet) et dates de fin, d'après la base. */
  abonnement: MonAbonnement | null;
  /** Nom et numéro WhatsApp du profil (fiche de contact). */
  nom: string;
  telephone: string;
  /** Nom et numéro connus du compte SMART : ils servent seulement à préremplir la fiche. */
  nomCompte: string;
  telephoneCompte: string;
  /** Vrai quand la personne est connectée mais n'a pas encore donné son nom et son numéro WhatsApp. */
  contactManquant: boolean;
  /** Compte inscrit par le numéro (01/12/2026) pas encore activé par le groupe WhatsApp (page /activer). */
  groupeEnAttente: boolean;
  /** Vrai quand le compte a déjà touché « Rejoindre le groupe WhatsApp » (date gardée dans le compte). */
  groupeRejoint: boolean;
  taux: Taux;
  tauxDate: string | null;
  changer: (morceau: Partial<Reponses>) => void;
  /** Envoie les réponses dans la base. Rend un message d'erreur, ou null si tout va bien. */
  /** `partiel` (13/12/2026) : le projet, la destination et le pays de départ suffisent ; le reste se complète plus tard. */
  enregistrer: (reponses?: Reponses, options?: { partiel?: boolean }) => Promise<string | null>;
  /** Garde le nom et le numéro WhatsApp (et crée le profil s'il n'existe pas encore). Rend un message d'erreur, ou null. */
  enregistrerContact: (nom: string, telephone: string) => Promise<string | null>;
  /** Relit la situation dans la base (après un paiement). */
  rafraichirAbonnement: () => Promise<MonAbonnement | null>;
  seDeconnecter: () => Promise<void>;
};

/** Nom et numéro rangés dans le compte SMART à sa création. */
function contactDuCompte(meta: Record<string, unknown> | undefined): { nom: string; telephone: string } {
  const lire = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  // Compte tout neuf : le numéro tapé dans le formulaire d'entrée arrive dans le compte juste après l'ouverture.
  return { nom: lire(meta?.nom) || lire(meta?.full_name) || lire(meta?.name), telephone: lire(meta?.telephone) || (meta ? numeroEnAttente() : "") };
}

/** Inscrit par le numéro (01/12/2026) et pas encore passé par le groupe WhatsApp (voir lib/travel/entree.ts). */
function groupeEnAttente(meta: Record<string, unknown> | undefined): boolean {
  return meta?.groupe === "attente";
}

/** Date gardée dans le compte au moment où la personne a rejoint le groupe (lib/travel/entree.ts, activerEspace). */
function groupeRejointCompte(meta: Record<string, unknown> | undefined): boolean {
  return typeof meta?.groupe === "string" && /^\d{4}-\d{2}-\d{2}/.test(meta.groupe);
}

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
  const [abonnement, setAbonnement] = useState<MonAbonnement | null>(null);
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [compte, setCompte] = useState({ nom: "", telephone: "" });
  const [contactManquant, setContactManquant] = useState(false);
  const [attenteGroupe, setAttenteGroupe] = useState(false);
  const [rejoint, setRejoint] = useState(false);
  const [taux, setTaux] = useState<Taux>(TAUX_FIXES);
  const [tauxDate, setTauxDate] = useState<string | null>(null);
  const reponsesRef = useRef(reponses);
  reponsesRef.current = reponses;
  const tauxRef = useRef(taux);
  tauxRef.current = taux;
  const compteRef = useRef(compte);
  compteRef.current = compte;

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
        setCompte(contactDuCompte(data.session?.user.user_metadata));
        setAttenteGroupe(groupeEnAttente(data.session?.user.user_metadata));
        setRejoint(groupeRejointCompte(data.session?.user.user_metadata));
        setUserId(data.session?.user.id ?? null);
        setEmail(data.session?.user.email ?? null);
        if (!data.session) setCompteVerifie(true);
        const { data: ecoute } = base.auth.onAuthStateChange((_evenement, session) => {
          setCompte(contactDuCompte(session?.user.user_metadata));
          setAttenteGroupe(groupeEnAttente(session?.user.user_metadata));
          setRejoint(groupeRejointCompte(session?.user.user_metadata));
          setUserId(session?.user.id ?? null);
          setEmail(session?.user.email ?? null);
          if (!session) {
            garderNumeroEnAttente("");
            setProfilEnLigne(false);
            setEssaiFin(null);
            setAbonnementFin(null);
            setAbonnement(null);
            setNom("");
            setTelephone("");
            setContactManquant(false);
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
        const { lireProfil, enregistrerProfil } = await import("@/lib/travel/base");
        let profil = await lireProfil(userId);
        if (!profil && reponsesCompletes(reponsesRef.current)) {
          // Le profil se crée avec le nom et le numéro WhatsApp donnés à l'entrée (obligatoires depuis le 17/11/2026) ;
          // s'il en manque un, la fenêtre « Comment vous joindre ? » le demande (voir Garde).
          const c = compteRef.current;
          if (contactSuffisant(c.nom, c.telephone)) {
            const r = reponsesRef.current;
            await enregistrerProfil(userId, r, r.capital !== null && r.devise ? versEuro(r.capital, r.devise, tauxRef.current) : null, false, { nom: nomPropre(c.nom), telephone: c.telephone });
            profil = await lireProfil(userId);
          } else if (vivant) setContactManquant(true);
        }
        if (!vivant) return;
        if (profil) {
          setReponses(profil.reponses);
          ecrireLocal(profil.reponses);
          setProfilEnLigne(true);
          setEssaiFin(profil.essaiFin);
          setNom(profil.nom);
          setTelephone(profil.telephone);
          setContactManquant(!contactSuffisant(profil.nom, profil.telephone));
          const { lireMonAbonnement } = await import("@/lib/travel/paiement-base");
          const a = await lireMonAbonnement().catch(() => null);
          if (vivant) {
            setAbonnement(a);
            setAbonnementFin(a?.expireLe ?? null);
          }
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
    async (donnees?: Reponses, options?: { partiel?: boolean }): Promise<string | null> => {
      const r = donnees ?? reponsesRef.current;
      ecrireLocal(r);
      const minimum = Boolean(r.projet && r.destination && r.paysDepart);
      if (!reponsesCompletes(r) && !(options?.partiel && minimum)) return "Le questionnaire n'est pas complet.";
      try {
        // 18/11/2026 : juste après l'inscription, cette fonction était appelée avec l'état d'AVANT la connexion
        // (personne pas encore connectée) : le dossier n'était jamais enregistré et les informations étaient
        // redemandées. On relit donc toujours la connexion du moment, directement.
        const { supabase } = await import("@/lib/supabase");
        const { data: sess } = await (await supabase()).auth.getSession();
        const uid = sess.session?.user.id ?? userId;
        if (!uid) return null;
        const { lireProfil, enregistrerProfil } = await import("@/lib/travel/base");
        const capitalEur = r.capital !== null && r.devise ? versEuro(r.capital, r.devise, tauxRef.current) : null;
        if (profilEnLigne || (await lireProfil(uid))) {
          await enregistrerProfil(uid, r, capitalEur, true);
          if (!profilEnLigne) {
            const p = await lireProfil(uid);
            if (p) {
              setProfilEnLigne(true);
              setEssaiFin(p.essaiFin);
              setNom(p.nom);
              setTelephone(p.telephone);
              setContactManquant(!contactSuffisant(p.nom, p.telephone));
            }
          }
          return null;
        }
        // Premier enregistrement : il faut le nom et le numéro WhatsApp (ceux du compte, relus à l'instant). S'il en
        // manque un, les réponses restent dans le téléphone et la fenêtre « Comment vous joindre ? » les demande.
        const lu = contactDuCompte(sess.session?.user.user_metadata);
        const c = contactSuffisant(lu.nom, lu.telephone) ? lu : compteRef.current;
        if (!contactSuffisant(c.nom, c.telephone)) {
          setContactManquant(true);
          return null;
        }
        await enregistrerProfil(uid, r, capitalEur, false, { nom: nomPropre(c.nom), telephone: c.telephone });
        const profil = await lireProfil(uid);
        if (profil) {
          setProfilEnLigne(true);
          setEssaiFin(profil.essaiFin);
          setNom(profil.nom);
          setTelephone(profil.telephone);
          setContactManquant(!contactSuffisant(profil.nom, profil.telephone));
        }
        return null;
      } catch (e) {
        const { messageErreur } = await import("@/lib/supabase");
        return messageErreur(e);
      }
    },
    [userId, profilEnLigne],
  );

  const enregistrerContact = useCallback(
    async (nomSaisi: string, numero: string): Promise<string | null> => {
      if (!userId) return "Connectez-vous d'abord à votre compte.";
      try {
        const { lireProfil, enregistrerProfil, enregistrerContact: garder } = await import("@/lib/travel/base");
        // On relit la base : le profil peut exister même si ce téléphone ne le sait pas encore (réseau coupé plus tôt).
        const existant = await lireProfil(userId);
        if (existant) await garder(userId, nomSaisi, numero);
        else {
          const r = reponsesRef.current;
          if (!reponsesCompletes(r)) return "Répondez d'abord aux questions sur votre projet.";
          await enregistrerProfil(userId, r, r.capital !== null && r.devise ? versEuro(r.capital, r.devise, tauxRef.current) : null, false, { nom: nomSaisi, telephone: numero });
        }
        const profil = await lireProfil(userId);
        if (!profil) return "Votre fiche n'a pas pu être enregistrée. Réessayez.";
        setReponses(profil.reponses);
        ecrireLocal(profil.reponses);
        setProfilEnLigne(true);
        setEssaiFin(profil.essaiFin);
        setNom(profil.nom);
        setTelephone(profil.telephone);
        setContactManquant(!contactSuffisant(profil.nom, profil.telephone));
        if (!existant) {
          const { lireMonAbonnement } = await import("@/lib/travel/paiement-base");
          const a = await lireMonAbonnement().catch(() => null);
          setAbonnement(a);
          setAbonnementFin(a?.expireLe ?? null);
        }
        return null;
      } catch (e) {
        // La base explique elle-même ce qui manque (« Indiquez votre numéro WhatsApp… ») : on garde sa phrase.
        const brut = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
        if (/^Indiquez /.test(brut)) return brut;
        const { messageErreur } = await import("@/lib/supabase");
        return messageErreur(e);
      }
    },
    [userId],
  );

  const rafraichirAbonnement = useCallback(async (): Promise<MonAbonnement | null> => {
    if (!userId) return null;
    const { lireMonAbonnement } = await import("@/lib/travel/paiement-base");
    const a = await lireMonAbonnement().catch(() => null);
    if (a) {
      setAbonnement(a);
      setAbonnementFin(a.expireLe);
    }
    return a;
  }, [userId]);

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
    () => ({
      pret,
      compteVerifie,
      email,
      userId,
      reponses,
      profilEnLigne,
      essaiFin,
      abonnementFin,
      abonnement,
      nom,
      telephone,
      nomCompte: compte.nom,
      telephoneCompte: compte.telephone,
      contactManquant,
      groupeEnAttente: attenteGroupe,
      groupeRejoint: rejoint,
      taux,
      tauxDate,
      changer,
      enregistrer,
      enregistrerContact,
      rafraichirAbonnement,
      seDeconnecter,
    }),
    [pret, compteVerifie, email, userId, reponses, profilEnLigne, essaiFin, abonnementFin, abonnement, nom, telephone, compte, contactManquant, attenteGroupe, rejoint, taux, tauxDate, changer, enregistrer, enregistrerContact, rafraichirAbonnement, seDeconnecter],
  );

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}
