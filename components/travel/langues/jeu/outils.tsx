"use client";

// Petites briques communes aux écrans du jeu : icônes des thèmes et des missions, bouton « Écouter », effets.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Briefcase, Bus, ChefHat, Clapperboard, Coins, FileText, Gamepad2, GraduationCap, House, ListOrdered, Lock, MessageCircle, MessagesSquare, Music, Puzzle, Shirt, Smartphone, Sparkles, Target, Timer, Trophy, Volume2,
  type LucideIcon,
} from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { dire, voixPour } from "@/lib/travel/langues/jeu/voix";
import type { Genre } from "@/lib/travel/langues/jeu/types";

export const ICONES_THEMES: Record<string, LucideIcon> = {
  sport: Trophy,
  musique: Music,
  mangas: Sparkles,
  series: Clapperboard,
  debats: MessagesSquare,
  cuisine: ChefHat,
  jeux: Gamepad2,
  mode: Shirt,
  tech: Smartphone,
  business: Coins,
  visa: FileText,
  logement: House,
  travail: Briefcase,
  universite: GraduationCap,
  quotidien: Bus,
};

export const ICONES_GENRES: Record<Genre, LucideIcon> = {
  MOT: Puzzle,
  DIALOGUE: MessageCircle,
  ORDRE: ListOrdered,
  VRAI_FAUX: Target,
  CHRONO: Timer,
};

/** Bouton « Écouter » : lit le texte avec la voix du téléphone. Absent si le téléphone ne sait pas lire cette langue. */
export function Ecouter({ texte, voix, className, libelle = "Écouter" }: { texte: string; voix: string; className?: string; libelle?: string }) {
  const [possible, setPossible] = useState(false);
  useEffect(() => {
    setPossible(voixPour(voix));
  }, [voix]);
  if (!possible || !texte) return null;
  return (
    <button
      type="button"
      onClick={() => dire(texte, voix)}
      aria-label={`${libelle} : ${texte}`}
      className={cx("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-green-700 transition-colors hover:border-green-600", className)}
    >
      <Volume2 aria-hidden size={20} />
    </button>
  );
}

function calme(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Petite secousse : mauvaise réponse. */
export function secouer(element: HTMLElement | null) {
  if (!element || calme() || !element.animate) return;
  element.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 260, easing: "ease-out" });
}

/** Petit rebond : bonne réponse. */
export function rebondir(element: HTMLElement | null) {
  if (!element || calme() || !element.animate) return;
  element.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 240, easing: "ease-out" });
}

/** Un nombre qui monte jusqu'à sa valeur (les miles gagnés). */
export function useCompteur(cible: number, duree = 900): number {
  const [valeur, setValeur] = useState(0);
  useEffect(() => {
    if (calme() || cible <= 0) {
      setValeur(cible);
      return;
    }
    let vivant = true;
    const debut = performance.now();
    const pas = (t: number) => {
      if (!vivant) return;
      const avance = Math.min(1, (t - debut) / duree);
      setValeur(Math.round(cible * (1 - Math.pow(1 - avance, 3))));
      if (avance < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
    return () => {
      vivant = false;
    };
  }, [cible, duree]);
  return valeur;
}

/** Bandeau de retour après une réponse : vert si c'est juste, sobre sinon. */
export function Retour({ juste, titre, children }: { juste: boolean; titre: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Le retour et le bouton qui le suit sont amenés à l'écran : personne ne doit les chercher plus bas.
  useEffect(() => {
    const minuteur = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: calme() ? "auto" : "smooth", block: "center" }), 120);
    return () => window.clearTimeout(minuteur);
  }, []);
  return (
    <div ref={ref} role="status" className={cx("animate-monter rounded-champ border p-3", juste ? "border-green-600 bg-green-100" : "border-line bg-white")}>
      <p className={cx("font-semibold", juste ? "text-green-700" : "text-ink")}>{titre}</p>
      {children ? <div className="mt-1 text-petit leading-relaxed text-ink">{children}</div> : null}
    </div>
  );
}

/** Ce que voit la personne sans accès complet quand sa mission du jour est faite. */
export function CarteLimite() {
  return (
    <Carte phare className="flex flex-col gap-2">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <Lock aria-hidden size={18} className="text-yellow-500" /> Votre mission gratuite du jour est faite
      </p>
      <p className="text-petit leading-relaxed text-ink-muted">Revenez demain : votre série de jours continue. Avec l&apos;abonnement, toutes les missions du jour et toutes les vidéos sont ouvertes.</p>
      <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
        Voir les formules
      </Link>
    </Carte>
  );
}
