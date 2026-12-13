"use client";

// L'espace emploi de la personne : ses offres, les formations en alternance, ses candidatures et son CV.

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, FileDown, FileText, Sparkles } from "lucide-react";
import { Carte, Progression, TitreCarte, cx } from "@/components/ui/base";
import { completion } from "@/lib/travel/carriere";
import { avancementCv, relireCv, rubriques, type Cv } from "@/lib/travel/cv";
import { lireCv, PAYS_AVEC_FORMATIONS } from "@/lib/travel/emploi";
import { destination as trouverDestination, paysDepart } from "@/lib/travel/pays";
import { Avatar } from "../Avatar";
import { useSession } from "../Session";
import { useCarriere } from "../useCarriere";
import { Offres } from "./Offres";

// Chargement rapide (13/12/2026) : chaque rubrique n'est téléchargée que lorsqu'on l'ouvre.
const Attente = () => <div className="h-40 animate-pulse rounded-carte bg-line" aria-busy />;
const EnAttendant = dynamic(() => import("./EnAttendant").then((m) => m.EnAttendant), { loading: Attente });
const Candidatures = dynamic(() => import("./Candidatures").then((m) => m.Candidatures), { loading: Attente });

type Onglet = "offres" | "pays" | "attente" | "formations" | "candidatures" | "cv";

