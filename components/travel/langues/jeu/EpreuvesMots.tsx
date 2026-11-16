"use client";

// Les mini-jeux autour des mots : la découverte (avant de jouer), le mot mystère et la phrase en désordre.

import { useEffect, useMemo, useRef, useState } from "react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { hasard, melanger } from "@/lib/travel/langues/jeu/composer";
import { couperArticle, jetons, memePhrase, phraseATrou, theme as trouverTheme } from "@/lib/travel/langues/jeu/contenu";
import type { LangueJeu, Mot, Resultat } from "@/lib/travel/langues/jeu/types";
import { Ecouter, ICONES_THEMES, Retour, rebondir, secouer } from "./outils";

export type PropsEpreuve = {
  langue: LangueJeu;
  voix: string;
  /** Appelé à chaque étape, pour la barre du haut. */
  surAvance: (fait: number, total: number) => void;
  surFin: (resultats: Resultat[]) => void;
};

const LIBELLE_SENS: Record<LangueJeu, string> = { de: "En français", en: "En français", it: "En français", fr: "Ce que cela veut dire" };

function EtiquetteTheme({ code }: { code: string }) {
  const t = trouverTheme(code);
  const Icone = ICONES_THEMES[code];
  if (!t) return null;
  return (
    <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-green-100 px-2.5 py-1 text-mention font-semibold text-green-700">
      {Icone ? <Icone aria-hidden size={13} /> : null}
      {t.nom}
    </span>
  );
}

// ---------------------------------------------------------------- Découverte
/** Les mots jamais vus sont présentés avant de jouer : on ne questionne pas sur ce qui n'a pas été montré. */
export function Decouverte({ mots, langue, voix, surFin }: { mots: Mot[]; langue: LangueJeu; voix: string; surFin: () => void }) {
  const [i, setI] = useState(0);
  const mot = mots[i];
  if (!mot) return null;
  const dernier = i === mots.length - 1;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">
          {mots.length > 1 ? `Nouveau mot ${i + 1} sur ${mots.length}` : "Nouveau mot"}
        </p>
        <h1 className="titre-lueur text-[22px]">Découvrez avant de jouer</h1>
      </div>
      <Carte phare key={mot.cle} className="flex animate-monter flex-col gap-3">
        <EtiquetteTheme code={mot.theme} />
        <div className="flex items-center justify-between gap-3">
          <p lang={langue} className="min-w-0 break-words font-titre text-[28px] font-semibold leading-tight text-ink">
            {mot.mot}
          </p>
          <Ecouter texte={mot.mot} voix={voix} />
        </div>
        <p className="text-[17px] text-ink">
          <span className="text-mention text-ink-muted">{LIBELLE_SENS[langue]} : </span>
          {mot.sens}
        </p>
        <div className="rounded-champ border border-line bg-white p-3">
          <div className="flex items-start justify-between gap-3">
            <p lang={langue} className="min-w-0 text-[16px] font-medium leading-snug text-ink">
              {mot.phrase}
            </p>
            <Ecouter texte={mot.phrase} voix={voix} libelle="Écouter la phrase" />
          </div>
          <p className="mt-1 text-petit text-ink-muted">{mot.phraseSens}</p>
        </div>
      </Carte>
      <Bouton onClick={() => (dernier ? surFin() : setI(i + 1))}>{dernier ? "Compris, je joue" : "Mot suivant"}</Bouton>
    </div>
  );
}

// ---------------------------------------------------------------- Mot mystère
const LETTRE = /[A-Za-zÀ-ÖØ-öø-ÿŒœ]/;
const LEURRES = "aeinrstlou";
const ESSAIS = 3;

type Tuile = { id: number; lettre: string };

function tuilesDe(mot: Mot, coeur: string): Tuile[] {
  const lettres = coeur.split("").filter((c) => LETTRE.test(c)).map((c) => c.toLocaleLowerCase());
  const alea = hasard(`tuiles|${mot.cle}`);
  const leurres = melanger(LEURRES.split("").filter((l) => !lettres.includes(l)), alea).slice(0, 2);
  return melanger([...lettres, ...leurres], alea).map((lettre, id) => ({ id, lettre }));
}

