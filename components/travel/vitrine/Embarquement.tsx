"use client";

// « Simulation de départ » des pages d'entrée (demande de Frank du 16/11/2026 : la page de connexion animée,
// le départ, l'arrivée, des simulations). Un trajet à la fois : la ville de départ de la personne (Douala sinon),
// l'avion qui vole jusqu'à la ville d'arrivée, les lettres qui se retournent comme sur un tableau d'aéroport,
// puis les vrais chiffres du pays (prix d'appel du billet, offres d'emploi en direct, bourses officielles).
// Les pays dont une porte est fermée en ce moment ne sont pas proposés en simulation, sauf s'ils sont le projet
// de la personne : on le lui montre alors avec le renvoi vers l'avertissement.
// Sans script, ou pour qui a demandé moins de mouvements : le premier trajet reste affiché, immobile.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Briefcase, GraduationCap, Plane, ShieldAlert } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { cx } from "@/components/ui/base";
import { supabase } from "@/lib/supabase";
import { paysDepart } from "@/lib/travel/pays";
import { departDuVisiteur } from "@/lib/travel/tunnel";
import { ecrireMontantPublic, lireResume, type ResumeDestination } from "@/lib/travel/vitrine";
import { useSession } from "../Session";
import css from "./animations.module.css";

const DUREE = 6500; // temps passé sur chaque trajet
const reduit = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function ecrireNombreSimple(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Les trajets proposés : pays avec photo et ville d'arrivée ; le projet de la personne d'abord. */
function choisirTrajets(liste: ResumeDestination[], prefere: string | null): ResumeDestination[] {
  const avecPhoto = liste.filter((d) => d.photo && d.villePhare);
  const ouverts = avecPhoto.filter((d) => !d.alerte).sort((a, b) => b.offres + b.bourses * 50 - (a.offres + a.bourses * 50));
  const mien = prefere ? avecPhoto.find((d) => d.code === prefere) : undefined;
  // Huit trajets au plus : assez pour faire rêver, et les points de navigation tiennent sur une ligne au téléphone.
  return (mien ? [mien, ...ouverts.filter((d) => d.code !== mien.code)] : ouverts).slice(0, 8);
}

export function Embarquement({ destinations, className = "" }: { destinations?: ResumeDestination[]; className?: string }) {
  const s = useSession();
  const [liste, setListe] = useState<ResumeDestination[]>(destinations ?? []);
  const [index, setIndex] = useState(0);
  const [precedent, setPrecedent] = useState<number | null>(null);
  const [enPause, setEnPause] = useState(false);
  const [visible, setVisible] = useState(true);
  const boite = useRef<HTMLElement | null>(null);
  const vol = useRef<SVGAnimateMotionElement | null>(null);

  // Sans liste fournie par la page (écran « Accédez à votre plan »), on la lit dans la base avec la clé publique.
  useEffect(() => {
    if (destinations?.length) return;
    let fini = false;
    supabase()
      .then((c) => c.rpc("tv_vitrines_publiques"))
      .then(({ data }) => {
        if (fini || !Array.isArray(data)) return;
        setListe(data.map(lireResume).filter((d): d is ResumeDestination => d !== null));
      })
      .catch(() => undefined);
    return () => {
      fini = true;
    };
  }, [destinations]);

  // Ville de départ : celle du questionnaire, sinon la grande ville du pays d'où vient la visite
  // (Abidjan, Dakar, Kinshasa, Cotonou…, d'après le témoin tv_pays_visiteur posé par le tunnel), sinon Douala.
  const [paysVisite, setPaysVisite] = useState<string | null>(null);
  useEffect(() => {
    if (s.reponses.paysDepart) return;
    const visiteur = departDuVisiteur(document.cookie);
    if (visiteur) setPaysVisite(visiteur.code);
  }, [s.reponses.paysDepart]);
  const paysD = paysDepart(s.reponses.paysDepart ?? paysVisite);
  const depart = (s.reponses.villeDepart ?? "").trim() || paysD?.villes[0] || "Douala";
  // Les prix de billet relevés partent de Douala : on ne les montre qu'au départ du Cameroun.
  const depuisCameroun = !paysD || paysD.code === "CM";
  const trajets = useMemo(() => choisirTrajets(liste, s.reponses.destination), [liste, s.reponses.destination]);
  const courant = trajets.length ? trajets[index % trajets.length] : null;
  const ancien = precedent !== null && trajets.length ? trajets[precedent % trajets.length] : null;

  const aller = useCallback(
    (suivant: number) => {
      if (!trajets.length) return;
      setPrecedent(index);
      setIndex(((suivant % trajets.length) + trajets.length) % trajets.length);
    },
    [index, trajets.length],
  );

  // On ne fait tourner les trajets que si le bloc est à l'écran et l'onglet ouvert.
  useEffect(() => {
    const el = boite.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver((e) => setVisible(e.some((x) => x.isIntersecting)), { threshold: 0.2 });
    obs.observe(el);
    const onglet = () => setVisible(document.visibilityState === "visible" && el.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", onglet);
    return () => {
      obs.disconnect();
      document.removeEventListener("visibilitychange", onglet);
    };
  }, []);

  useEffect(() => {
    if (trajets.length < 2 || enPause || !visible || reduit()) return;
    const t = window.setTimeout(() => aller(index + 1), DUREE);
    return () => window.clearTimeout(t);
  }, [index, trajets.length, enPause, visible, aller]);

  // L'avion repart de Douala à chaque nouveau trajet.
  useEffect(() => {
    if (reduit()) return;
    try {
      vol.current?.beginElement();
    } catch {
      // Navigateur sans animation de trajet : l'avion reste posé, le reste fonctionne.
    }
  }, [courant?.code]);

  if (!courant) return null;

  const lettres = Array.from(courant.villePhare);
  const chiffres = [
    courant.vol && depuisCameroun ? { Icone: Plane, texte: `Aller simple depuis Douala dès ${ecrireMontantPublic({ montant: courant.vol.min, devise: courant.vol.devise })}` } : null,
    courant.offres > 0 ? { Icone: Briefcase, texte: `${ecrireNombreSimple(courant.offres)} offres d'emploi en ce moment` } : null,
    courant.bourses > 0 ? { Icone: GraduationCap, texte: `${courant.bourses} ${courant.bourses > 1 ? "bourses officielles" : "bourse officielle"}` } : null,
  ].filter((c): c is { Icone: typeof Plane; texte: string } => c !== null);

  return (
    <section
      ref={boite}
      aria-label="Simulation de départ"
      onMouseEnter={() => setEnPause(true)}
      onMouseLeave={() => setEnPause(false)}
      onFocus={() => setEnPause(true)}
      onBlur={() => setEnPause(false)}
      className={cx("relative isolate overflow-hidden rounded-carte border border-[rgba(255,255,255,0.12)] bg-[#06120c] text-[#ffffff] shadow-[0_18px_50px_-20px_rgba(0,0,0,0.6)]", className)}
    >
      {/* Photos : l'ancienne reste dessous pendant que la nouvelle arrive en fondu. */}
      <div aria-hidden className="absolute inset-0 -z-10">
        {ancien && ancien.code !== courant.code && ancien.photo ? <PhotoTrajet d={ancien} /> : null}
        {courant.photo ? <PhotoTrajet key={courant.code} d={courant} entre /> : null}
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(3 10 6 / 0.66) 0%, rgb(3 10 6 / 0.5) 42%, rgb(3 10 6 / 0.9) 100%)" }} />
      </div>

      <div className="flex min-h-[250px] flex-col gap-4 p-4 sm:min-h-[270px] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 rounded-full bg-[rgba(0,0,0,0.45)] px-3 py-1 text-mention font-semibold uppercase tracking-wider text-[rgba(255,255,255,0.90)] backdrop-blur">
            <span aria-hidden className={cx("h-2 w-2 rounded-full bg-[#3fe08e]", css.direct)} />
            Simulation de départ
          </p>
          <p className="inline-flex items-center gap-1.5 text-mention font-semibold text-[rgba(255,255,255,0.85)]">
            <Drapeau code={courant.code} taille={16} />
            {courant.nom}
          </p>
        </div>

        {/* Départ → arrivée */}
        <div className="grid grid-cols-[auto_minmax(56px,1fr)_auto] items-end gap-2 pt-2 sm:gap-3">
          <div className="min-w-0">
            <p className="text-mention uppercase tracking-wider text-[rgba(255,255,255,0.60)]">Départ</p>
            <p className="font-titre text-[17px] font-bold leading-tight sm:text-[22px]">{depart}</p>
          </div>
          <svg viewBox="0 0 200 60" className="mb-1 h-[48px] w-full text-[#3fe08e] sm:h-[56px]" aria-hidden>
            <path id="embarquement-trajet" d="M8 52 Q100 -14 192 52" fill="none" stroke="currentColor" strokeWidth="2.5" className={css.trajet} />
            <circle cx="8" cy="52" r="4.5" fill="#ffd43b" />
            <circle key={`a-${courant.code}`} cx="192" cy="52" r="4.5" fill="currentColor" className={css.arrivee} />
            <g>
              <path d="M-1 -6 L12 0 L-1 6 L2 0 Z" fill="#ffffff" />
              <animateMotion ref={vol} begin="indefinite" dur="2.4s" fill="freeze" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.45 0 0.2 1">
                <mpath href="#embarquement-trajet" />
              </animateMotion>
            </g>
          </svg>
          <div className="min-w-0 text-right">
            <p className="text-mention uppercase tracking-wider text-[rgba(255,255,255,0.60)]">Arrivée</p>
            <p key={courant.code} aria-label={courant.villePhare} className={cx("whitespace-nowrap font-titre text-[17px] font-bold leading-tight sm:text-[22px]", css.volets)}>
              {lettres.map((l, i) => (
                <span key={`${l}-${i}`} aria-hidden className={css.volet} style={{ ["--i" as string]: i }}>
                  {l === " " ? " " : l}
                </span>
              ))}
            </p>
          </div>
        </div>

        {/* Les vrais chiffres du pays, posés à l'atterrissage. */}
        <ul key={`c-${courant.code}`} className="mt-auto flex flex-wrap gap-2">
          {courant.alerte ? (
            <li className={css.atterrit} style={{ ["--delai" as string]: "2300ms" }}>
              <Link href={`/destinations/${courant.code.toLowerCase()}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#ffd43b] px-3 py-1.5 text-mention font-semibold text-[#1a1500]">
                <ShieldAlert aria-hidden size={14} /> À lire avant de partir
              </Link>
            </li>
          ) : null}
          {chiffres.map(({ Icone, texte }, i) => (
            <li key={texte} className={cx("inline-flex items-center gap-1.5 rounded-full bg-[rgba(0,0,0,0.55)] px-3 py-1.5 text-mention text-[#ffffff] backdrop-blur", css.atterrit)} style={{ ["--delai" as string]: `${2300 + i * 160}ms` }}>
              <Icone aria-hidden size={14} className="shrink-0 text-[#3fe08e]" />
              {texte}
            </li>
          ))}
          {/* Agences partenaires (session « agences », 16/11/2026) : le billet s'achète auprès d'une agence validée. */}
          <li className={css.atterrit} style={{ ["--delai" as string]: `${2300 + chiffres.length * 160}ms` }}>
            <Link href={`/billet?destination=${courant.code.toUpperCase()}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#3fe08e] px-3 py-1.5 text-mention font-semibold text-[#04140b]">
              <Plane aria-hidden size={14} /> Mon billet avec une agence partenaire
            </Link>
          </li>
        </ul>

        {/* Choix du trajet et temps restant */}
        <div className="flex flex-col gap-2">
          <div aria-hidden className="h-[3px] overflow-hidden rounded-full bg-[rgba(255,255,255,0.15)]">
            <div key={`p-${courant.code}-${enPause ? "pause" : "marche"}`} className={cx("h-full bg-[#3fe08e]", trajets.length > 1 && !enPause && css.progres)} style={{ ["--duree" as string]: `${DUREE}ms`, transform: trajets.length > 1 && !enPause ? undefined : "scaleX(0)" }} />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap gap-0.5">
              {trajets.map((d, i) => (
                <button
                  key={d.code}
                  type="button"
                  onClick={() => aller(i)}
                  aria-label={`Simuler le départ vers : ${d.nom}`}
                  aria-pressed={i === index % trajets.length}
                  className="flex h-6 min-w-6 items-center justify-center rounded-full"
                >
                  <span className={cx("block h-1.5 rounded-full transition-all", i === index % trajets.length ? "w-5 bg-[#ffffff]" : "w-1.5 bg-[rgba(255,255,255,0.40)]")} />
                </button>
              ))}
            </div>
            {courant.photo?.auteur ? (
              <p className="min-w-0 truncate text-[11px] text-[rgba(255,255,255,0.55)]">
                Photo : {courant.photo.auteur}
                {courant.photo.licence ? `, ${courant.photo.licence}` : ""}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function PhotoTrajet({ d, entre = false }: { d: ResumeDestination; entre?: boolean }) {
  if (!d.photo) return null;
  return (
    <div className={cx("absolute inset-0 overflow-hidden", entre && css.entre)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={d.photo.srcPetit || d.photo.src}
        srcSet={`${d.photo.srcPetit} 800w, ${d.photo.src} ${d.photo.largeur}w`}
        sizes="(min-width: 1024px) 560px, 100vw"
        alt=""
        decoding="async"
        className={cx("h-full w-full object-cover", css.camera)}
      />
    </div>
  );
}
