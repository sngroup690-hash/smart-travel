"use client";

// Abonnement : où en est l'accès, et les formules (prix en euros, équivalent dans la monnaie de la personne).

import { useEffect, useState } from "react";
import { Check, Clock, ShieldCheck } from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { depuisEuro, ecrire } from "@/lib/travel/devises";
import { etatAcces } from "@/lib/travel/essai";
import type { Formule } from "@/lib/travel/base";
import { useSession } from "./Session";

const INCLUS = [
  "Toutes les étapes de la feuille de route, avec pièces, adresses et coûts",
  "Les motifs de refus les plus fréquents et les conseils du terrain",
  "La carte complète des démarches dans votre ville",
  "Les mises à jour dès qu'un montant ou une règle change",
];

export function Abonnement() {
  const s = useSession();
  const [formules, setFormules] = useState<Formule[]>([]);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [maintenant, setMaintenant] = useState<Date | null>(null);

  useEffect(() => {
    setMaintenant(new Date());
    let vivant = true;
    import("@/lib/travel/base")
      .then(({ lireFormules }) => lireFormules())
      .then((f) => {
        if (!vivant) return;
        setFormules(f);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, []);

  const acces = maintenant ? etatAcces(s.essaiFin, s.abonnementFin, maintenant) : null;
  const locale = s.reponses.devise && s.reponses.devise !== "EUR" ? s.reponses.devise : "XAF";
  const moinsCher = formules.length ? Math.min(...formules.map((f) => f.prixEur / f.jours)) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">Abonnement</p>
        <h1 className="titre-lueur text-[24px]">Tout votre dossier, jusqu&apos;au départ</h1>
      </div>

      {acces ? (
        <Carte phare className="flex items-center gap-3">
          <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", acces.acces === "EXPIRE" ? "bg-yellow-100 text-yellow-500" : "bg-green-100 text-green-700")}>
            {acces.acces === "ACTIF" ? <ShieldCheck aria-hidden size={20} /> : <Clock aria-hidden size={20} />}
          </span>
          <p className="min-w-0 text-[15px] text-ink">
            {acces.acces === "ACTIF" ? (
              <>
                Abonnement actif jusqu&apos;au <strong>{new Date(s.abonnementFin as string).toLocaleDateString("fr-FR")}</strong>.
              </>
            ) : acces.acces === "ESSAI" ? (
              <>
                Essai gratuit : <strong className="montant">{acces.joursRestants} {acces.joursRestants > 1 ? "jours restants" : "jour restant"}</strong>. Tout est ouvert jusque-là.
              </>
            ) : (
              <>Votre essai est terminé. Les deux premières étapes et votre score restent gratuits.</>
            )}
          </p>
        </Carte>
      ) : null}

      <Carte>
        <h2 className="mb-2 text-[16px] text-ink">Ce que l&apos;abonnement ouvre</h2>
        <ul className="flex flex-col gap-2 text-petit text-ink">
          {INCLUS.map((ligne) => (
            <li key={ligne} className="flex items-start gap-2">
              <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              {ligne}
            </li>
          ))}
        </ul>
      </Carte>

      {etat === "en-cours" ? <div className="carte h-[140px] animate-pulse rounded-carte" aria-busy /> : null}
      {etat === "erreur" ? (
        <Carte>
          <p className="text-petit text-ink">Pas de connexion. Les formules s&apos;afficheront dès le retour du réseau.</p>
        </Carte>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {formules.map((f) => {
          const enLocal = depuisEuro(f.prixEur, locale, s.taux);
          const avantage = formules.length > 1 && f.prixEur / f.jours === moinsCher;
          return (
            <div key={f.code} className={cx("flex flex-col gap-2 rounded-carte p-4", avantage ? "carte-phare" : "carte")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] text-ink">{f.nom}</h2>
                {avantage ? <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-mention font-semibold text-ink">Le plus avantageux</span> : null}
              </div>
              <p className="montant font-titre text-[30px] font-bold leading-none text-ink">{ecrire(f.prixEur, "EUR")}</p>
              <p className="montant text-petit text-ink-muted">{enLocal === null ? "" : `soit environ ${ecrire(enLocal, locale)}`} · {f.jours} jours</p>
              <p className="text-petit text-ink-muted">{f.description}</p>
              <button type="button" disabled className="bouton-or mt-auto inline-flex min-h-[46px] cursor-not-allowed items-center justify-center rounded-champ px-4 text-[15px] font-semibold opacity-60">
                Paiement Mobile Money : ouverture imminente
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-mention text-ink-muted">Paiement par Orange Money, MTN MoMo, Wave ou carte bancaire. Sans engagement : l&apos;abonnement ne se renouvelle pas tout seul.</p>
    </div>
  );
}