export function MotMystere({ mots, langue, voix, surAvance, surFin }: PropsEpreuve & { mots: Mot[] }) {
  const [i, setI] = useState(0);
  const [trouvees, setTrouvees] = useState(0);
  const [utilisees, setUtilisees] = useState<number[]>([]);
  const [erreurs, setErreurs] = useState(0);
  const resultats = useRef<Resultat[]>([]);
  const refs = useRef(new Map<number, HTMLButtonElement>());
  const refMot = useRef<HTMLDivElement>(null);

  const mot = mots[i];
  const { article, coeur } = useMemo(() => couperArticle(langue, mot?.mot ?? ""), [langue, mot]);
  const cases = useMemo(() => coeur.split(""), [coeur]);
  const aTrouver = useMemo(() => cases.map((c, n) => (LETTRE.test(c) ? n : -1)).filter((n) => n >= 0), [cases]);
  const tuiles = useMemo(() => (mot ? tuilesDe(mot, coeur) : []), [mot, coeur]);
  const perdu = erreurs >= ESSAIS;
  const gagne = trouvees >= aTrouver.length && aTrouver.length > 0;
  const fini = perdu || gagne;

  useEffect(() => {
    surAvance(i + (fini ? 1 : 0), mots.length);
  }, [i, fini, mots.length, surAvance]);

  useEffect(() => {
    if (gagne) rebondir(refMot.current);
  }, [gagne]);

  if (!mot) return null;
  const trou = phraseATrou(mot.phrase, coeur);

  function toucher(t: Tuile) {
    if (fini || utilisees.includes(t.id)) return;
    const attendue = cases[aTrouver[trouvees]]?.toLocaleLowerCase();
    if (t.lettre === attendue) {
      setTrouvees(trouvees + 1);
      setUtilisees([...utilisees, t.id]);
    } else {
      setErreurs(erreurs + 1);
      secouer(refs.current.get(t.id) ?? null);
    }
  }

  function suivant() {
    resultats.current = [...resultats.current, { cle: mot.cle, juste: gagne }];
    if (i + 1 >= mots.length) {
      surFin(resultats.current);
      return;
    }
    setI(i + 1);
    setTrouvees(0);
    setUtilisees([]);
    setErreurs(0);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <EtiquetteTheme code={mot.theme} />
        <p className="text-mention text-ink-muted" aria-live="polite">
          {fini ? "" : erreurs === 0 ? `${ESSAIS} essais` : `${ESSAIS - erreurs} ${ESSAIS - erreurs > 1 ? "essais restants" : "essai restant"}`}
        </p>
      </div>

      <div>
        <p className="text-mention text-ink-muted">{LIBELLE_SENS[langue]}</p>
        <p className="font-titre text-[24px] font-semibold leading-tight text-ink">{mot.sens}</p>
      </div>

      {trou ? (
        <p lang={langue} className="rounded-champ border border-line bg-white p-3 text-[16px] leading-snug text-ink">
          {fini ? mot.phrase : trou}
        </p>
      ) : null}

      <div ref={refMot} className="flex flex-wrap items-end gap-x-2 gap-y-3" aria-label="Le mot à trouver" lang={langue}>
        {article ? <span className="pb-1 font-titre text-[22px] font-semibold text-green-700">{article}</span> : null}
        <span className="flex flex-wrap gap-1">
          {cases.map((c, n) => {
            const rang = aTrouver.indexOf(n);
            if (rang < 0) return <span key={n} className="flex h-11 w-4 items-end justify-center text-[22px] text-ink">{c === " " ? "" : c}</span>;
            const visible = rang < trouvees || perdu;
            return (
              <span
                key={n}
                className={cx(
                  "flex h-11 w-8 items-center justify-center rounded-[10px] border-b-2 font-titre text-[22px] font-semibold",
                  visible ? (perdu && rang >= trouvees ? "border-line bg-white text-ink-muted" : "border-green-600 bg-green-100 text-ink") : rang === trouvees ? "border-green-600 bg-white" : "border-line bg-white",
                )}
              >
                {visible ? c : ""}
              </span>
            );
          })}
        </span>
      </div>

      {!fini ? (
        <div className="flex flex-wrap justify-center gap-2 pt-1" role="group" aria-label="Lettres">
          {tuiles.map((t) => {
            const prise = utilisees.includes(t.id);
            return (
              <button
                key={`${mot.cle}-${t.id}`}
                ref={(e) => {
                  if (e) refs.current.set(t.id, e);
                  else refs.current.delete(t.id);
                }}
                type="button"
                disabled={prise}
                onClick={() => toucher(t)}
                aria-label={`Lettre ${t.lettre}`}
                className={cx("flex h-12 w-12 items-center justify-center rounded-champ border font-titre text-[22px] font-semibold transition", prise ? "invisible" : "carte text-ink hover:border-green-600 active:scale-95")}
              >
                {t.lettre}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <Retour juste={gagne} titre={gagne ? (erreurs === 0 ? "Parfait !" : "Trouvé !") : "Le mot était :"}>
            <span className="flex items-center justify-between gap-3">
              <span>
                <strong lang={langue}>{mot.mot}</strong> : {mot.sens}
                <span className="mt-1 block text-ink-muted">{mot.phraseSens}</span>
              </span>
              <Ecouter texte={mot.phrase} voix={voix} libelle="Écouter la phrase" />
            </span>
          </Retour>
          <Bouton onClick={suivant}>{i + 1 >= mots.length ? "Terminer" : "Mot suivant"}</Bouton>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Phrase en désordre
function ordreMelange(mot: Mot, nombre: number): number[] {
  const droit = Array.from({ length: nombre }, (_, n) => n);
  if (nombre < 2) return droit;
  const alea = hasard(`ordre|${mot.cle}`);
  for (let essai = 0; essai < 6; essai++) {
    const m = melanger(droit, alea);
    if (m.some((v, n) => v !== n)) return m;
  }
  return [...droit.slice(1), droit[0]];
}

export function PhraseOrdre({ mots, langue, voix, surAvance, surFin }: PropsEpreuve & { mots: Mot[] }) {
  const [i, setI] = useState(0);
  const [choisis, setChoisis] = useState<number[]>([]);
  const [essais, setEssais] = useState(0);
  const [verdict, setVerdict] = useState<"" | "presque" | "juste" | "faux">("");
  const resultats = useRef<Resultat[]>([]);
  const refReponse = useRef<HTMLDivElement>(null);

  const mot = mots[i];
  const morceaux = useMemo(() => jetons(mot?.phrase ?? ""), [mot]);
  const ordre = useMemo(() => (mot ? ordreMelange(mot, morceaux.length) : []), [mot, morceaux.length]);
  const fini = verdict === "juste" || verdict === "faux";

  useEffect(() => {
    surAvance(i + (fini ? 1 : 0), mots.length);
  }, [i, fini, mots.length, surAvance]);

  if (!mot) return null;

  function verifier() {
    const reponse = choisis.map((n) => morceaux[n]).join(" ");
    if (memePhrase(reponse, mot.phrase)) {
      setVerdict("juste");
      rebondir(refReponse.current);
    } else if (essais === 0) {
      setEssais(1);
      setVerdict("presque");
      secouer(refReponse.current);
    } else {
      setVerdict("faux");
    }
  }

  function suivant() {
    resultats.current = [...resultats.current, { cle: mot.cle, juste: verdict === "juste" }];
    if (i + 1 >= mots.length) {
      surFin(resultats.current);
      return;
    }
    setI(i + 1);
    setChoisis([]);
    setEssais(0);
    setVerdict("");
    window.scrollTo({ top: 0 });
  }

  const poser = (n: number) => {
    if (fini || choisis.includes(n)) return;
    setChoisis([...choisis, n]);
    if (verdict === "presque") setVerdict("");
  };
  const retirer = (n: number) => {
    if (fini) return;
    setChoisis(choisis.filter((x) => x !== n));
    if (verdict === "presque") setVerdict("");
  };

  return (
    <div className="flex flex-col gap-4">
      <EtiquetteTheme code={mot.theme} />
      <div>
        <p className="text-mention text-ink-muted">{langue === "fr" ? "Écrivez cette idée avec les mots proposés" : "Écrivez cette phrase dans la langue apprise"}</p>
        <p className="font-titre text-[20px] font-semibold leading-snug text-ink">{mot.phraseSens}</p>
      </div>

      <div
        ref={refReponse}
        lang={langue}
        aria-label="Votre phrase"
        className={cx("flex min-h-[112px] flex-wrap content-start gap-2 rounded-champ border p-3", verdict === "juste" ? "border-green-600 bg-green-100" : "border-line bg-white")}
      >
        {choisis.length === 0 ? <span className="text-petit text-ink-muted">Touchez les mots dans l&apos;ordre.</span> : null}
        {choisis.map((n) => (
          <button key={n} type="button" onClick={() => retirer(n)} disabled={fini} className="carte min-h-[44px] rounded-champ px-3 text-[16px] font-medium text-ink">
            {morceaux[n]}
          </button>
        ))}
      </div>

      {!fini ? (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Mots à placer" lang={langue}>
            {ordre.map((n) => {
              const pris = choisis.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  disabled={pris}
                  onClick={() => poser(n)}
                  className={cx("min-h-[44px] rounded-champ border px-3 text-[16px] font-medium transition", pris ? "invisible" : "carte text-ink hover:border-green-600 active:scale-95")}
                >
                  {morceaux[n]}
                </button>
              );
            })}
          </div>
          {verdict === "presque" ? <Retour juste={false} titre="Presque. Changez l'ordre et essayez encore une fois." /> : null}
          <Bouton disabled={choisis.length !== morceaux.length} onClick={verifier}>
            Vérifier
          </Bouton>
        </>
      ) : (
        <>
          <Retour juste={verdict === "juste"} titre={verdict === "juste" ? (essais === 0 ? "Parfait !" : "C'est juste !") : "La bonne phrase :"}>
            <span className="flex items-center justify-between gap-3">
              <span>
                <strong lang={langue}>{mot.phrase}</strong>
                <span className="mt-1 block text-ink-muted">
                  <span lang={langue}>{mot.mot}</span> : {mot.sens}
                </span>
              </span>
              <Ecouter texte={mot.phrase} voix={voix} libelle="Écouter la phrase" />
            </span>
          </Retour>
          <Bouton onClick={suivant}>{i + 1 >= mots.length ? "Terminer" : "Phrase suivante"}</Bouton>
        </>
      )}
    </div>
  );
}
