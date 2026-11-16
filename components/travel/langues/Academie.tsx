"use client";

// L'accueil de l'académie de langues : le module de la destination en premier, les autres ensuite.

import Link from "next/link";
import { ChevronRight, Gamepad2, GraduationCap, Lock, ShieldCheck } from "lucide-react";
import { Badge, Carte, TitreCarte } from "@/components/ui/base";
import { adresseExamen, ficheExamen, modulesPour } from "@/lib/travel/langues/formats";
import type { Catalogue, FicheExamen, FicheModule } from "@/lib/travel/langues/types";
import { destination as trouverDestination } from "@/lib/travel/pays";
import { Drapeau } from "../Drapeau";
import { useSession } from "../Session";
import { useCatalogue } from "./useCatalogue";

function CarteExamen({ examen, catalogue }: { examen: FicheExamen; catalogue: Catalogue | null }) {
  const ouvertes = new Set((catalogue?.epreuves ?? []).filter((e) => e.examen === examen.code && e.sujets > 0).map((e) => e.epreuve));
  const erreurs = (catalogue?.epreuves ?? []).filter((e) => e.examen === examen.code).reduce((n, e) => n + e.erreurs, 0);
  // Tant que la base n'a pas répondu, on n'annonce ni « Ouvert » ni « À venir ».
  const su = catalogue !== null;
  return (
    <Link href={`/langues/${adresseExamen(examen.code)}`} className="carte flex items-center gap-3 rounded-carte p-4 transition-colors hover:border-green-600">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-titre text-[16px] font-semibold text-ink">{examen.nom}</span>
          {!su ? null : ouvertes.size ? <Badge ton="vert">Ouvert</Badge> : <Badge ton="jaune">À venir</Badge>}
        </span>
        <span className="mt-0.5 block text-mention text-ink-muted">{examen.organisme}</span>
        <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-mention">
          {examen.epreuves.map((e) => (
            <span key={e.code} className={ouvertes.has(e.code) ? "font-semibold text-green-700" : "text-ink-muted"}>
              {e.nom.replace(/ \(.*\)$/, "")}
              {!su || ouvertes.has(e.code) ? "" : " · à venir"}
            </span>
          ))}
        </span>
        {erreurs > 0 ? <span className="mt-2 block text-mention font-medium text-ink">{erreurs} {erreurs > 1 ? "questions à revoir" : "question à revoir"}</span> : null}
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0 text-ink-muted" />
    </Link>
  );
}

function BlocModule({ module, catalogue }: { module: FicheModule; catalogue: Catalogue | null }) {
  const examens = module.examens.map(ficheExamen).filter((e): e is FicheExamen => e !== null);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-[16px] text-ink">{module.nom}</h2>
      {examens.map((e) => (
        <CarteExamen key={e.code} examen={e} catalogue={catalogue} />
      ))}
    </section>
  );
}

export function Academie() {
  const s = useSession();
  const { catalogue, etat } = useCatalogue();
  const code = catalogue?.destination ?? s.reponses.destination ?? null;
  const pays = trouverDestination(code);
  const { conseilles, autres } = modulesPour(code);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <GraduationCap aria-hidden size={16} /> Académie de langues
        </p>
        <h1 className="titre-lueur text-[24px]">Préparez votre test de langue</h1>
        <p className="mt-1 text-petit text-ink-muted">Les quatre épreuves de chaque examen, au format exact : lecture, écoute, écrit et oral. Entraînement corrigé, examen blanc minuté, révision de vos erreurs, et correction de l&apos;écrit et de l&apos;oral sur la grille officielle.</p>
      </div>

      {/* L'autre porte de l'académie : apprendre la langue en jouant, selon ses goûts (les tests, eux, ne changent pas). */}
      <Link href="/langues/jeu" className="carte-phare flex items-center gap-3 rounded-carte p-4 transition-colors hover:border-green-600">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Gamepad2 aria-hidden size={24} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-titre text-[17px] font-semibold text-ink">Apprendre en jouant</span>
          <span className="mt-0.5 block text-petit leading-snug text-ink-muted">Des missions de quelques minutes, sur ce que vous aimez et sur votre départ. Séries, vidéos, série de jours et récompenses.</span>
        </span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-ink-muted" />
      </Link>

      {etat === "erreur" && !catalogue ? (
        <Carte>
          <p className="text-petit text-ink">Pas de connexion. Les épreuves ouvertes s&apos;afficheront dès le retour du réseau.</p>
        </Carte>
      ) : null}

      {catalogue && !catalogue.complet ? (
        <Carte phare className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Lock aria-hidden size={18} className="text-yellow-500" /> {catalogue.acces === "EXPIRE" ? "Votre essai est terminé" : "Les langues complètes sont dans la formule Complet"}
          </p>
          <p className="text-petit text-ink-muted">
            Il vous reste l&apos;entraînement corrigé : <strong className="montant text-ink">{catalogue.entrainementJour} questions par jour</strong>
            {catalogue.faitesAujourdhui > 0 ? ` (${Math.min(catalogue.faitesAujourdhui, catalogue.entrainementJour)} déjà faites aujourd'hui)` : ""}
            {catalogue.correctionsJour > 0 ? `, et ${catalogue.correctionsJour} correction${catalogue.correctionsJour > 1 ? "s" : ""} de l'écrit ou de l'oral par jour` : ""}.
            {catalogue.examensApresEssai > 0 ? "" : " Les examens blancs minutés sont réservés à la formule Complet."}
          </p>
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Voir la formule Complet
          </Link>
        </Carte>
      ) : null}

      {conseilles.length ? (
        <>
          <Carte phare>
            <TitreCarte>
              <span className="flex items-center gap-2">
                <Drapeau code={code} /> Pour votre projet{pays ? ` : ${pays.nom}` : ""}
              </span>
            </TitreCarte>
            {catalogue?.testLangue ? <p className="text-petit leading-relaxed text-ink-muted">{catalogue.testLangue}</p> : <p className="text-petit text-ink-muted">Voici les tests qui correspondent à votre destination.</p>}
          </Carte>
          {conseilles.map((m) => (
            <BlocModule key={m.code} module={m} catalogue={catalogue} />
          ))}
        </>
      ) : pays ? (
        <Carte>
          <TitreCarte>
            <span className="flex items-center gap-2">
              <Drapeau code={code} /> Pour votre projet : {pays.nom}
            </span>
          </TitreCarte>
          <p className="text-petit leading-relaxed text-ink-muted">
            {catalogue?.testLangue || `Le test de langue propre à cette destination (${pays.langue.toLowerCase()}) n'est pas encore préparé ici.`} Les tests ci-dessous restent ouverts à tous.
          </p>
        </Carte>
      ) : null}

      {autres.length ? (
        <>
          {conseilles.length ? <p className="text-petit font-semibold text-ink-muted">Les autres tests</p> : null}
          {autres.map((m) => (
            <BlocModule key={m.code} module={m} catalogue={catalogue} />
          ))}
        </>
      ) : null}

      <Carte className="flex items-start gap-3">
        <ShieldCheck aria-hidden size={20} className="mt-0.5 shrink-0 text-green-700" />
        <p className="text-petit leading-relaxed text-ink-muted">
          Tous nos sujets sont <strong className="text-ink">originaux</strong>, écrits au format exact des examens. Aucun sujet officiel n&apos;est recopié : les exemples officiels sont proposés en lien sur la page de chaque test. Un résultat est toujours une <strong className="text-ink">estimation</strong>, jamais un score officiel.
        </p>
      </Carte>
    </div>
  );
}
