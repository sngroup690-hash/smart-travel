"use client";

// Garde de l'espace personnel : il faut un questionnaire rempli et un compte.
// Affiche aussi le bandeau de l'accès gratuit (jours restants), l'invitation vers le groupe WhatsApp quand l'accès
// n'a pas encore été ouvert (tunnel du 16/11/2026) et l'annonce « c'est gratuit pour vous » à la première visite.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Gift, Lock, MessageCircle } from "lucide-react";
import { Bouton, Carte } from "@/components/ui/base";
import { etatAcces } from "@/lib/travel/essai";
import { reponsesCompletes } from "@/lib/travel/faisabilite";
import { cadeauDejaOuvert, cleAnnonce, estPageVoulue, lireGroupeTunnel } from "@/lib/travel/tunnel";
import { usePathname } from "next/navigation";
import { Logo, NOM } from "./Coque";
import { EntreeRapide } from "./EntreeRapide";
import { ActivationEspace } from "./tunnel/ActivationEspace";
import { FenetreContact } from "./FicheContact";
import { useSession } from "./Session";
import { Embarquement } from "./vitrine/Embarquement";
import { achatGuideConnu } from "@/lib/travel/remise-guide";

export function BandeauEssai() {
  const s = useSession();
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  // Accès jamais ouvert et groupe du tunnel réglé : on invite à rejoindre le groupe au lieu de dire « terminé ».
  const [groupeEnAttente, setGroupeEnAttente] = useState(false);
  useEffect(() => setMaintenant(new Date()), []);
  const acces = maintenant && s.essaiFin ? etatAcces(s.essaiFin, s.abonnementFin, maintenant) : null;

  useEffect(() => {
    if (!s.userId || acces?.acces !== "EXPIRE") return;
    let vivant = true;
    void Promise.all([lireGroupeTunnel(s.reponses.destination), cadeauDejaOuvert(s.userId)]).then(([lien, ouvert]) => {
      if (vivant) setGroupeEnAttente(Boolean(lien) && !ouvert);
    });
    return () => {
      vivant = false;
    };
  }, [s.userId, acces?.acces, s.reponses.destination]);

  if (!acces || acces.acces === "ACTIF") return null;
  if (acces.acces === "ESSAI") {
    return (
      <Link href="/abonnement" className="flex min-h-[44px] items-center justify-center gap-2 bg-yellow-100 px-4 py-2 text-center text-petit text-ink">
        <Clock aria-hidden size={16} className="shrink-0 text-yellow-500" />
        <span>
          C&apos;est gratuit pour vous : <strong className="montant">encore {acces.joursRestants} {acces.joursRestants > 1 ? "jours" : "jour"}</strong>. Tout est ouvert.
        </span>
      </Link>
    );
  }
  if (groupeEnAttente) {
    return (
      <Link href="/inscription/groupe" className="flex min-h-[44px] items-center justify-center gap-2 bg-green-100 px-4 py-2 text-center text-petit text-ink">
        <MessageCircle aria-hidden size={16} className="shrink-0 text-green-700" />
        <span>
          Rejoignez le groupe WhatsApp {NOM} pour bénéficier de toutes les exclusivités. <strong className="underline">Rejoindre le groupe</strong>
        </span>
      </Link>
    );
  }
  return (
    <Link href="/abonnement" className="flex min-h-[44px] items-center justify-center gap-2 bg-yellow-100 px-4 py-2 text-center text-petit text-ink">
      <Lock aria-hidden size={16} className="shrink-0 text-yellow-500" />
      <span>
        Votre accès gratuit est terminé. <strong className="underline">S&apos;abonner</strong> pour rouvrir toutes les étapes.
      </span>
    </Link>
  );
}

