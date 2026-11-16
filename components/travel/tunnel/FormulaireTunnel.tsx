"use client";

// Le formulaire du tunnel (nom + e-mail) et la barre « Finaliser mon inscription » toujours visible.
// Page d'un pays (/inscription/ca) : le pays devient la destination du questionnaire et choisit le groupe WhatsApp.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { useSession } from "@/components/travel/Session";

export function FormulaireTunnel({ pays = null, bouton = "Accéder à la plateforme" }: { pays?: string | null; bouton?: string }) {
  const s = useSession();
  const routeur = useRouter();
  const { changer, pret } = s;

  // Après la relecture des réponses du téléphone (sinon elle effacerait le pays).
  useEffect(() => {
    if (pays && pret) changer({ destination: pays });
  }, [pays, pret, changer]);

  return (
    <div data-tunnel-formulaire className="flex flex-col gap-3">
      <EntreeRapide bouton={bouton} surEntree={(nouveau) => routeur.push(nouveau ? "/inscription/groupe" : "/accueil")} />
      <p className="flex items-center justify-center gap-1.5 text-center text-mention text-ink-muted">
        <Lock aria-hidden size={13} className="shrink-0" /> Aucun paiement, aucune carte bancaire à l&apos;inscription.
      </p>
    </div>
  );
}

/** Barre collée en bas de l'écran : elle ramène au formulaire. Cachée quand un formulaire est déjà à l'écran. */
export function BarreInscription() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const formulaires = Array.from(document.querySelectorAll("[data-tunnel-formulaire]"));
    if (!formulaires.length || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const aLEcran = new Set<Element>();
    const observateur = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) {
          if (e.isIntersecting) aLEcran.add(e.target);
          else aLEcran.delete(e.target);
        }
        setVisible(aLEcran.size === 0);
      },
      { threshold: 0.2 },
    );
    formulaires.forEach((f) => observateur.observe(f));
    return () => observateur.disconnect();
  }, []);

  function finaliser() {
    const cible = document.querySelector<HTMLElement>("#inscription [data-tunnel-formulaire]") ?? document.querySelector<HTMLElement>("[data-tunnel-formulaire]");
    if (!cible) return;
    cible.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => cible.querySelector<HTMLInputElement>("[data-entree-nom]")?.focus({ preventScroll: true }), 450);
  }

  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 transition-transform duration-300 ${visible ? "translate-y-0" : "pointer-events-none translate-y-[130%]"}`}
      style={{ background: "linear-gradient(180deg, transparent, var(--bg) 38%)" }}
    >
      <button
        type="button"
        tabIndex={visible ? 0 : -1}
        onClick={finaliser}
        className="bouton-vert mx-auto flex min-h-[56px] w-full max-w-[520px] items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold shadow-carte"
      >
        Finaliser mon inscription <ArrowRight aria-hidden size={20} />
      </button>
    </div>
  );
}
