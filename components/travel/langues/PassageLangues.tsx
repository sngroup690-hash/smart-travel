"use client";

// Le passage d'une épreuve.
//   Examen blanc : toutes les questions, le temps exact, aucune aide ; la correction arrive à la fin.
//   Entraînement et révision : une question à la fois, corrigée et expliquée dès la réponse.
// Le temps et les bonnes réponses sont tenus par la base : cet écran ne fait qu'afficher.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Timer } from "lucide-react";
import { Bouton, Carte, Progression, cx } from "@/components/ui/base";
import { NOMS_MODES, adresseExamen, ecrireMinuteur, ficheEpreuve, ficheExamen } from "@/lib/travel/langues/formats";
import type { Passage, QuestionPassage } from "@/lib/travel/langues/types";
import { BilanPassage } from "./Bilan";
import { Ecoute } from "./Ecoute";
import { PassageProduction } from "./Production";
import { DocumentALire, Explications, ListeChoix } from "./Question";

function consigneDe(passage: Passage, question: QuestionPassage): string {
  const epreuve = ficheEpreuve(passage.examen, passage.epreuve);
  return epreuve?.parties.find((p) => p.numero === question.partie)?.consigne ?? epreuve?.consigne ?? "";
}

function hautDePage() {
  window.scrollTo({ top: 0 });
}

