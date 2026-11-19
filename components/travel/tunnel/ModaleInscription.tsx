"use client";

// Comme la page de l'atelier Smart Gain : TOUS les boutons « Accéder à la plateforme » (liens href="#inscription")
// ouvrent le formulaire tout de suite, dans une fenêtre par-dessus la page. La personne s'inscrit là où elle a décidé,
// sans devoir descendre. Page d'un pays : le pays devient la destination du questionnaire.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, X } from "lucide-react";
import { NOM } from "@/components/travel/Coque";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { useSession } from "@/components/travel/Session";
import { lireSuite, ouvrirCadeau } from "@/lib/travel/tunnel";

export function ModaleInscription({ pays = null, titre }: { pays?: string | null; titre: string }) {
  const s = useSession();
  const routeur = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const { changer, pret } = s;

  // 20/11 (Frank) : une personne déjà inscrite sur ce téléphone est reconnue et va directement à la page de son lien
  // (?voir=1 : montrer quand même le tunnel, pour l'équipe)
  useEffect(() => {
    if (!pret || !s.compteVerifie || !s.userId || new URLSearchParams(window.location.search).has("voir")) return;
    routeur.replace(lireSuite() ?? "/accueil");
  }, [pret, s.compteVerifie, s.userId, routeur]);

  // Après la relecture des réponses du téléphone (sinon elle effacerait le pays).
  useEffect(() => {
    if (pays && pret) changer({ destination: pays });
  }, [pays, pret, changer]);

  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const lien = (e.target as HTMLElement | null)?.closest?.('a[href="#inscription"]');
      if (!lien || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      setOuverte(true);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuverte(false);
    };
    document.addEventListener("click", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("click", clic);
      document.removeEventListener("keydown", touche);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = ouverte ? "hidden" : "";
    if (ouverte) window.setTimeout(() => document.querySelector<HTMLInputElement>("[data-modale-inscription] [data-entree-nom]")?.focus(), 80);
    return () => {
      document.body.style.overflow = "";
    };
  }, [ouverte]);

  if (!ouverte) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titre}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(1,11,8,0.78)] backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => setOuverte(false)}
    >
      <div
        data-modale-inscription
        className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-line bg-bg p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] shadow-carte sm:rounded-[2rem] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-mention font-bold uppercase tracking-[0.2em] text-[#3fe08e]">Inscription en 30 secondes</p>
            <p className="mt-1 font-titre text-[22px] font-bold leading-tight text-ink">{titre}</p>
            <p className="mt-1 text-petit text-ink-muted">Votre nom, votre e-mail et votre numéro WhatsApp. Pas de mot de passe à retenir.</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-yellow-100 px-3 py-1 text-mention font-semibold text-ink">Cadeau : votre guide pratique complet, tout de suite après l&apos;inscription</p>
          </div>
          <button type="button" onClick={() => setOuverte(false)} aria-label="Fermer" className="grid h-10 w-10 flex-none place-items-center rounded-full border border-line text-ink-muted">
            <X aria-hidden size={18} />
          </button>
        </div>
        {/* Frank (18/11/2026) : plus de détour par le groupe WhatsApp (les inscrits partaient sur WhatsApp et ne
            faisaient jamais leur dossier). Accès offert ouvert tout de suite, puis le dossier ; le groupe est proposé
            par le bandeau de l'espace. */}
        <EntreeRapide
          bouton={`Entrer dans ${NOM}`}
          surEntree={(nouveau) => {
            const suite = lireSuite();
            if (!nouveau) return routeur.push(suite ?? "/accueil");
            void ouvrirCadeau()
              .catch(() => undefined)
              .finally(() => routeur.push(suite ?? "/bienvenue"));
          }}
        />
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-mention text-ink-muted">
          <Lock aria-hidden size={13} className="shrink-0" /> Aucune carte bancaire · Vos informations restent privées
        </p>
      </div>
    </div>
  );
}