export function EspaceEmploi() {
  const s = useSession();
  const [onglet, setOnglet] = useState<Onglet>("offres");
  const destination = s.reponses.destination;
  const pays = trouverDestination(destination)?.nom;
  const formations = PAYS_AVEC_FORMATIONS.includes(destination ?? "");
  const chezMoi = paysDepart(s.reponses.paysDepart ?? null)?.nom;

  // Un lien peut ouvrir directement un onglet : /emploi?onglet=cv
  useEffect(() => {
    const voulu = new URLSearchParams(window.location.search).get("onglet");
    if (voulu === "cv" || voulu === "candidatures" || voulu === "formations" || voulu === "offres" || voulu === "attente" || voulu === "pays") setOnglet(voulu);
  }, []);

  // L'onglet ouvert reste dans l'adresse : un partage ou un retour en arrière rouvre le même.
  function choisir(o: Onglet) {
    setOnglet(o);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("onglet", o);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      // adresse non modifiable : l'onglet s'ouvre quand même
    }
  }

  // L'onglet ouvert est ramené en vue dans la rangée qui défile.
  useEffect(() => {
    document.querySelector<HTMLElement>('[role="tablist"][aria-label="Rubriques de l\'espace emploi"] [aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [onglet]);

  // Sous chaque onglet, une ligne dit clairement ce qu'il contient (demande de Frank, 19/11).
  const onglets: { cle: Onglet; nom: string; detail: string }[] = [
    { cle: "offres", nom: "Offres", detail: pays ? `Pour le pays où vous voulez aller : ${pays}` : "Pour le pays où vous voulez aller" },
    // Offres d'emploi dans le pays de la personne et missions freelance, par pays, avec la fiche « Bien postuler » (19/11).
    { cle: "pays", nom: "Dans mon pays", detail: chezMoi ? `Offres et opportunités · ${chezMoi}` : "Offres et opportunités de votre pays" },
    // « Ce que je peux faire en attendant les offres » : opportunités du pays de départ, nos formations en premier (session opportunités, 16/11).
    { cle: "attente", nom: "En attendant", detail: chezMoi ? `Offres, opportunités et formations · ${chezMoi}` : "Offres, opportunités et formations de votre pays" },
    ...(formations ? [{ cle: "formations" as const, nom: "Formations", detail: "Alternance payée dans le pays visé" }] : []),
    { cle: "candidatures", nom: "Candidatures", detail: "Le suivi de vos envois" },
    { cle: "cv", nom: "Mon CV", detail: "Votre CV, adapté à chaque offre" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">{pays ? `Travailler · ${pays}` : "Votre recherche d'emploi"}</p>
        <h1 className="titre-lueur text-[26px]">Emploi</h1>
        <p className="mt-1 text-petit text-ink-muted">Des offres réelles cherchées pour vous plusieurs fois par jour, le suivi de vos candidatures, un CV à la forme attendue par le pays, et ce que vous pouvez faire chez vous en attendant.</p>
      </div>

      <PourVous />

      {/* Onglets qui défilent de côté (Material 3) : une seule rangée, la ligne d'explication reste sous chaque nom. */}
      <div role="tablist" aria-label="Rubriques de l'espace emploi" className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {onglets.map((o) => (
          <button
            key={o.cle}
            type="button"
            role="tab"
            aria-selected={onglet === o.cle}
            onClick={() => choisir(o.cle)}
            className={cx(
              "touche flex min-h-[60px] w-[158px] shrink-0 snap-start flex-col items-start justify-center rounded-[16px] border px-3 py-2 text-left transition-colors sm:w-auto",
              onglet === o.cle ? "border-green-600 bg-green-100" : "border-line bg-white hover:border-green-600",
            )}
          >
            <span className={cx("text-[15px] text-ink", onglet === o.cle ? "font-bold" : "font-semibold")}>{o.nom}</span>
            <span className="line-clamp-2 text-mention leading-snug text-ink-muted">{o.detail}</span>
          </button>
        ))}
      </div>

      {onglet === "offres" ? <Offres genre="emploi" /> : null}
      {onglet === "pays" ? <EnAttendant mode="pays" /> : null}
      {onglet === "attente" ? <EnAttendant /> : null}
      {onglet === "formations" && formations ? <Offres genre="formation" /> : null}
      {onglet === "candidatures" ? <Candidatures /> : null}
      {onglet === "cv" ? <ResumeCv /> : null}
    </div>
  );
}

/** « Offres pour vous » : ce que le profil apporte au classement des offres, et ce qui manque pour qu'il soit juste. */
function PourVous() {
  const s = useSession();
  const p = useCarriere();
  const c = useMemo(() => completion(p.carriere, p.photo, s.reponses, p.cvAvance), [p.carriere, p.photo, s.reponses, p.cvAvance]);
  if (!p.pret) return null;
  const n = p.carriere.competences.length;
  return (
    <Link href={c.pourcent < 100 ? "/profil#modifier-profil" : "/profil#profil-candidat"} className="carte touche flex items-center gap-3 rounded-carte p-3 hover:border-green-600">
      <Avatar taille={44} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-petit font-semibold text-ink">
          <Sparkles aria-hidden size={15} className="shrink-0 text-green-700" /> Offres classées pour vous
        </span>
        <span className="block truncate text-mention text-ink-muted">
          {p.carriere.metier ? `${p.carriere.metier}${n ? ` · ${n} compétence${n > 1 ? "s" : ""}` : ""}${s.reponses.langues.length ? ` · ${s.reponses.langues.join(", ")}` : ""}` : "Indiquez votre métier pour voir d'abord les offres qui vous ressemblent"}
        </span>
      </span>
      <span className={cx("shrink-0 rounded-full px-2.5 py-1 text-mention font-bold", c.pourcent >= 70 ? "bg-green-100 text-green-700" : "bg-yellow-100 text-ink")}>{c.pourcent < 100 ? `Profil ${c.pourcent} %` : "Profil complet"}</span>
    </Link>
  );
}

/** Où en est le CV, et les deux portes : le compléter, le télécharger. */
function ResumeCv() {
  const s = useSession();
  const [cv, setCv] = useState<Cv | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [aujourdhui, setAujourdhui] = useState<Date | null>(null);

  useEffect(() => setAujourdhui(new Date()), []);

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    lireCv()
      .then((lu) => {
        if (!vivant) return;
        setCv(lu);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [s.userId, s.profilEnLigne]);

  const remarques = useMemo(() => (cv && aujourdhui ? relireCv(cv, s.reponses.destination, aujourdhui) : []), [cv, s.reponses.destination, aujourdhui]);

  if (etat === "en-cours") return <div className="h-40 animate-pulse rounded-carte bg-line" aria-busy />;
  if (etat === "erreur") return <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Pas de connexion pour l&apos;instant. Réessayez dans un moment.</p>;

  const avancement = cv ? avancementCv(cv) : 0;
  const parties = cv ? rubriques(cv) : [];
  const bloquants = remarques.filter((r) => r.niveau === "bloquant");

  return (
    <div className="flex flex-col gap-4">
      <Carte phare className="flex flex-col gap-3">
        <TitreCarte droite={<span className="montant font-titre text-[20px] font-bold text-ink">{Math.round(avancement * 100)} %</span>}>Mon CV</TitreCarte>
        <Progression valeur={avancement} couleur={avancement >= 1 ? "vert" : "jaune"} libelle="Avancement du CV" />
        {cv ? (
          <ul className="flex flex-wrap gap-2">
            {parties.slice(0, 6).map((p) => (
              <li key={p.cle} className={p.faite ? "rounded-full bg-green-100 px-3 py-1 text-mention font-medium text-green-700" : "rounded-full border border-line px-3 py-1 text-mention text-ink-muted"}>
                {p.nom}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-petit text-ink-muted">
            Nous construisons votre CV avec vous, rubrique par rubrique : coordonnées, poste visé, expériences, diplômes, compétences, langues. L&apos;IA vous aide à mieux dire ce que vous avez fait, sans rien inventer, et le CV prend la forme
            attendue par le pays.
          </p>
        )}
        {cv && bloquants.length ? (
          <p className="text-petit text-ink-muted">
            {bloquants.length} point{bloquants.length > 1 ? "s" : ""} à compléter avant d&apos;envoyer ce CV.
          </p>
        ) : null}
        <Link href="/emploi/cv" className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
          <FileText aria-hidden size={18} /> {cv ? "Compléter mon CV" : "Commencer mon CV"} <ArrowRight aria-hidden size={18} />
        </Link>
        {cv ? (
          <Link href="/cv" className="touche inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
            <FileDown aria-hidden size={18} /> Voir et télécharger en PDF
          </Link>
        ) : null}
      </Carte>
      <p className="text-mention text-ink-muted">Un CV dit toujours la vérité : tout ce qui y est écrit peut être vérifié par l&apos;employeur et par le consulat.</p>
    </div>
  );
}
