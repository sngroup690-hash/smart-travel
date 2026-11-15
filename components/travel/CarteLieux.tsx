"use client";

// Carte des lieux utiles (OpenStreetMap, gratuite, sans clé). La bibliothèque de carte est chargée
// seulement quand la personne ouvre cet écran.

import { useEffect, useRef, useState } from "react";
import type { Position } from "@/lib/travel/distance";
import type { Point } from "@/lib/travel/types";

const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4";

type Marqueur = { addTo: (c: Carte) => Marqueur; on: (e: string, f: () => void) => Marqueur; remove: () => void; bindTooltip: (t: string) => Marqueur };
type Carte = { setView: (c: [number, number], z: number) => Carte; fitBounds: (b: [number, number][], o?: object) => Carte; remove: () => void; invalidateSize: () => void };
type Leaflet = {
  map: (el: HTMLElement, o?: object) => Carte;
  tileLayer: (u: string, o: object) => { addTo: (c: Carte) => void };
  marker: (c: [number, number], o: object) => Marqueur;
  divIcon: (o: object) => object;
};

let chargement: Promise<Leaflet> | null = null;

function chargerLeaflet(): Promise<Leaflet> {
  if (chargement) return chargement;
  chargement = new Promise<Leaflet>((ok, echec) => {
    const deja = (window as unknown as { L?: Leaflet }).L;
    if (deja) return ok(deja);
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = `${LEAFLET}/leaflet.min.css`;
    document.head.appendChild(style);
    const script = document.createElement("script");
    script.src = `${LEAFLET}/leaflet.min.js`;
    script.async = true;
    script.onload = () => {
      const L = (window as unknown as { L?: Leaflet }).L;
      if (L) ok(L);
      else echec(new Error("carte indisponible"));
    };
    script.onerror = () => echec(new Error("carte indisponible"));
    document.head.appendChild(script);
  });
  chargement.catch(() => {
    chargement = null;
  });
  return chargement;
}

const pastille = (couleur: string, taille: number) =>
  `<span style="display:block;width:${taille}px;height:${taille}px;border-radius:9999px;background:${couleur};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.45)"></span>`;

export function CarteLieux({ points, position, choisi, surChoix }: { points: Point[]; position: Position | null; choisi: string | null; surChoix: (id: string) => void }) {
  const cadre = useRef<HTMLDivElement>(null);
  const carte = useRef<Carte | null>(null);
  const marqueurs = useRef<Marqueur[]>([]);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const places = points.filter((p) => p.latitude !== null && p.longitude !== null);
  const signature = places.map((p) => p.id).join(",") + `|${position?.latitude ?? ""},${position?.longitude ?? ""}|${choisi ?? ""}`;

  useEffect(() => {
    let vivant = true;
    chargerLeaflet()
      .then((L) => {
        if (!vivant || !cadre.current) return;
        if (!carte.current) {
          carte.current = L.map(cadre.current, { scrollWheelZoom: false, attributionControl: true });
          L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap" }).addTo(carte.current);
        }
        marqueurs.current.forEach((m) => m.remove());
        marqueurs.current = [];
        const coins: [number, number][] = [];
        for (const p of places) {
          const c: [number, number] = [p.latitude as number, p.longitude as number];
          coins.push(c);
          const actif = p.id === choisi;
          const m = L.marker(c, { icon: L.divIcon({ className: "", html: pastille(actif ? "#ffd43b" : "#2fd17f", actif ? 24 : 18), iconSize: [actif ? 24 : 18, actif ? 24 : 18] }), title: p.nom })
            .addTo(carte.current)
            .bindTooltip(p.nom)
            .on("click", () => surChoix(p.id));
          marqueurs.current.push(m);
        }
        if (position) {
          const c: [number, number] = [position.latitude, position.longitude];
          coins.push(c);
          marqueurs.current.push(L.marker(c, { icon: L.divIcon({ className: "", html: pastille("#4da3ff", 16), iconSize: [16, 16] }), title: "Vous êtes ici" }).addTo(carte.current).bindTooltip("Vous êtes ici"));
        }
        const cible = places.find((p) => p.id === choisi);
        if (cible) carte.current.setView([cible.latitude as number, cible.longitude as number], 15);
        else if (coins.length > 1) carte.current.fitBounds(coins, { padding: [28, 28], maxZoom: 14 });
        else if (coins.length === 1) carte.current.setView(coins[0], 13);
        else carte.current.setView([3.87, 11.52], 6);
        carte.current.invalidateSize();
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(
    () => () => {
      carte.current?.remove();
      carte.current = null;
    },
    [],
  );

  if (etat === "erreur") return <p className="rounded-carte border border-line p-4 text-petit text-ink-muted">La carte ne peut pas s&apos;afficher sans connexion. La liste ci-dessous reste complète.</p>;
  return (
    <div className="relative overflow-hidden rounded-carte border border-line">
      <div ref={cadre} className="h-[280px] w-full bg-white lg:h-[360px]" role="application" aria-label="Carte des lieux utiles" />
      {etat === "en-cours" ? <div className="absolute inset-0 animate-pulse bg-line" aria-busy /> : null}
    </div>
  );
}
