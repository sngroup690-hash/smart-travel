"use client";

// Le bilan d'un passage terminé : estimation en fourchette (examen blanc), bonnes réponses par niveau,
// puis la correction de chaque question avec l'explication de chaque choix.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Info, RotateCcw, Target, X } from "lucide-react";
import { Badge, Bouton, Carte, Progression, Puce, TitreCarte, cx } from "@/components/ui/base";
import { NOMS_MODES, adresseExamen, ficheEpreuve, ficheExamen, nomSavoirFaire } from "@/lib/travel/langues/formats";
import { ecrireCecrl, ecrireFourchette, ecrireNclc, estimer, lignesParNiveau, situerObjectif } from "@/lib/travel/langues/score";
import type { EstimationScore, FicheExamen, Passage, QuestionPassage } from "@/lib/travel/langues/types";
import { Ecoute } from "./Ecoute";
import { DocumentALire, Explications, ListeChoix } from "./Question";

function CarteEstimation({ estimation, examen }: { estimation: EstimationScore; examen: FicheExamen }) {
  const nclc = ecrireNclc(estimation);
  const objectif = examen.objectif ? situerObjectif(estimation, examen.objectif.nclc) : null;
  return (
    <Carte phare className="flex flex-col gap-3">
      <div>
        <p className="text-petit text-ink-muted">Estimation de votre score</p>
        <p className="montant font-titre text-[24px] font-semibold leading-tight text-ink">{ecrireFourchette(estimation)}</p>
      </div>

      {estimation.type === "echelle" ? (
        <div className="flex flex-wrap gap-2">
          {ecrireCecrl(estimation) ? (
            <span className="montant inline-flex min-h-[36px] items-center rounded-full bg-green-100 px-3 text-petit font-semibold text-ink">Niveau {ecrireCecrl(estimation)}</span>
          ) : null}
          {nclc ? <span className="montant inline-flex min-h-[36px] items-center rounded-full bg-green-100 px-3 text-petit font-semibold text-ink">{nclc.charAt(0).toUpperCase() + nclc.slice(1)}</span> : null}
        </div>
      ) : (
        <p className="text-petit leading-relaxed text-ink">
          {estimation.verdict === "au-dessus"
            ? `Vous êtes au-dessus du seuil de réussite du niveau ${estimation.niveau}.`
            : estimation.verdict === "autour"
              ? `Vous êtes autour du seuil de réussite du niveau ${estimation.niveau} : encore un peu d'entraînement pour être tranquille.`
              : `Vous êtes encore en dessous du seuil de réussite du niveau ${estimation.niveau}.`}{" "}
          <span className="text-ink-muted">
            L&apos;examen se réussit avec {Math.round(estimation.seuil * 100)} % des points : à ce rythme, il faut au moins {estimation.bonnesPourSeuil} bonnes réponses dans cette épreuve.
          </span>
        </p>
      )}

      {objectif && examen.objectif ? (
        <p className="flex items-start gap-2 text-petit text-ink">
          <Target aria-hidden size={16} className={cx("mt-0.5 shrink-0", objectif === "pas-encore" ? "text-yellow-500" : "text-green-700")} />
          <span>
            {objectif === "atteint"
              ? `Toute votre fourchette est au niveau NCLC ${examen.objectif.nclc} ou au-dessus. `
              : objectif === "a-portee"
                ? `Le niveau NCLC ${examen.objectif.nclc} est dans votre fourchette, sans être assuré. `
                : `Le niveau NCLC ${examen.objectif.nclc} n'est pas encore dans votre fourchette. `}
            <span className="text-ink-muted">{examen.objectif.texte}</span>
          </span>
        </p>
      ) : null}

      <p className="flex items-start gap-2 rounded-champ border border-line p-3 text-mention leading-relaxed text-ink-muted">
        <Info aria-hidden size={14} className="mt-0.5 shrink-0" />
        <span>
          {estimation.type === "echelle"
            ? "C'est une estimation de Smart TRAVEL, pas un score officiel. L'organisme ne publie pas son calcul. Le nôtre : chaque niveau réussi (de A1 à C2) vaut 100 points, on retire la part du hasard, et on donne une fourchette de plus ou moins 30 points. Le niveau NCLC vient de la table officielle du gouvernement canadien."
            : "C'est une estimation de Smart TRAVEL, pas un résultat officiel. Le calcul des points est celui de l'examen (1 point par bonne réponse, multiplié par le coefficient officiel). La fourchette compte une question de plus ou de moins, parce que nos sujets ne sont pas ceux de l'examen."}
        </span>
      </p>
    </Carte>
  );
}

