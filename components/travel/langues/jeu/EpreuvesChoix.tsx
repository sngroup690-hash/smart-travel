"use client";

// Les mini-jeux à choix : le dialogue à compléter, le vrai ou faux et le contre-la-montre.

import { useEffect, useMemo, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { hasard, melanger } from "@/lib/travel/langues/jeu/composer";
import type { CarteChrono, CarteVraiFaux, Dialogue, Phrase, Resultat } from "@/lib/travel/langues/jeu/types";
import type { PropsEpreuve } from "./EpreuvesMots";
import { Ecouter, Retour, rebondir, secouer } from "./outils";

// ---------------------------------------------------------------- Dialogue à compléter
export function DialogueTrou({ dialogues, langue, voix, surAvance, surFin }: PropsEpreuve & { dialogues: Dialogue[] }) {
  const [i, setI] = useState(0);
  const [choix, setChoix] = useState<string | null>(null);
  const resultats = useRef<Resultat[]>([]);
  const refBulle = useRef<HTMLDivElement>(null);

  const d = dialogues[i];
  const propositions = useMemo<Phrase[]>(() => (d ? melanger([d.bonne, ...d.pieges], hasard(`repliques|${d.cle}`)) : []), [d]);
  const repondu = choix !== null;
  const juste = repondu && choix === d?.bonne.texte;

  useEffect(() => {
    surAvance(i + (repondu ? 1 : 0), dialogues.length);
  }, [i, repondu, dialogues.length, surAvance]);

  if (!d) return null;

  function repondre(p: Phrase) {
    if (repondu) return;
    setChoix(p.texte);
    if (p.texte === d.bonne.texte) rebondir(refBulle.current);
    else secouer(refBulle.current);
  }

  function suivant() {
    resultats.current = [...resultats.current, { cle: d.cle, juste }];
    if (i + 1 >= dialogues.length) {
      surFin(resultats.current);
      return;
    }
    setI(i + 1);
    setChoix(null);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-mention text-ink-muted">Situation</p>
        <h1 className="font-titre text-[20px] font-semibold text-ink">{d.titre}</h1>
      </div>

      <div className="flex flex-col gap-2">
        {d.lignes.map((l, n) => {
          const aMoi = l.qui === "B";
          if (n === d.trou) {
            return (
              <div key={n} ref={refBulle} className={cx("max-w-[88%] rounded-carte border p-3", aMoi ? "self-end" : "self-start", repondu ? "border-green-600 bg-green-100" : "border-dashed border-green-600 bg-white")}>
                {repondu ? (
                  <>
                    <p lang={langue} className="text-[16px] font-semibold leading-snug text-ink">{d.bonne.texte}</p>
                    {d.bonne.sens ? <p className="mt-0.5 text-mention text-ink-muted">{d.bonne.sens}</p> : null}
                  </>
                ) : (
                  <p className="text-petit font-medium text-green-700">{aMoi ? "À vous de répondre…" : "Que dit cette personne ?"}</p>
                )}
              </div>
            );
          }
          return (
            <div key={n} className={cx("flex max-w-[88%] items-start gap-2", aMoi ? "flex-row-reverse self-end" : "self-start")}>
              <div className={cx("rounded-carte border border-line p-3", aMoi ? "bg-green-100" : "bg-white")}>
                <p lang={langue} className="text-[16px] font-medium leading-snug text-ink">{l.texte}</p>
                {l.sens ? <p className="mt-0.5 text-mention text-ink-muted">{l.sens}</p> : null}
              </div>
              <Ecouter texte={l.texte} voix={voix} className="mt-1" />
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2" role="group" aria-label="Répliques proposées">
        {propositions.map((p) => {
          const choisie = choix === p.texte;
          const bonne = p.texte === d.bonne.texte;
          return (
            <button
              key={p.texte}
              type="button"
              disabled={repondu}
              onClick={() => repondre(p)}
              className={cx(
                "min-h-[52px] rounded-champ border p-3 text-left transition",
                !repondu ? "carte hover:border-green-600 active:scale-[0.99]" : bonne ? "border-green-600 bg-green-100" : choisie ? "border-danger bg-white" : "border-line bg-white opacity-60",
              )}
            >
              <span lang={langue} className="block text-[16px] font-medium leading-snug text-ink">{p.texte}</span>
              {repondu && p.sens ? <span className="mt-0.5 block text-mention text-ink-muted">{p.sens}</span> : null}
            </button>
          );
        })}
      </div>

      {repondu ? (
        <>
          <Retour juste={juste} titre={juste ? "Bonne réplique !" : "Ce n'était pas celle-là."}>
            {d.aide}
          </Retour>
          <Bouton onClick={suivant}>{i + 1 >= dialogues.length ? "Terminer" : "Dialogue suivant"}</Bouton>
        </>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Vrai ou faux
export function VraiFaux({ cartes, voix, surAvance, surFin }: PropsEpreuve & { cartes: CarteVraiFaux[] }) {
  const [i, setI] = useState(0);
  const [reponse, setReponse] = useState<boolean | null>(null);
  const resultats = useRef<Resultat[]>([]);
  const refCarte = useRef<HTMLDivElement>(null);

  const c = cartes[i];
  const repondu = reponse !== null;
  const juste = repondu && reponse === c?.vrai;

  useEffect(() => {
    surAvance(i + (repondu ? 1 : 0), cartes.length);
  }, [i, repondu, cartes.length, surAvance]);

  if (!c) return null;

  function trancher(valeur: boolean) {
    if (repondu) return;
    setReponse(valeur);
    if (valeur === c.vrai) rebondir(refCarte.current);
    else secouer(refCarte.current);
  }

  function suivant() {
    resultats.current = [...resultats.current, { cle: c.cle, juste }];
    if (i + 1 >= cartes.length) {
      surFin(resultats.current);
      return;
    }
    setI(i + 1);
    setReponse(null);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-petit text-ink-muted">
        Affirmation {i + 1} sur {cartes.length}
      </p>
      <Carte phare className="flex min-h-[168px] flex-col justify-center gap-3">
        <div ref={refCarte} className="flex items-start justify-between gap-3">
          <p className="min-w-0 font-titre text-[20px] font-semibold leading-snug text-ink">{c.texte}</p>
          {c.cible ? <Ecouter texte={c.cible} voix={voix} /> : null}
        </div>
      </Carte>

      {!repondu ? (
        <div className="grid grid-cols-2 gap-3">
          <Bouton onClick={() => trancher(true)} className="min-h-[60px] text-[17px]">
            Vrai
          </Bouton>
          <Bouton variante="secondaire" onClick={() => trancher(false)} className="min-h-[60px] text-[17px]">
            Faux
          </Bouton>
        </div>
      ) : (
        <>
          <Retour juste={juste} titre={juste ? "Bien vu !" : c.vrai ? "C'était vrai." : "C'était faux."}>
            {c.pourquoi}
          </Retour>
          <Bouton onClick={suivant}>{i + 1 >= cartes.length ? "Terminer" : "Suivante"}</Bouton>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Contre la montre
const MAXIMUM = 40;

export function Chrono({ cartes, secondes, langue, surAvance, surFin }: PropsEpreuve & { cartes: CarteChrono[]; secondes: number }) {
  const [phase, setPhase] = useState<"attente" | "jeu" | "bilan">("attente");
  const [rang, setRang] = useState(0);
  const [reste, setReste] = useState(secondes);
  const [eclair, setEclair] = useState<{ choix: string; juste: boolean } | null>(null);
  const [justes, setJustes] = useState(0);
  const resultats = useRef<Resultat[]>([]);
  const fin = useRef(0);
  const refQuestion = useRef<HTMLDivElement>(null);

  const carte = cartes[rang % Math.max(1, cartes.length)];

  useEffect(() => {
    surAvance(phase === "bilan" ? 1 : phase === "jeu" ? 1 - reste / secondes : 0, 1);
  }, [phase, reste, secondes, surAvance]);

  useEffect(() => {
    if (phase !== "jeu") return;
    const horloge = window.setInterval(() => {
      const restant = Math.max(0, (fin.current - Date.now()) / 1000);
      setReste(restant);
      if (restant <= 0) setPhase("bilan");
    }, 100);
    return () => window.clearInterval(horloge);
  }, [phase]);

  if (!carte) return null;

  function partir() {
    fin.current = Date.now() + secondes * 1000;
    setReste(secondes);
    setPhase("jeu");
  }

  function repondre(choix: string) {
    if (phase !== "jeu" || eclair) return;
    const juste = choix === carte.bonne;
    resultats.current = [...resultats.current, { cle: carte.cle, juste }];
    if (juste) {
      setJustes((n) => n + 1);
      rebondir(refQuestion.current);
    } else secouer(refQuestion.current);
    setEclair({ choix, juste });
    // Une bonne réponse enchaîne tout de suite ; une erreur laisse le temps de voir la bonne réponse.
    window.setTimeout(() => {
      setEclair(null);
      if (resultats.current.length >= MAXIMUM) setPhase("bilan");
      else setRang((r) => r + 1);
    }, juste ? 220 : 900);
  }

  if (phase === "attente") {
    return (
      <div className="flex flex-col gap-4">
        <Carte phare className="flex flex-col items-center gap-3 py-8 text-center">
          <Timer aria-hidden size={40} className="text-green-700" />
          <h1 className="titre-lueur text-[24px]">Contre la montre</h1>
          <p className="max-w-[300px] text-petit leading-relaxed text-ink-muted">
            <span className="montant font-semibold text-ink">{secondes} secondes</span>. Touchez la bonne réponse, le plus de fois possible. Une erreur ne vous retire rien : elle montre la bonne réponse.
          </p>
        </Carte>
        <Bouton onClick={partir}>Je suis prêt</Bouton>
      </div>
    );
  }

  if (phase === "bilan") {
    const total = resultats.current.length;
    return (
      <div className="flex flex-col gap-4">
        <Carte phare className="flex flex-col items-center gap-2 py-8 text-center">
          <p className="text-petit text-ink-muted">Temps écoulé</p>
          <p className="montant font-titre text-[44px] font-semibold leading-none text-ink">{justes}</p>
          <p className="text-petit text-ink-muted">{justes > 1 ? "bonnes réponses" : "bonne réponse"} sur {total}</p>
        </Carte>
        <Bouton onClick={() => surFin(resultats.current.length ? resultats.current : [{ cle: carte.cle, juste: false }])}>Voir mes miles</Bouton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 text-petit text-ink-muted">
        <span className="flex items-center gap-1.5">
          <Timer aria-hidden size={16} />
          <span className="montant font-semibold text-ink" aria-live="off">{Math.ceil(reste)} s</span>
        </span>
        <span>
          <span className="montant font-semibold text-ink">{justes}</span> {justes > 1 ? "bonnes réponses" : "bonne réponse"}
        </span>
      </div>

      <Carte phare className="flex min-h-[150px] flex-col items-center justify-center gap-1 text-center">
        <p className="text-mention text-ink-muted">{carte.sorte === "ARTICLE" ? "der, die ou das ?" : "Que veut dire…"}</p>
        <div ref={refQuestion}>
          <p lang={langue} className="break-words font-titre text-[26px] font-semibold leading-tight text-ink">{carte.question}</p>
        </div>
      </Carte>

      <div className={cx("grid gap-3", carte.sorte === "ARTICLE" ? "grid-cols-3" : "grid-cols-1")} role="group" aria-label="Réponses">
        {carte.choix.map((c) => {
          const bonne = c === carte.bonne;
          return (
            <button
              key={`${rang}-${c}`}
              type="button"
              disabled={Boolean(eclair)}
              onClick={() => repondre(c)}
              lang={carte.sorte === "ARTICLE" ? langue : undefined}
              className={cx(
                "min-h-[58px] rounded-champ border px-3 py-2 text-[16px] font-semibold leading-snug transition",
                !eclair ? "carte text-ink hover:border-green-600 active:scale-[0.98]" : bonne ? "border-green-600 bg-green-100 text-ink" : eclair.choix === c ? "border-danger bg-white text-ink" : "border-line bg-white text-ink-muted",
              )}
            >
              {c}
            </button>
          );
        })}
      </div>
    </div>
  );
}
