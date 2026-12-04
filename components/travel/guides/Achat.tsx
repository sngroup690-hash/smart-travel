"use client";

// Boutons d'achat des guides, barre d'achat toujours visible et suivi du pixel Meta des guides.
// Le paiement se fait sur la boutique Chariow : ici on compte seulement « vue du guide » et « début du paiement ».

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { cx } from "@/components/ui/base";
import { PIXEL_META } from "@/lib/travel/pixel";

type InfosPixel = { pixel?: string; slug: string; titre: string; prix: number };

const pixelsCharges = new Set<string>();

/** Le pixel des guides s'il est réglé dans l'admin, sinon celui de Smart TRAVEL. */
function envoyer(p: InfosPixel, nom: string) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  const id = p.pixel || PIXEL_META;
  try {
    if (p.pixel && !pixelsCharges.has(p.pixel)) {
      window.fbq("init", p.pixel);
      pixelsCharges.add(p.pixel);
    }
    window.fbq("trackSingle", id, nom, {
      content_ids: [p.slug],
      content_name: p.titre,
      content_type: "product",
      value: p.prix,
      currency: "XAF",
    });
  } catch {
    // Le suivi ne doit jamais gêner l'achat.
  }
}

/** Compte une vue du guide (une fois, dès que le pixel est prêt). */
export function VueGuide(p: InfosPixel) {
  const { pixel, slug, titre, prix } = p;
  useEffect(() => {
    let essais = 0;
    const t = window.setInterval(() => {
      essais += 1;
      if (typeof window.fbq === "function") {
        envoyer({ pixel, slug, titre, prix }, "ViewContent");
        window.clearInterval(t);
      } else if (essais > 20) window.clearInterval(t);
    }, 500);
    return () => window.clearInterval(t);
  }, [pixel, slug, titre, prix]);
  return null;
}

export function BoutonAchat({
  href,
  texte,
  pixel,
  className,
  grand = true,
}: {
  href: string;
  texte: string;
  pixel: InfosPixel;
  className?: string;
  grand?: boolean;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => envoyer(pixel, "InitiateCheckout")}
      className={cx(
        "bouton-vert bouton-brille relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-champ font-bold",
        grand ? "min-h-[54px] px-6 text-[17px]" : "min-h-[48px] px-4 text-[15px] sm:px-5",
        className,
      )}
    >
      <Download aria-hidden size={grand ? 18 : 17} />
      {texte}
    </a>
  );
}

/**
 * Barre d'achat fixée en bas de l'écran.
 * Téléphone et tablette : toujours là. Ordinateur : là dès que la carte d'achat de droite n'est plus à l'écran.
 */
export function BarreAchat({
  href,
  texte,
  pixel,
  sousTitre,
  prix,
  prixBarre,
  idCarte,
}: {
  href: string;
  texte: string;
  pixel: InfosPixel;
  sousTitre: string;
  prix: string;
  prixBarre?: string;
  idCarte: string;
}) {
  const [carteVisible, setCarteVisible] = useState(true);
  useEffect(() => {
    const el = document.getElementById(idCarte);
    if (!el) {
      setCarteVisible(false);
      return;
    }
    const o = new IntersectionObserver(([e]) => setCarteVisible(e.isIntersecting), { threshold: 0.25 });
    o.observe(el);
    return () => o.disconnect();
  }, [idCarte]);

  return (
    <div
      className={cx(
        "barre-achat fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--bg)]/95 px-4 py-3 pb-safe shadow-[0_-10px_30px_-12px_rgb(0_0_0/0.35)] backdrop-blur",
        carteVisible && "lg:hidden",
      )}
    >
      <div className="mx-auto flex max-w-[1180px] items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-mention text-ink-muted">{sousTitre}</p>
          <p className="flex items-baseline gap-2">
            <span className="font-titre text-[18px] leading-tight font-bold whitespace-nowrap text-ink sm:text-[20px]">{prix}</span>
            {prixBarre ? <s className="hidden text-mention whitespace-nowrap text-ink-muted sm:inline">{prixBarre}</s> : null}
          </p>
        </div>
        <BoutonAchat href={href} texte={texte} pixel={pixel} grand={false} className="shrink-0" />
      </div>
    </div>
  );
}