function CorpsQuestion({ passage, question, langue, children }: { passage: Passage; question: QuestionPassage; langue: string; children: React.ReactNode }) {
  const texte = passage.textes.find((t) => t.id === question.texteId) ?? null;
  const consigne = consigneDe(passage, question);
  return (
    <div className="flex flex-col gap-3">
      {consigne ? <p className="text-petit text-ink-muted">{consigne}</p> : null}
      {texte?.ecoute ? <Ecoute key={texte.id} passageId={passage.id} texte={texte} langue={langue} libre={question.correction !== null} /> : texte ? <DocumentALire texte={texte} langue={langue} /> : null}
      <p className="text-[17px] font-semibold leading-snug text-ink" lang={langue}>
        {question.enonce}
      </p>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- Examen blanc

function ExamenBlanc({ passage, surTermine }: { passage: Passage; surTermine: (p: Passage) => void }) {
  const langue = ficheExamen(passage.examen)?.langue ?? "fr";
  const total = passage.questions.length;
  const [index, setIndex] = useState(() => Math.max(0, passage.questions.findIndex((q) => !q.reponse)));
  const [reponses, setReponses] = useState<Record<string, string>>(() => Object.fromEntries(passage.questions.filter((q) => q.reponse).map((q) => [q.id, q.reponse as string])));
  const [grille, setGrille] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState("");
  // L'heure de la base fait foi : on mesure l'écart avec l'horloge du téléphone une fois, à l'ouverture.
  const decalage = useRef(new Date(passage.maintenant).getTime() - Date.now());
  const limite = passage.limiteLe ? new Date(passage.limiteLe).getTime() : 0;
  const reste = useCallback(() => Math.max(0, Math.round((limite - (Date.now() + decalage.current)) / 1000)), [limite]);
  const [secondes, setSecondes] = useState(reste);
  const reponsesRef = useRef(reponses);
  reponsesRef.current = reponses;
  const finEnCours = useRef(false);

  const finir = useCallback(async () => {
    if (finEnCours.current) return;
    finEnCours.current = true;
    setEnvoi(true);
    setMessage("");
    try {
      const { terminer } = await import("@/lib/travel/langues/base");
      const fini = await terminer(passage.id, reponsesRef.current);
      if (!fini) throw new Error("vide");
      hautDePage();
      surTermine(fini);
    } catch {
      setMessage("Pas de connexion. Vos réponses sont gardées sur cet appareil : réessayez dans un instant.");
      finEnCours.current = false;
      setEnvoi(false);
    }
  }, [passage.id, surTermine]);

  useEffect(() => {
    const horloge = setInterval(() => {
      const r = reste();
      setSecondes(r);
      // Temps écoulé : l'examen se termine tout seul, avec les réponses données.
      if (r <= 0) void finir();
    }, 1000);
    return () => clearInterval(horloge);
  }, [reste, finir]);

  const question = passage.questions[index];
  const repondues = Object.keys(reponses).length;

  async function choisir(cle: string) {
    if (secondes <= 0 || envoi) return;
    setReponses((avant) => ({ ...avant, [question.id]: cle }));
    try {
      const { repondre } = await import("@/lib/travel/langues/base");
      const suite = await repondre(passage.id, question.id, cle);
      if (suite.termine && suite.passage) surTermine(suite.passage);
    } catch {
      // La réponse reste sur l'appareil : elle repart avec toutes les autres à la fin de l'examen.
    }
  }

  function aller(vers: number) {
    setIndex(Math.max(0, Math.min(total - 1, vers)));
    setGrille(false);
    setConfirmer(false);
    hautDePage();
  }

  if (!question) return null;
  const presse = secondes <= 300;

  return (
    <div className="flex flex-col gap-4">
      <div className="verre sticky top-[calc(env(safe-area-inset-top,0px)+56px)] z-20 -mx-4 flex flex-col gap-2 border-b border-line px-4 py-3 lg:top-0">
        <div className="flex items-center justify-between gap-3">
          <p className="montant text-petit font-semibold text-ink">
            Question {index + 1} <span className="font-normal text-ink-muted">sur {total}</span>
          </p>
          <p role="timer" aria-label="Temps restant" className={cx("montant inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[15px] font-semibold", presse ? "bg-yellow-100 text-ink" : "bg-green-100 text-ink")}>
            <Timer aria-hidden size={16} className={presse ? "text-yellow-500" : "text-green-700"} /> {ecrireMinuteur(secondes)}
          </p>
        </div>
        <Progression valeur={total ? repondues / total : 0} couleur="vert" libelle="Questions répondues" />
      </div>

      <CorpsQuestion passage={passage} question={question} langue={langue}>
        <ListeChoix question={question} choisi={reponses[question.id] ?? null} correction={null} bloque={envoi || secondes <= 0} langue={langue} surChoisir={choisir} />
      </CorpsQuestion>

      {message ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-ink">
          {message}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Bouton variante="secondaire" disabled={index === 0 || envoi} onClick={() => aller(index - 1)} className="flex-1">
          <ArrowLeft aria-hidden size={18} /> Précédente
        </Bouton>
        {index < total - 1 ? (
          <Bouton disabled={envoi} onClick={() => aller(index + 1)} className="flex-1">
            Suivante <ArrowRight aria-hidden size={18} />
          </Bouton>
        ) : (
          <Bouton disabled={envoi} onClick={() => setConfirmer(true)} className="flex-1">
            <Flag aria-hidden size={18} /> Terminer
          </Bouton>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Bouton variante="discret" onClick={() => setGrille((g) => !g)} aria-expanded={grille}>
          <LayoutGrid aria-hidden size={18} /> Toutes les questions ({repondues}/{total})
        </Bouton>
        {index < total - 1 ? (
          <Bouton variante="discret" disabled={envoi} onClick={() => setConfirmer(true)}>
            <Flag aria-hidden size={18} /> Terminer l&apos;examen
          </Bouton>
        ) : null}
      </div>

      {grille ? (
        <Carte>
          <p className="mb-2 text-mention text-ink-muted">En vert : les questions auxquelles vous avez répondu. Touchez un numéro pour y aller.</p>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
            {passage.questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => aller(i)}
                aria-current={i === index ? "true" : undefined}
                aria-label={`Question ${i + 1}${reponses[q.id] ? ", répondue" : ", sans réponse"}`}
                className={cx(
                  "montant flex h-11 items-center justify-center rounded-champ border text-petit font-semibold transition-colors",
                  reponses[q.id] ? "border-green-600 bg-green-600 text-on-green" : "border-line bg-white text-ink-muted",
                  i === index && "outline outline-2 outline-offset-2 outline-yellow-500",
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </Carte>
      ) : null}

      {confirmer ? (
        <Carte phare className="flex flex-col gap-3" role="alertdialog" aria-label="Terminer l'examen">
          <p className="font-semibold text-ink">Terminer l&apos;examen blanc ?</p>
          <p className="text-petit text-ink-muted">
            Vous avez répondu à {repondues} {repondues > 1 ? "questions" : "question"} sur {total}.
            {repondues < total ? ` Les ${total - repondues} questions sans réponse compteront comme fausses, comme à l'examen.` : ""} Il vous reste {ecrireMinuteur(secondes)}. Après la fin, vos réponses ne peuvent plus changer.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Bouton disabled={envoi} onClick={() => void finir()} className="sm:flex-1">
              {envoi ? "Un instant" : "Terminer et voir ma correction"}
            </Bouton>
            <Bouton variante="secondaire" disabled={envoi} onClick={() => setConfirmer(false)} className="sm:flex-1">
              Continuer l&apos;examen
            </Bouton>
          </div>
        </Carte>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Entraînement corrigé et révision des erreurs

function Entrainement({ passage, surChange }: { passage: Passage; surChange: (p: Passage) => void }) {
  const examen = ficheExamen(passage.examen);
  const epreuve = ficheEpreuve(passage.examen, passage.epreuve);
  const langue = examen?.langue ?? "fr";
  const total = passage.questions.length;
  const [index, setIndex] = useState(() => {
    const premiere = passage.questions.findIndex((q) => !q.correction);
    return premiere === -1 ? total - 1 : premiere;
  });
  const [choisi, setChoisi] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ texte: string; abonnement: boolean } | null>(null);
  const question = passage.questions[index];
  const corrigees = passage.questions.filter((q) => q.correction).length;
  const partie = passage.partie !== null ? epreuve?.parties.find((p) => p.numero === passage.partie) : null;

  async function valider() {
    if (!choisi || envoi) return;
    setEnvoi(true);
    setMessage(null);
    try {
      const { repondre } = await import("@/lib/travel/langues/base");
      const suite = await repondre(passage.id, question.id, choisi);
      if (suite.termine) {
        if (suite.passage) surChange(suite.passage);
      } else if (suite.correction) {
        const correction = suite.correction;
        surChange({
          ...passage,
          questions: passage.questions.map((q) => (q.id === question.id ? { ...q, reponse: suite.reponse, correction } : q)),
          // Écoute : la transcription arrive avec la correction.
          textes: suite.transcription ? passage.textes.map((t) => (t.id === question.texteId ? { ...t, contenu: suite.transcription } : t)) : passage.textes,
        });
      }
    } catch (e) {
      const { messageLangues, estLimiteAcces } = await import("@/lib/travel/langues/base");
      setMessage({ texte: messageLangues(e), abonnement: estLimiteAcces(e) });
    } finally {
      setEnvoi(false);
    }
  }

  async function finir() {
    if (envoi) return;
    setEnvoi(true);
    setMessage(null);
    try {
      const { terminer } = await import("@/lib/travel/langues/base");
      const fini = await terminer(passage.id);
      if (!fini) throw new Error("vide");
      hautDePage();
      surChange(fini);
    } catch (e) {
      const { messageLangues } = await import("@/lib/travel/langues/base");
      setMessage({ texte: messageLangues(e), abonnement: false });
      setEnvoi(false);
    }
  }

  function suivante() {
    setChoisi(null);
    setMessage(null);
    setIndex((i) => Math.min(total - 1, i + 1));
    hautDePage();
  }

  if (!question) return null;

  return (
    <div className="flex flex-col gap-4">
      <Link href={examen ? `/langues/${adresseExamen(examen.code)}` : "/langues"} className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-medium text-green-700">
        <ArrowLeft aria-hidden size={16} /> {examen?.nom ?? "Tous les tests"}
      </Link>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-petit text-ink-muted">
            {NOMS_MODES[passage.mode]}
            {partie ? ` · ${partie.titre}` : epreuve ? ` · ${epreuve.nom.replace(/ \(.*\)$/, "")}` : ""}
          </p>
          <p className="montant shrink-0 text-petit font-semibold text-ink">
            {index + 1} <span className="font-normal text-ink-muted">sur {total}</span>
          </p>
        </div>
        <Progression valeur={total ? corrigees / total : 0} couleur="vert" libelle="Questions faites" />
      </div>

      <CorpsQuestion passage={passage} question={question} langue={langue}>
        <ListeChoix question={question} choisi={question.correction ? question.reponse : choisi} correction={question.correction} bloque={envoi} langue={langue} surChoisir={setChoisi} />
      </CorpsQuestion>

      {question.correction ? <Explications question={question} correction={question.correction} choisi={question.reponse} /> : null}

      {message ? (
        <div role="alert" className="flex flex-col gap-2 rounded-champ border border-danger p-3">
          <p className="text-petit text-ink">{message.texte}</p>
          {message.abonnement ? (
            <Link href="/abonnement" className="bouton-or inline-flex min-h-[44px] items-center justify-center self-start rounded-champ px-4 text-petit font-semibold">
              Voir l&apos;abonnement
            </Link>
          ) : null}
        </div>
      ) : null}

      {!question.correction ? (
        <Bouton disabled={!choisi || envoi} onClick={() => void valider()}>
          {envoi ? "Un instant" : "Valider ma réponse"}
        </Bouton>
      ) : index < total - 1 ? (
        <Bouton onClick={suivante}>
          Question suivante <ArrowRight aria-hidden size={18} />
        </Bouton>
      ) : (
        <Bouton disabled={envoi} onClick={() => void finir()}>
          {envoi ? "Un instant" : "Voir mon bilan"}
        </Bouton>
      )}

      {corrigees > 0 && !(question.correction && index === total - 1) ? (
        <Bouton variante="discret" disabled={envoi} onClick={() => void finir()} className="self-center">
          Arrêter ici et voir mon bilan
        </Bouton>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Chargement

export function PassageLangues({ id }: { id: string }) {
  const [passage, setPassage] = useState<Passage | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [message, setMessage] = useState("");
  const valide = useMemo(() => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id), [id]);

  useEffect(() => {
    if (!valide) {
      setEtat("erreur");
      setMessage("Passage introuvable.");
      return;
    }
    let vivant = true;
    setEtat("en-cours");
    import("@/lib/travel/langues/base")
      .then(({ lirePassage }) => lirePassage(id))
      .then((p) => {
        if (!vivant) return;
        setPassage(p);
        setEtat(p ? "" : "erreur");
        if (!p) setMessage("Passage introuvable.");
      })
      .catch(async (e) => {
        const { messageLangues } = await import("@/lib/travel/langues/base");
        if (!vivant) return;
        setMessage(messageLangues(e));
        setEtat("erreur");
      });
    return () => {
      vivant = false;
    };
  }, [id, valide]);

  if (etat === "en-cours" && !passage) {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <div className="carte h-[64px] animate-pulse rounded-carte" />
        <div className="carte h-[180px] animate-pulse rounded-carte" />
        <div className="carte h-[220px] animate-pulse rounded-carte" />
      </div>
    );
  }
  if (!passage) {
    return (
      <Carte className="flex flex-col gap-2">
        <p className="text-petit text-ink">{message || "Pas de connexion. Réessayez dans un instant."}</p>
        <Link href="/langues" className="text-petit font-medium text-green-700 underline">
          Retour à l&apos;académie de langues
        </Link>
      </Carte>
    );
  }
  // Une modification peut s'appliquer à la dernière version du passage (corrections de plusieurs tâches arrivées en même temps).
  if (passage.taches.length) return <PassageProduction passage={passage} surChange={(c) => setPassage((avant) => (typeof c === "function" ? (avant ? c(avant) : avant) : c))} />;
  if (passage.termine) return <BilanPassage passage={passage} />;
  if (passage.mode === "EXAMEN") return <ExamenBlanc passage={passage} surTermine={setPassage} />;
  return <Entrainement passage={passage} surChange={setPassage} />;
}
