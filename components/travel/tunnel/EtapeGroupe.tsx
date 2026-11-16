"use client";

// Dernière étape du tunnel (demande de Frank, 16/11/2026) : rejoindre le groupe WhatsApp de Smart TRAVEL.
// Le lien posé dans le groupe (/cadeau) ouvre l'accès gratuit de la période. Si le lien du groupe n'est pas
// encore réglé dans l'admin, l'accès a démarré tout seul : on ouvre directement l'espace.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, MessageCircle } from "lucide-react";
import { Carte } from "@/components/ui/base";
import { Logo, NOM } from "@/components/travel/Coque";
import { useSession } from "@/components/travel/Session";
import { lireGroupeTunnel } from "@/lib/travel/tunnel";

export function EtapeGroupe() {
  const s = useSession();
  const [lien, setLien] = useState<string | null | undefined>(undefined);
  const [touche, setTouche] = useState(false);
  const prenom = (s.nomCompte || s.nom || "").split(" ")[0];

  useEffect(() => {
    let vivant = true;
    void lireGroupeTunnel(s.reponses.destination).then((l) => {
      if (vivant) setLien(l);
    });
    return () => {
      vivant = false;
    };
  }, [s.reponses.destination]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo taille={56} />
        <p className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-petit font-semibold text-green-700">
          <Check aria-hidden size={16} /> {prenom ? `${prenom}, votre espace est prêt` : "Votre espace est prêt"}
        </p>
      </div>

      {lien === undefined ? (
        <Carte className="h-[220px] animate-pulse" aria-busy />
      ) : lien ? (
        <Carte phare className="flex flex-col gap-4 p-5 text-center">
          <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">Dernière étape : rejoignez le groupe WhatsApp {NOM}</h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">
            C&apos;est dans le groupe que vous attend <strong className="text-ink">votre accès complet à la plateforme</strong>. On y échange aussi entre personnes qui préparent leur départ.
          </p>
          <a
            href={lien}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setTouche(true)}
            className="bouton-vert inline-flex min-h-[58px] items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold"
          >
            <MessageCircle aria-hidden size={22} /> Rejoindre le groupe WhatsApp
          </a>
          <p className="text-petit text-ink-muted">Dans le groupe, touchez le lien de la description : votre accès s&apos;ouvre tout de suite.</p>
          {touche ? (
            <Link href="/accueil" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line px-5 text-[15px] font-semibold text-ink">
              J&apos;ai rejoint le groupe <ArrowRight aria-hidden size={18} />
            </Link>
          ) : null}
        </Carte>
      ) : (
        <Carte phare className="flex flex-col gap-4 p-5 text-center">
          <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">Bienvenue dans {NOM}</h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">Cinq questions sur votre projet, et votre feuille de route est prête.</p>
          <Link href="/accueil" className="bouton-vert inline-flex min-h-[56px] items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold">
            Ouvrir mon espace <ArrowRight aria-hidden size={20} />
          </Link>
        </Carte>
      )}

      {lien ? (
        <Link href="/accueil" className="text-center text-petit font-medium text-ink-muted underline">
          Continuer vers mon espace
        </Link>
      ) : null}
    </main>
  );
}
