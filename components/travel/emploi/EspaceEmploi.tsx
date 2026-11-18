"use client";

// L'espace emploi de la personne : ses offres, les formations en alternance, ses candidatures et son CV.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileDown, FileText } from "lucide-react";
import { Carte, Progression, Puce, TitreCarte } from "@/components/ui/base";
import { avancementCv, relireCv, rubriques, type Cv } from "@/lib/travel/cv";
import { lireCv, PAYS_AVEC_FORMATIONS } from "@/lib/travel/emploi";
import { destination as trouverDestination } from "@/lib/travel/pays";
import { useSession } from "../Session";
import { Candidatures } from "./Candidatures";
import { EnAttendant } from "./EnAttendant";
import { Offres } from "./Offres";
import { OffresPays } from "./OffresPays";

type Onglet = "offres" | "pays" | "attente" | "formations" | "candidatures" | "cv";

export function EspaceEmploi() {
  const s = useSession();
  const [onglet, setOnglet] = useState<Onglet>("offres");
  const destination = s.reponses.destination;
  const pays = trouverDestination(destination)?.nom;
  const formations = PAYS_AVEC_FORMATIONS.includes(destination ?? "");

  // Un lien peut ouvrir directement un onglet : /emploi?onglet=cv
  useEffect(() => {
    const voulu = new URLSearchParams(window.location.search).get("onglet");
    if (voulu === "cv" || voulu === "candidatures" || voulu === "formations" || voulu === "offres" || voulu === "attente" || voulu === "pays") setOnglet(voulu);
  }, []);

  const onglets: { cle: Onglet; nom: string }[] = [
    { cle: "offres", nom: "Offres" },
    // Offres d'emploi dans le pays de la personne et missions freelance, par pays, avec la fiche « Bien postuler » (19/11).
    { cle: "pays", nom: "Dans mon pays" },
    // « Ce que je peux faire en attendant les offres » : opportunités du pays de départ, nos formations en premier (session opportunités, 16/11).
    { cle: "attente", nom: "En attendant" },
    ...(formations ? [{ cle: "formations" as const, nom: "Formations" }] : []),
    { cle: "candidatures", nom: "Candidatures" },
    { cle: "cv", nom: "Mon CV" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">{pays ? `Travailler · ${pays}` : "Votre recherche d'emploi"}</p>
        <h1 className="titre-lueur text-[26px]">Emploi</h1>
        <p className="mt-1 text-petit text-ink-muted">Des offres réelles cherchées pour vous plusieurs fois par jour, le suivi de vos candidatures, un CV à la forme attendue par le pays, et ce que vous pouvez faire chez vous en attendant.</p>
      </div>

      <div role="tablist" aria-label="Rubriques de l'espace emploi" className="flex flex-wrap gap-2">
        {onglets.map((o) => (
          <Puce key={o.cle} role="tab" aria-selected={onglet === o.cle} active={onglet === o.cle} onClick={() => setOnglet(o.cle)}>
            {o.nom}
          </Puce>
        ))}
      </div>

      {onglet === "offres" ? <Offres genre="emploi" /> : null}
      {onglet === "pays" ? <OffresPays /> : null}
      {onglet === "attente" ? <EnAttendant /> : null}
      {onglet === "formations" && formations ? <Offres genre="formation" /> : null}
      {onglet === "candidatures" ? <Candidatures /> : null}
      {onglet === "cv" ? <ResumeCv /> : null}
    </div>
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
          <Link href="/cv" className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
            <FileDown aria-hidden size={18} /> Voir et télécharger en PDF
          </Link>
        ) : null}
      </Carte>
      <p className="text-mention text-ink-muted">Un CV dit toujours la vérité : tout ce qui y est écrit peut être vérifié par l&apos;employeur et par le consulat.</p>
    </div>
  );
}