/** À la première visite pendant l'accès gratuit : « c'est gratuit pour vous pendant N jours » (une seule fois). */
export function AnnonceEssai() {
  const s = useSession();
  const [ouverte, setOuverte] = useState(false);
  const [jours, setJours] = useState(0);

  useEffect(() => {
    if (!s.userId || !s.essaiFin) return;
    const { acces, joursRestants } = etatAcces(s.essaiFin, s.abonnementFin, new Date());
    if (acces !== "ESSAI") return;
    try {
      if (window.localStorage.getItem(cleAnnonce(s.userId))) return;
    } catch {
      return; // stockage indisponible : on ne l'impose pas à chaque page
    }
    setJours(joursRestants);
    setOuverte(true);
  }, [s.userId, s.essaiFin, s.abonnementFin]);

  if (!ouverte || !s.userId) return null;
  const userId = s.userId;
  const fermer = () => {
    try {
      window.localStorage.setItem(cleAnnonce(userId), "1");
    } catch {
      /* stockage indisponible */
    }
    setOuverte(false);
  };
  const prenom = (s.nom || s.nomCompte || "").split(" ")[0];

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="annonce-essai" className="fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 sm:items-center">
      <Carte phare className="flex w-full max-w-[420px] flex-col items-center gap-3 p-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-yellow-100 text-yellow-500">
          <Gift aria-hidden size={28} />
        </span>
        <h2 id="annonce-essai" className="font-titre text-[24px] font-bold leading-tight text-ink">
          {prenom ? `Bienvenue ${prenom} !` : "Bienvenue !"}
        </h2>
        <p className="text-[16px] leading-relaxed text-ink">
          Bonne nouvelle : <strong>c&apos;est gratuit pour vous pendant {jours} {jours > 1 ? "jours" : "jour"}</strong>. Feuille de route, conseiller, guides, emploi, langues : tout est ouvert.
        </p>
        <Bouton onClick={fermer} className="min-h-[52px] w-full">
          Découvrir mon espace
        </Bouton>
      </Carte>
    </div>
  );
}

export function Garde({ children }: { children: React.ReactNode }) {
  const s = useSession();
  const routeur = useRouter();
  const chemin = usePathname() ?? "";
  // 20/11 (Frank) : la page du lien touché sur Facebook passe avant le questionnaire (pour un compte connecté)
  const pageVoulue = !!s.userId && estPageVoulue(chemin);
  // 04/12 (Frank) : l'acheteur d'un guide qui vient profiter de sa réduction va droit à l'abonnement (pas de questionnaire).
  const [acheteurGuide, setAcheteurGuide] = useState(false);
  useEffect(() => setAcheteurGuide(chemin.startsWith("/abonnement") && achatGuideConnu() !== null), [chemin]);
  const sansProjet = s.pret && s.compteVerifie && !s.profilEnLigne && !reponsesCompletes(s.reponses) && !pageVoulue && !acheteurGuide;

  useEffect(() => {
    // Ni projet rempli, ni profil en ligne : on commence par le questionnaire.
    if (sansProjet && !s.userId && !(chemin.startsWith("/abonnement") && achatGuideConnu())) routeur.replace("/bienvenue");
  }, [sansProjet, s.userId, routeur, chemin]);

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
          <h1 className="titre-lueur text-[24px]">{acheteurGuide ? "Suivez votre dossier pas à pas" : "Accédez à votre plan"}</h1>
          <p className="text-petit text-ink-muted">
            {acheteurGuide
              ? `Ouvrez votre espace ${NOM} avec votre nom et votre numéro WhatsApp : votre réduction de lecteur vous attend juste après.`
              : `Votre nom et votre numéro WhatsApp suffisent pour ouvrir votre espace ${NOM}.`}
          </p>
        </div>
        <Carte>
          {/* Frank (01/12/2026) : nouveau compte → page « activez votre espace voyage » (groupe WhatsApp). */}
          <EntreeRapide
            surEntree={(nouveau) => {
              if (nouveau && !acheteurGuide) routeur.push("/activer");
            }}
          />
        </Carte>
        <Link href="/bienvenue" className="text-center text-petit font-medium text-green-700 underline">
          Revoir mes réponses
        </Link>
        {/* Simulation de départ animée (demande de Frank du 16/11) : sa ville, son pays d'arrivée en premier, puis les autres. */}
        <Embarquement />
      </main>
    );
  }

  // Inscrit par le numéro (01/12/2026) : l'espace s'ouvre après le groupe WhatsApp, comme l'atelier Smart Gain.
  if (s.groupeEnAttente) return <ActivationEspace />;

  if (sansProjet) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-4 px-4 text-center">
        <Logo taille={56} />
        <h1 className="titre-lueur text-[24px]">Parlons de votre projet</h1>
        <p className="text-petit text-ink-muted">Cinq questions pour préparer votre feuille de route.</p>
        <Link href="/bienvenue" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-6 text-[15px] font-semibold">
          Commencer
        </Link>
      </main>
    );
  }

  // Compte sans nom : on le demande avant d'ouvrir l'espace personnel (le numéro WhatsApp est facultatif).
  if (s.contactManquant) return <FenetreContact />;

  return <>{children}</>;
}
