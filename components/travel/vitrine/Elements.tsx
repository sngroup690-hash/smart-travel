// Briques visuelles des pages publiques des destinations (affichées par le serveur).

import Link from "next/link";
import { ArrowUpRight, Briefcase, GraduationCap } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { cx } from "@/components/ui/base";
import type { Photo, ResumeDestination } from "@/lib/travel/vitrine";
import css from "./animations.module.css";

/** Photo du pays en plein cadre, avec sa version légère pour les téléphones. Sans photo : un fond vert et le drapeau. */
export function FondPays({ code, photo, camera = false, priorite = false, className = "" }: { code: string; photo: Photo | null; camera?: boolean; priorite?: boolean; className?: string }) {
  if (!photo)
    return (
      <div aria-hidden className={cx("absolute inset-0 overflow-hidden", className)} style={{ background: "radial-gradient(120% 90% at 30% 20%, var(--fond-haut), var(--bg) 70%)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/drapeaux/${code.toLowerCase()}.svg`} alt="" className="absolute -right-[10%] top-1/2 w-[80%] max-w-[520px] -translate-y-1/2 rotate-[-8deg] opacity-[0.16] blur-[2px]" />
      </div>
    );
  return (
    <div className={cx("absolute inset-0 overflow-hidden", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.src}
        srcSet={`${photo.srcPetit} 800w, ${photo.src} ${photo.largeur}w`}
        sizes="100vw"
        alt={photo.description}
        width={photo.largeur}
        height={photo.hauteur}
        loading={priorite ? "eager" : "lazy"}
        fetchPriority={priorite ? "high" : "auto"}
        decoding="async"
        className={cx("h-full w-full object-cover", camera && css.camera)}
      />
    </div>
  );
}

/** Crédit obligatoire de la photo (licence Creative Commons) : auteur, licence, lien vers la page d'origine. */
export function CreditPhoto({ photo }: { photo: Photo | null }) {
  if (!photo?.auteur) return null;
  return (
    <p className="text-mention text-ink-muted">
      Photo : {photo.auteur}
      {photo.licence ? `, ${photo.licence}` : ""}
      {photo.page ? (
        <>
          ,{" "}
          <a href={photo.page} target="_blank" rel="noopener noreferrer" className="underline">
            Wikimedia Commons
          </a>
        </>
      ) : null}
      .
    </p>
  );
}

/** Carte d'un pays (liste des destinations, page d'accueil) : photo, drapeau, accroche, offres en direct. */
export function CartePays({ d, priorite = false, large = false }: { d: ResumeDestination; priorite?: boolean; large?: boolean }) {
  return (
    <Link
      href={`/destinations/${d.code.toLowerCase()}`}
      className={cx(css.carte, "group relative flex shrink-0 flex-col justify-end overflow-hidden rounded-carte border border-line shadow-carte", large ? "h-[340px]" : "h-[300px]")}
    >
      <FondPays code={d.code} photo={d.photo} priorite={priorite} />
      <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(4 10 7 / 0.05) 25%, rgb(4 10 7 / 0.55) 55%, rgb(4 10 7 / 0.94) 100%)" }} />
      <div className="relative flex flex-col gap-2 p-4 text-[#ffffff]">
        <p className="flex items-center gap-2 font-titre text-[22px] font-semibold leading-tight">
          <Drapeau code={d.code} taille={20} /> {d.nom}
        </p>
        {d.accroche ? <p className="line-clamp-2 text-petit text-[rgba(255,255,255,0.80)]">{d.accroche}</p> : d.villePhare ? <p className="text-petit text-[rgba(255,255,255,0.80)]">{d.villePhare}</p> : null}
        <div className="flex flex-wrap gap-1.5">
          {d.alerte ? <span className="inline-flex items-center rounded-full bg-[#ffd43b] px-2.5 py-1 text-mention font-semibold text-[#1a1500]">À lire avant de partir</span> : null}
          {d.offres > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(0,0,0,0.45)] px-2.5 py-1 text-mention font-semibold text-[#ffffff] backdrop-blur">
              <Briefcase aria-hidden size={13} className="text-[#3fe08e]" /> <span className="montant">{d.offres.toLocaleString("fr-FR").replace(/[  ]/g, " ")}</span> offres d&apos;emploi
            </span>
          ) : null}
          {d.bourses > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(0,0,0,0.45)] px-2.5 py-1 text-mention font-semibold text-[#ffffff] backdrop-blur">
              <GraduationCap aria-hidden size={13} className="text-[#ffd43b]" /> {d.bourses} bourse{d.bourses > 1 ? "s" : ""}
            </span>
          ) : null}
        </div>
        <span className="mt-1 inline-flex items-center gap-1 text-petit font-semibold text-[#3fe08e]">
          Découvrir <ArrowUpRight aria-hidden size={15} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

/** Trajet Douala → ville du pays, avec un avion qui le parcourt. */
export function TrajetAnime({ depart, arrivee, id = "vol", className = "" }: { depart: string; arrivee: string; id?: string; className?: string }) {
  return (
    <div className={cx("flex items-center gap-3", className)}>
      <div className="min-w-0 text-left">
        <p className="text-mention uppercase tracking-wider text-[rgba(255,255,255,0.60)]">Départ</p>
        <p className="truncate font-titre text-[18px] font-bold text-[#ffffff] sm:text-[22px]">{depart}</p>
      </div>
      <svg viewBox="0 0 160 52" className="h-[40px] w-[120px] shrink-0 text-[#3fe08e] sm:h-[52px] sm:w-[160px]" aria-hidden>
        <path id={id} d="M8 46 Q80 -16 152 46" fill="none" stroke="currentColor" strokeWidth="2.5" className={css.trajet} />
        <circle cx="8" cy="46" r="4" fill="#ffd43b" />
        <circle cx="152" cy="46" r="4" fill="currentColor" />
        <g>
          <path d="M0 -5 L10 0 L0 5 L2 0 Z" fill="#ffffff" />
          <animateMotion dur="3.6s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
            <mpath href={`#${id}`} />
          </animateMotion>
        </g>
      </svg>
      <div className="min-w-0 text-right">
        <p className="text-mention uppercase tracking-wider text-[rgba(255,255,255,0.60)]">Arrivée</p>
        <p className="truncate font-titre text-[18px] font-bold text-[#ffffff] sm:text-[22px]">{arrivee}</p>
      </div>
    </div>
  );
}

/** Un titre dont les mots montent l'un après l'autre. */
export function TitreAnime({ texte, className = "" }: { texte: string; className?: string }) {
  return (
    <h1 className={className} data-texte={texte}>
      {texte.split(" ").map((mot, i) => (
        <span key={`${mot}-${i}`}>
          <span className={css.mot} data-mot style={{ ["--i" as string]: i }}>
            {mot}
          </span>{" "}
        </span>
      ))}
    </h1>
  );
}
