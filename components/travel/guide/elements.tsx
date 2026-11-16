"use client";

// Petites briques du guide : montant avec sa conversion, lien de source, liste à puces, carte de verrou.

import Link from "next/link";
import { ExternalLink, Gift, Lock } from "lucide-react";
import { Carte } from "@/components/ui/base";
import { convertir, ecrire } from "@/lib/travel/devises";
import { nomDeSite, type FormuleComplete } from "@/lib/travel/guide";
import type { Montant } from "@/lib/travel/types";
import { useSession } from "../Session";

export function Source({ url, libelle }: { url: string; libelle?: string }) {
  if (!/^https:\/\//.test(url)) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[32px] items-center gap-1 text-mention text-ink-muted underline decoration-line underline-offset-2 hover:text-ink">
      {libelle ?? `Source : ${nomDeSite(url)}`} <ExternalLink aria-hidden size={12} />
    </a>
  );
}

/** « 11 904 € (environ 7 808 000 FCFA) », avec la mention de l'unité et la source. */
export function ValeurMontant({ m }: { m: Montant }) {
  const s = useSession();
  if (m.nonExige) return <span className="font-semibold text-ink">Non exigée</span>;
  if (m.sansMontantFixe) return <span className="font-semibold text-ink">Demandée, sans montant fixe publié</span>;
  if (m.montant === null) return <span className="font-semibold text-ink">À confirmer</span>;
  // La conversion se fait vers la monnaie de la personne (le franc CFA par défaut) ; un montant déjà dans cette
  // monnaie est montré en euros. Sans taux du jour pour la devise, pas de conversion plutôt qu'un chiffre faux.
  const locale = s.reponses.devise || "XAF";
  const deviseAutre = m.devise === locale ? "EUR" : locale;
  const autre = convertir(m.montant, m.devise, deviseAutre, s.taux);
  const unite = m.unite === "mois" ? " par mois" : m.unite === "jour" ? " par jour" : "";
  return (
    <span className="montant">
      <strong className="text-ink">
        {ecrire(m.montant, m.devise)}
        {unite}
      </strong>
      {autre !== null && deviseAutre !== m.devise ? <span className="text-ink-muted"> (environ {ecrire(autre, deviseAutre)})</span> : null}
    </span>
  );
}

export function LigneMontant({ libelle, m }: { libelle: string; m: Montant }) {
  return (
    <li className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0">
      <span className="text-petit text-ink-muted">{m.libelle || libelle}</span>
      <span className="text-[15px]">
        <ValeurMontant m={m} />
      </span>
      {m.detail ? <span className="text-mention leading-relaxed text-ink-muted">{m.detail}</span> : null}
      {m.source ? <Source url={m.source} /> : null}
    </li>
  );
}

export function Puces({ elements, ton = "neutre" }: { elements: string[]; ton?: "neutre" | "alerte" }) {
  if (!elements.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {elements.map((e) => (
        <li key={e} className="flex gap-2 text-petit leading-relaxed text-ink">
          <span aria-hidden className={ton === "alerte" ? "mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" : "mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-green-600"} />
          <span className="min-w-0">{e}</span>
        </li>
      ))}
    </ul>
  );
}

/** Ce que voit la personne sans la formule Complet. Le prix vient de la base (table tv_formules). */
export function CarteVerrou({ formule, nomGuide, seuil }: { formule: FormuleComplete | null; nomGuide: string; seuil?: number }) {
  const prix = formule?.prix ? `${new Intl.NumberFormat("fr-FR").format(formule.prix).replace(/[  ]/g, " ")} FCFA` : null;
  return (
    <Carte phare className="flex flex-col gap-3">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <Lock aria-hidden size={18} className="text-yellow-500" /> {nomGuide} est réservé à la formule {formule?.nom ?? "Complet"}
      </p>
      <p className="text-petit leading-relaxed text-ink-muted">
        {prix ? (
          <>
            <strong className="montant text-ink">{prix}</strong>
            {formule?.jours ? ` pour ${formule.jours} jours` : ""} : les guides des dix destinations, avec chaque étape, le budget, l&apos;installation, le travail, les pièges et les sources officielles.
          </>
        ) : (
          "Les guides des dix destinations, avec chaque étape, le budget, l'installation, le travail, les pièges et les sources officielles."
        )}
      </p>
      <Link href="/abonnement" className="bouton-or inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
        Voir la formule {formule?.nom ?? "Complet"}
      </Link>
      <Link href="/parrainage" className="inline-flex min-h-[44px] items-center justify-center gap-2 text-center text-petit font-semibold text-green-700">
        <Gift aria-hidden size={16} /> {seuil ? `Ou invitez ${seuil} personnes : la formule vous est offerte` : "Ou invitez vos proches : la formule peut vous être offerte"}
      </Link>
    </Carte>
  );
}
