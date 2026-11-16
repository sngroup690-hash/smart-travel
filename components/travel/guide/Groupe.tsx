"use client";

// Le groupe WhatsApp d'entraide de la destination : réservé aux personnes qui ont payé la formule Complet
// (ou l'ont reçue par le parrainage). Le lien est collé par Frank dans Admin → Réglages.

import Link from "next/link";
import { Gift, Lock, MessageCircle } from "lucide-react";
import { Carte } from "@/components/ui/base";
import type { Guide } from "@/lib/travel/guide";

export function CarteGroupe({ g, ouPays }: { g: Guide; ouPays: string }) {
  const { groupe } = g;
  const prix = g.formule?.prix ? `${new Intl.NumberFormat("fr-FR").format(g.formule.prix).replace(/[  ]/g, " ")} FCFA` : null;
  return (
    <Carte phare className="flex flex-col gap-3" data-sans-impression>
      <p className="flex items-center gap-2 font-titre text-[17px] font-semibold text-ink">
        <MessageCircle aria-hidden size={20} className="text-green-700" /> Le groupe WhatsApp d&apos;entraide
      </p>
      <p className="text-petit leading-relaxed text-ink-muted">
        Échangez avec celles et ceux qui préparent le même départ {ouPays} : rendez-vous, dossiers, logement, premiers jours sur place. Un administrateur accepte chaque arrivée.
      </p>
      {groupe.ouvert && groupe.lien ? (
        <a href={groupe.lien} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
          <MessageCircle aria-hidden size={18} /> Rejoindre le groupe
        </a>
      ) : groupe.ouvert ? (
        <p className="rounded-champ border border-line bg-white p-3 text-petit text-ink">Le groupe ouvre très bientôt : revenez sur cette page dans quelques jours.</p>
      ) : (
        <>
          <p className="flex items-center gap-2 text-petit font-semibold text-ink">
            <Lock aria-hidden size={16} className="text-yellow-500" /> Réservé aux abonnés {g.formule?.nom ?? "Complet"}
            {prix ? ` (${prix})` : ""}
          </p>
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Voir la formule {g.formule?.nom ?? "Complet"}
          </Link>
          <Link href="/parrainage" className="inline-flex min-h-[44px] items-center justify-center gap-2 text-petit font-semibold text-green-700">
            <Gift aria-hidden size={16} /> Ou invitez {g.parrainageSeuil} personnes : la formule vous est offerte
          </Link>
        </>
      )}
      {groupe.reglage ? (
        <p className="text-mention leading-relaxed text-ink-muted">
          Administrateur : {groupe.existe ? "le lien est en place" : "aucun lien pour l'instant"}. Il se colle dans Admin → Réglages, ligne « {groupe.reglage} ». Dans le groupe, activez « Approuver les nouveaux membres ».
        </p>
      ) : null}
    </Carte>
  );
}
