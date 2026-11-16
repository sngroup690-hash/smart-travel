"use client";

// Garde de l'espace personnel : il faut un questionnaire rempli et un compte.
// Affiche aussi le bandeau de l'essai (jours restants) ou de son expiration.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Lock } from "lucide-react";
import { Carte } from "@/components/ui/base";
import { etatAcces } from "@/lib/travel/essai";
import { reponsesCompletes } from "@/lib/travel/faisabilite";
import { Logo, NOM } from "./Coque";
import { FenetreContact } from "./FicheContact";
import { FormulaireConnexion } from "./FormulaireConnexion";
import { useSession } from "./Session";

export function BandeauEssai() {
  const s = useSession();
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  useEffect(() => setMaintenant(new Date()), []);
  if (!maintenant || !s.essaiFin) return null;
  const { acces, joursRestants } = etatAcces(s.essaiFin, s.abonnementFin, maintenant);
  if (acces === "ACTIF") return null;
  if (acces === "ESSAI") {
    return (
      <Link href="/abonnement" className="flex min-h-[44px] items-center justify-center gap-2 bg-yellow-100 px-4 py-2 text-center text-petit text-ink">
        <Clock aria-hidden size={16} className="shrink-0 text-yellow-500" />
        <span>
          Essai gratuit : <strong className="montant">{joursRestants} {joursRestants > 1 ? "jours restants" : "jour restant"}</strong>. Tout est ouvert.
        </span>
      </Link>
    );
  }
  return (
    <Link href="/abonnement" className="flex min-h-[44px] items-center justify-center gap-2 bg-yellow-100 px-4 py-2 text-center text-petit text-ink">
      <Lock aria-hidden size={16} className="shrink-0 text-yellow-500" />
      <span>
        Votre essai est terminé. <strong className="underline">S&apos;abonner</strong> pour rouvrir toutes les étapes.
      </span>
    </Link>
  );
}

export function Garde({ children }: { children: React.ReactNode }) {
  const s = useSession();
  const routeur = useRouter();
  const sansProjet = s.pret && s.compteVerifie && !s.profilEnLigne && !reponsesCompletes(s.reponses);

  useEffect(() => {
    // Ni projet rempli, ni profil en ligne : on commence par le questionnaire.
    if (sansProjet && !s.userId) routeur.replace("/bienvenue");
  }, [sansProjet, s.userId, routeur]);

  if (!s.pret || !s.compteVerifie) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy>
        <Logo taille={56} />
      </div>
    );
  }

  if (!s.userId) {
    if (sansProjet) return <div className="min-h-dvh" aria-busy />;
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo taille={56} />
          <h1 className="titre-lueur text-[24px]">Retrouvez votre plan</h1>
          <p className="text-petit text-ink-muted">Connectez-vous ou créez votre compte pour ouvrir votre tableau de bord {NOM}.</p>
        </div>
        <Carte>
          <FormulaireConnexion surConnecte={() => undefined} />
        </Carte>
        <Link href="/bienvenue" className="text-center text-petit font-medium text-green-700 underline">
          Revoir mes réponses
        </Link>
      </main>
    );
  }

  if (sansProjet) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-4 px-4 text-center">
        <Logo taille={56} />
        <h1 className="titre-lueur text-[24px]">Parlons de votre projet</h1>
        <p className="text-petit text-ink-muted">Cinq questions pour préparer votre feuille de route et démarrer vos 7 jours gratuits.</p>
        <Link href="/bienvenue" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-6 text-[15px] font-semibold">
          Commencer
        </Link>
      </main>
    );
  }

  // Compte sans nom ou sans numéro WhatsApp : on les demande avant d'ouvrir l'espace personnel.
  if (s.contactManquant) return <FenetreContact />;

  return <>{children}</>;
}
