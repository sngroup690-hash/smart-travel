"use client";

// Les animations qui demandent un peu de script : apparition au défilement, compteurs qui montent, départ préparé.
// Sans script (ou s'il échoue), tout le contenu reste visible et les chiffres sont écrits en entier.

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Projet } from "@/lib/travel/types";
import { useSession } from "../Session";
import css from "./animations.module.css";

const reduit = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Fait apparaître son contenu quand il entre dans l'écran. Un bloc déjà visible à l'arrivée n'est jamais caché.
 * Le seuil est à zéro : un très grand bloc apparaît dès que son premier pixel entre (un seuil en pourcentage
 * ne serait jamais atteint par un bloc plus haut que l'écran).
 */
export function Reveler({
  children,
  delai = 0,
  comme: Balise = "div",
  className = "",
  id,
  "aria-labelledby": titre,
}: {
  children: ReactNode;
  delai?: number;
  comme?: ElementType;
  className?: string;
  id?: string;
  "aria-labelledby"?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [etat, setEtat] = useState<"" | "cache" | "vu">("");

  useEffect(() => {
    const el = ref.current;
    if (!el || reduit() || typeof IntersectionObserver === "undefined") return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; // déjà à l'écran : on n'y touche pas
    setEtat("cache");
    const obs = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((e) => e.isIntersecting)) {
          setEtat("vu");
          obs.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );
    obs.observe(el);
    // Filet de sécurité : si l'observateur ne se déclenche jamais (onglet figé), le bloc finit par apparaître quand on y arrive.
    const secours = () => {
      const b = el.getBoundingClientRect();
      if (b.top < window.innerHeight * 1.1) {
        setEtat("vu");
        obs.disconnect();
        window.removeEventListener("scroll", secours);
      }
    };
    window.addEventListener("scroll", secours, { passive: true });
    return () => {
      obs.disconnect();
      window.removeEventListener("scroll", secours);
    };
  }, []);

  return (
    <Balise ref={ref} id={id} aria-labelledby={titre} data-etat={etat || undefined} className={`${css.revele} ${className}`} style={{ ["--delai" as string]: `${delai}ms` }}>
      {children}
    </Balise>
  );
}

/**
 * Un chiffre qui monte de zéro à sa valeur au moment où il entre dans l'écran.
 * Le vrai chiffre est écrit tant que l'animation n'a pas commencé : si elle ne se lance jamais, il reste juste.
 */
export function Compteur({ valeur, duree = 1400 }: { valeur: number; duree?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [affiche, setAffiche] = useState(valeur);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduit() || valeur <= 0 || typeof IntersectionObserver === "undefined") return;
    let image = 0;
    const lancer = () => {
      const debut = performance.now();
      const pas = (t: number) => {
        // Jamais en dessous de zéro : l'heure de l'image peut précéder `debut` de quelques millisecondes,
        // ce qui affichait un chiffre négatif (« -83 offres ») au premier passage (vu le 16/11).
        const p = Math.max(0, Math.min(1, (t - debut) / duree));
        setAffiche(Math.round(valeur * (1 - Math.pow(1 - p, 3))));
        if (p < 1) image = requestAnimationFrame(pas);
      };
      image = requestAnimationFrame(pas);
    };
    const obs = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((e) => e.isIntersecting)) {
          lancer();
          obs.disconnect();
        }
      },
      { threshold: 0 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(image);
    };
  }, [valeur, duree]);

  return (
    <span ref={ref} className="montant">
      {affiche.toLocaleString("fr-FR").replace(/[  ]/g, " ")}
    </span>
  );
}

/** Bouton qui prépare le questionnaire (pays et projet déjà choisis) puis l'ouvre. */
export function BoutonDepart({ destination, projet, children, className = "" }: { destination: string; projet?: Projet; children: ReactNode; className?: string }) {
  const s = useSession();
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        s.changer(projet ? { destination, projet } : { destination });
        router.push("/bienvenue");
      }}
    >
      {children}
    </button>
  );
}
