"use client";

// Lecture seule pendant l'essai (décision de Frank du 16/11/2026) : ni PDF, ni copie, ni impression, et un filigrane
// au nom de la personne. Aucun site ne peut interdire la capture d'écran d'un téléphone (elle est faite par le système,
// pas par la page) : le filigrane rend chaque capture reconnaissable, et le guide se masque quand la page passe en
// arrière-plan ou qu'une touche de capture est pressée sur ordinateur.

import { useEffect, useState } from "react";

const TOUCHES_CAPTURE = new Set(["printscreen", "snapshot"]);

/** Vrai pendant que le guide doit être masqué (page en arrière-plan, touche de capture pressée). */
export function useLectureSeule(actif: boolean): boolean {
  const [masque, setMasque] = useState(false);

  useEffect(() => {
    if (!actif) {
      setMasque(false);
      return;
    }
    let minuteur = 0;
    const masquerUnInstant = (ms: number) => {
      setMasque(true);
      window.clearTimeout(minuteur);
      minuteur = window.setTimeout(() => setMasque(false), ms);
    };
    const surVisibilite = () => setMasque(document.visibilityState === "hidden");
    const surFlou = () => setMasque(true);
    const surRetour = () => setMasque(false);
    const surTouche = (e: KeyboardEvent) => {
      const k = (e.key || "").toLowerCase();
      const capture = TOUCHES_CAPTURE.has(k) || (e.metaKey && e.shiftKey && ["3", "4", "5", "s"].includes(k));
      const imprimerOuGarder = (e.ctrlKey || e.metaKey) && ["p", "s"].includes(k);
      if (!capture && !imprimerOuGarder) return;
      e.preventDefault();
      masquerUnInstant(2000);
      // Sur ordinateur, la touche « Impr. écran » met l'image dans le presse-papiers : on le vide quand c'est permis.
      try {
        void navigator.clipboard?.writeText("").catch(() => undefined);
      } catch {
        // Presse-papiers refusé : rien à faire.
      }
    };
    document.addEventListener("visibilitychange", surVisibilite);
    window.addEventListener("blur", surFlou);
    window.addEventListener("focus", surRetour);
    window.addEventListener("keydown", surTouche, true);
    window.addEventListener("keyup", surTouche, true);
    return () => {
      window.clearTimeout(minuteur);
      document.removeEventListener("visibilitychange", surVisibilite);
      window.removeEventListener("blur", surFlou);
      window.removeEventListener("focus", surRetour);
      window.removeEventListener("keydown", surTouche, true);
      window.removeEventListener("keyup", surTouche, true);
    };
  }, [actif]);

  return masque;
}

const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Le texte du filigrane, répété en biais sur tout le guide. Il ne gêne ni la lecture ni les touchers. */
export function Filigrane({ texte }: { texte: string }) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200">` +
    `<text x="160" y="104" text-anchor="middle" transform="rotate(-28 160 100)" fill="#8a9a91" fill-opacity="0.2" font-family="Arial, Helvetica, sans-serif" font-size="14">${echapper(texte)}</text>` +
    `</svg>`;
  return (
    <div
      aria-hidden
      data-filigrane
      className="pointer-events-none absolute inset-0 z-20"
      style={{ backgroundImage: `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`, backgroundRepeat: "repeat" }}
    />
  );
}

/** À l'impression, pendant l'essai : la page n'imprime qu'un message, jamais le guide. */
export const STYLE_IMPRESSION_BLOQUEE = `
@media print {
  body > * { display:none !important; }
  body::after { content:"Le téléchargement et l'impression des guides Smart TRAVEL sont réservés à la formule Complet."; display:block; padding:48px 32px; font:16px/1.5 Arial, sans-serif; color:#13201a; }
  html, body { background:#ffffff !important; }
}`;

/** Ce qu'on retire au toucher pendant l'essai : sélection, copie, appui long, glisser. */
export const PROTEGER = {
  onCopy: (e: React.ClipboardEvent) => e.preventDefault(),
  onCut: (e: React.ClipboardEvent) => e.preventDefault(),
  onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  onDragStart: (e: React.DragEvent) => e.preventDefault(),
  style: { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" } as React.CSSProperties,
};