function LigneCorrection({ question, passage, langue, ouverteAuDepart }: { question: QuestionPassage; passage: Passage; langue: string; ouverteAuDepart: boolean }) {
  const [ouverte, setOuverte] = useState(ouverteAuDepart);
  const correction = question.correction;
  const texte = passage.textes.find((t) => t.id === question.texteId) ?? null;
  if (!correction) return null;
  return (
    <li className="carte rounded-carte">
      <button type="button" className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={ouverte} onClick={() => setOuverte((o) => !o)}>
        <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", correction.juste ? "bg-green-600 text-on-green" : "bg-danger text-on-danger")}>
          {correction.juste ? <Check aria-hidden size={16} /> : <X aria-hidden size={16} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-petit font-semibold text-ink">
            Question {question.numero} <span className="montant font-normal text-ink-muted">· {question.niveau}{question.competence ? ` · ${nomSavoirFaire(question.competence)}` : ""}</span>
          </span>
          <span className="block truncate text-mention text-ink-muted" lang={langue}>
            {question.enonce}
          </span>
        </span>
        <ChevronDown aria-hidden size={18} className={cx("shrink-0 text-ink-muted transition-transform", ouverte && "rotate-180")} />
      </button>
      {ouverte ? (
        <div className="flex flex-col gap-3 border-t border-line p-3">
          {texte?.ecoute ? <Ecoute passageId={passage.id} texte={texte} langue={langue} libre /> : texte ? <DocumentALire texte={texte} langue={langue} /> : null}
          <p className="text-[16px] font-semibold leading-snug text-ink" lang={langue}>
            {question.enonce}
          </p>
          <ListeChoix question={question} choisi={question.reponse} correction={correction} langue={langue} />
          <Explications question={question} correction={correction} choisi={question.reponse} />
        </div>
      ) : null}
    </li>
  );
}

export function BilanPassage({ passage }: { passage: Passage }) {
  const routeur = useRouter();
  const examen = ficheExamen(passage.examen);
  const epreuve = ficheEpreuve(passage.examen, passage.epreuve);
  const bilan = passage.bilan;
  const erreurs = passage.questions.filter((q) => q.correction && !q.correction.juste);
  const [seulementErreurs, setSeulementErreurs] = useState(erreurs.length > 0);
  const [enAction, setEnAction] = useState(false);
  const [message, setMessage] = useState("");
  const langue = examen?.langue ?? "fr";
  const estimation = examen && epreuve && bilan && passage.mode === "EXAMEN" ? estimer(examen, epreuve, bilan) : null;
  const retour = examen ? `/langues/${adresseExamen(examen.code)}` : "/langues";
  const visibles = seulementErreurs ? erreurs : passage.questions;

  async function revoir() {
    setEnAction(true);
    setMessage("");
    try {
      const { commencer } = await import("@/lib/travel/langues/base");
      const suite = await commencer(passage.examen, passage.epreuve, "REVISION");
      if (!suite) throw new Error("vide");
      routeur.push(`/langues/passage/${suite.id}`);
    } catch (e) {
      const { messageLangues } = await import("@/lib/travel/langues/base");
      setMessage(messageLangues(e));
      setEnAction(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href={retour} className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-medium text-green-700">
        <ArrowLeft aria-hidden size={16} /> {examen?.nom ?? "Tous les tests"}
      </Link>
      <div>
        <p className="text-petit text-ink-muted">
          {NOMS_MODES[passage.mode]} · {epreuve?.nom ?? passage.epreuve}
        </p>
        <h1 className="titre-lueur text-[24px]">Votre résultat</h1>
      </div>

      {bilan ? (
        <Carte className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <p className="montant font-titre text-[28px] font-semibold leading-none text-ink">
              {bilan.justes}
              <span className="text-[16px] font-medium text-ink-muted"> / {bilan.total} bonnes réponses</span>
            </p>
            {bilan.repondues < bilan.total ? <Badge ton="jaune">{bilan.total - bilan.repondues} sans réponse</Badge> : null}
          </div>
          <Progression valeur={bilan.total ? bilan.justes / bilan.total : 0} couleur={bilan.total && bilan.justes / bilan.total >= 0.6 ? "vert" : "jaune"} libelle="Bonnes réponses" />
          {passage.mode !== "EXAMEN" ? <p className="text-mention text-ink-muted">Un entraînement ne donne pas de score d&apos;examen : passez l&apos;examen blanc complet pour obtenir une estimation.</p> : null}
        </Carte>
      ) : null}

      {estimation && examen ? <CarteEstimation estimation={estimation} examen={examen} /> : null}

      {bilan && lignesParNiveau(bilan).length > 1 ? (
        <Carte>
          <TitreCarte>Par niveau</TitreCarte>
          <ul className="flex flex-col gap-2">
            {lignesParNiveau(bilan).map((l) => (
              <li key={l.niveau} className="flex items-center gap-3">
                <span className="montant w-8 shrink-0 text-petit font-semibold text-ink">{l.niveau}</span>
                <Progression valeur={l.justes / l.total} couleur={l.justes / l.total >= 0.6 ? "vert" : "jaune"} libelle={`Niveau ${l.niveau}`} />
                <span className="montant w-12 shrink-0 text-right text-petit text-ink-muted">
                  {l.justes}/{l.total}
                </span>
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}

      {bilan && epreuve && epreuve.parties.length > 1 && Object.keys(bilan.parPartie).length > 1 ? (
        <Carte>
          <TitreCarte>Par partie</TitreCarte>
          <ul className="flex flex-col gap-2">
            {epreuve.parties
              .filter((p) => bilan.parPartie[String(p.numero)])
              .map((p) => {
                const c = bilan.parPartie[String(p.numero)];
                return (
                  <li key={p.numero} className="flex items-center justify-between gap-3 text-petit">
                    <span className="min-w-0">
                      <span className="block font-medium text-ink">{p.titre}</span>
                      <span className="block text-mention text-ink-muted">{p.detail}</span>
                    </span>
                    <span className="montant shrink-0 font-semibold text-ink">
                      {c.justes}/{c.total}
                    </span>
                  </li>
                );
              })}
          </ul>
        </Carte>
      ) : null}

      {message ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-ink">
          {message}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        {erreurs.length ? (
          <Bouton disabled={enAction} onClick={revoir} className="sm:flex-1">
            <RotateCcw aria-hidden size={18} /> {enAction ? "Un instant" : "Revoir mes erreurs maintenant"}
          </Bouton>
        ) : null}
        <Link href={retour} className="inline-flex min-h-[48px] items-center justify-center rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink transition hover:border-green-600 sm:flex-1">
          Retour au test
        </Link>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] text-ink">La correction</h2>
          {erreurs.length && erreurs.length < passage.questions.length ? (
            <div className="flex gap-2">
              <Puce active={seulementErreurs} onClick={() => setSeulementErreurs(true)}>
                Mes erreurs ({erreurs.length})
              </Puce>
              <Puce active={!seulementErreurs} onClick={() => setSeulementErreurs(false)}>
                Tout ({passage.questions.length})
              </Puce>
            </div>
          ) : null}
        </div>
        {!erreurs.length ? <p className="mb-2 text-petit text-ink-muted">Aucune erreur : bravo. Vous pouvez relire chaque explication.</p> : null}
        <ul className="flex flex-col gap-2">
          {visibles.map((q) => (
            <LigneCorrection key={`${q.id}-${seulementErreurs}`} question={q} passage={passage} langue={langue} ouverteAuDepart={false} />
          ))}
        </ul>
      </div>
    </div>
  );
}
