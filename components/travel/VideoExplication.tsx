"use client";

// Frank (18/11/2026) : une vidéo qui explique toute la plateforme, étape par étape (inscription, dossier, budget,
// feuille de route, démarches, langues, emploi et CV, guide du pays, conseiller, billet, guide offert, formules).
// Montrée dans le tunnel (après le premier écran) et en tête du guide offert. Rien ne se télécharge avant le clic
// (preload="none") : seule l'image d'attente est chargée ; le fichier est exclu de la copie hors connexion.

import { useRef, useState } from "react";
import { Play } from "lucide-react";

// 20/11/2026 : la vidéo de base « Rester ou partir » (79 s, motion design) remplace la visite guidée du 18/11, refusée par Frank.
// Fichiers : public/videos/smart-travel-rester-ou-partir.mp4 et .jpg.
export const VIDEO_PRETE = true;

export const VIDEO_EXPLICATION = { mp4: "/videos/smart-travel-rester-ou-partir.mp4", image: "/videos/smart-travel-rester-ou-partir.jpg", duree: "1 min 20" };

export function VideoExplication({ titre = "Rester ou partir, avec un vrai plan", sombre = true }: { titre?: string; sombre?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [lancee, setLancee] = useState(false);
  if (!VIDEO_PRETE) return null;
  const lancer = () => {
    const v = ref.current;
    if (!v) return;
    setLancee(true);
    v.controls = true;
    void v.play().catch(() => undefined);
  };
  return (
    <figure className="imprimer-cache mx-auto w-full max-w-[360px]">
      <figcaption className={`mb-3 text-center font-titre text-[18px] font-bold leading-snug ${sombre ? "text-[#ffffff]" : "text-ink"}`}>
        {titre}
        <span className={`mt-0.5 block text-mention font-semibold ${sombre ? "text-[rgba(255,255,255,0.65)]" : "text-ink-muted"}`}>Vidéo de {VIDEO_EXPLICATION.duree}, avec le son</span>
      </figcaption>
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-[#011a14] shadow-[0_24px_60px_rgba(0,0,0,0.45)] ring-1 ring-[rgba(255,212,59,0.35)]">
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          src={VIDEO_EXPLICATION.mp4}
          poster={VIDEO_EXPLICATION.image}
          preload="none"
          playsInline
          controls={lancee}
          controlsList="nodownload"
          onEnded={() => setLancee(false)}
        />
        {!lancee ? (
          <button
            type="button"
            onClick={lancer}
            aria-label="Regarder la vidéo"
            className="absolute inset-0 flex items-center justify-center bg-[rgba(0,0,0,0.18)] transition hover:bg-[rgba(0,0,0,0.05)]"
          >
            <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#ffd43b] text-[#0e1712] shadow-[0_0_0_10px_rgba(255,212,59,0.25)]">
              <Play aria-hidden size={34} className="ml-1" fill="currentColor" />
            </span>
          </button>
        ) : null}
      </div>
    </figure>
  );
}
