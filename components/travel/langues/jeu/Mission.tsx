"use client";

// Une mission, du début à la fin : découverte des mots nouveaux, mini-jeu, envoi à la base, bilan.
// La mission est composée une seule fois, à l'ouverture : elle ne change pas pendant qu'on joue.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Bouton, Carte, Progression } from "@/components/ui/base";
import { composerMission, limiteAtteinte, prochainRang } from "@/lib/travel/langues/jeu/composer";
import { ficheLangue } from "@/lib/travel/langues/jeu/contenu";
import { NOMS_GENRES } from "@/lib/travel/langues/jeu/regles";
import type { Mission as MissionComposee, Resultat, Suite } from "@/lib/travel/langues/jeu/types";
import { Chrono, DialogueTrou, VraiFaux } from "./EpreuvesChoix";
import { Decouverte, MotMystere, PhraseOrdre } from "./EpreuvesMots";
import { FinMission } from "./FinMission";
import { useJeu } from "./FournisseurJeu";
import { CarteLimite } from "./outils";

type Phase = "decouverte" | "jeu" | "envoi" | "fin" | "echec";

export function Mission({ rang }: { rang: number }) {
  const { etat, lexique, chargement, relire, poser } = useJeu();
  const [mission, setMission] = useState<MissionComposee | null>(null);
  const [impossible, setImpossible] = useState<"" | "limite" | "ordre" | "vide">("");
  const [phase, setPhase] = useState<Phase>("jeu");
  const [avance, setAvance] = useState(0);
  const [suite, setSuite] = useState<Suite | null>(null);
  const [erreur, setErreur] = useState("");
  const resultats = useRef<Resultat[]>([]);
  const debut = useRef(0);
  const prete = useRef(false);

  // Composer la mission une seule fois, dès que l'état et le lexique sont là.
  useEffect(() => {
    if (prete.current || !etat || !lexique || !etat.gouts) return;
    prete.current = true;
    const dejaFaite = etat.aujourdhui.missions.some((m) => m.rang === rang);
    if (!dejaFaite && limiteAtteinte(etat)) return setImpossible("limite");
    if (!dejaFaite && prochainRang(etat) !== rang) return setImpossible("ordre");
    const m = composerMission(lexique, etat, rang);
    if (!m) return setImpossible("vide");
    setMission(m);
    setPhase(m.decouverte.length ? "decouverte" : "jeu");
    debut.current = Date.now();
  }, [etat, lexique, rang]);

  const surAvance = useCallback((fait: number, total: number) => setAvance(total > 0 ? fait / total : 0), []);

  const envoyer = useCallback(async () => {
    if (!mission) return;
    setPhase("envoi");
    setErreur("");
    try {
      const { validerMission } = await import("@/lib/travel/langues/jeu/base");
      const s = await validerMission(mission.rang, mission.genre, resultats.current, (Date.now() - debut.current) / 1000);
      if (!s) throw new Error("vide");
      poser(s.etat);
      setSuite(s);
      setPhase("fin");
    } catch (e) {
      const { estLimiteJeu, messageJeu } = await import("@/lib/travel/langues/jeu/base");
      if (estLimiteJeu(e)) {
        relire();
        setImpossible("limite");
      } else {
        setErreur(messageJeu(e));
      }
      setPhase("echec");
    }
    window.scrollTo({ top: 0 });
  }, [mission, poser, relire]);

  const surFin = useCallback(
    (r: Resultat[]) => {
      resultats.current = r;
      void envoyer();
    },
    [envoyer],
  );

  if (impossible === "limite") {
    return (
      <div className="flex flex-col gap-4">
        <CarteLimite />
        <Link href="/langues/jeu" className="text-center text-petit font-semibold text-green-700">
          Revenir au vol du jour
        </Link>
      </div>
    );
  }

  if (impossible) {
    const prochain = etat ? prochainRang(etat) : null;
    return (
      <Carte className="flex flex-col gap-3">
        <p className="text-petit text-ink">{impossible === "ordre" ? "Les missions se jouent dans l'ordre." : "Cette mission n'est pas disponible."}</p>
        <Link href={impossible === "ordre" && prochain ? `/langues/jeu/mission/${prochain}` : "/langues/jeu"} className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
          {impossible === "ordre" && prochain ? "Jouer la mission suivante" : "Revenir au vol du jour"}
        </Link>
      </Carte>
    );
  }

  if (etat && !etat.gouts) {
    return (
      <Carte className="flex flex-col gap-3">
        <p className="text-petit text-ink">Choisissez d&apos;abord votre langue et vos goûts.</p>
        <Link href="/langues/jeu" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
          Commencer
        </Link>
      </Carte>
    );
  }

  if (!mission || !etat?.gouts) {
    return (
      <Carte>
        <p className="text-petit text-ink">{chargement === "erreur" ? "Pas de connexion. La mission s'ouvrira dès le retour du réseau." : "Préparation de votre mission…"}</p>
        {chargement === "erreur" ? (
          <Bouton variante="secondaire" className="mt-3" onClick={relire}>
            Réessayer
          </Bouton>
        ) : null}
      </Carte>
    );
  }

  const langue = etat.gouts.langue;
  const voix = ficheLangue(langue)?.voix ?? "fr-FR";
  const genre = NOMS_GENRES[mission.genre];

  if (phase === "fin" && suite) return <FinMission suite={suite} mission={mission} />;

  if (phase === "echec" || phase === "envoi") {
    return (
      <Carte className="flex flex-col gap-3">
        <p className="text-petit text-ink">{phase === "envoi" ? "Vos miles sont comptés…" : erreur || "Pas de connexion. Réessayez dans un instant."}</p>
        {phase === "echec" ? (
          <>
            <p className="text-mention text-ink-muted">Vos réponses sont gardées sur cet écran : rien n&apos;est perdu.</p>
            <Bouton onClick={() => void envoyer()}>Renvoyer mes réponses</Bouton>
          </>
        ) : null}
      </Carte>
    );
  }

  const commun = { langue, voix, surAvance, surFin };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link href="/langues/jeu" aria-label="Quitter la mission" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink">
          <X aria-hidden size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="mb-1 truncate text-mention text-ink-muted">
            Mission {mission.rang} · {genre.nom}
          </p>
          <Progression valeur={phase === "decouverte" ? 0 : avance} couleur="vert" libelle={`Avancement de la mission ${mission.rang}`} />
        </div>
      </div>

      {phase === "decouverte" ? (
        <Decouverte
          mots={mission.decouverte}
          langue={langue}
          voix={voix}
          surFin={() => {
            setPhase("jeu");
            debut.current = Date.now();
            window.scrollTo({ top: 0 });
          }}
        />
      ) : mission.genre === "MOT" ? (
        <MotMystere mots={mission.mots} {...commun} />
      ) : mission.genre === "ORDRE" ? (
        <PhraseOrdre mots={mission.mots} {...commun} />
      ) : mission.genre === "DIALOGUE" ? (
        <DialogueTrou dialogues={mission.dialogues} {...commun} />
      ) : mission.genre === "VRAI_FAUX" ? (
        <VraiFaux cartes={mission.cartes} {...commun} />
      ) : (
        <Chrono cartes={mission.cartes} secondes={mission.secondes} {...commun} />
      )}
    </div>
  );
}
