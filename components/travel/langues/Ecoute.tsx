"use client";

// Une écoute de compréhension orale, comme le jour de l'examen : le nombre d'écoutes est limité (une seule au TCF et au TEF,
// une ou deux au Goethe selon la partie), pas de retour en arrière pendant la lecture. La transcription n'arrive qu'après
// la réponse (c'est la base qui l'envoie). En entraînement, une fois la question corrigée, on peut réécouter librement.

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Headphones, Loader2, Play, RotateCcw } from "lucide-react";
import { cx } from "@/components/ui/base";
import type { TextePassage } from "@/lib/travel/langues/types";

const cle = (passage: string, texte: string) => `tv-ecoutes-${passage}-${texte}`;

function lireCompte(passage: string, texte: string): number {
  try {
    return Number(sessionStorage.getItem(cle(passage, texte))) || 0;
  } catch {
    return 0;
  }
}

function ecrireCompte(passage: string, texte: string, n: number) {
  try {
    sessionStorage.setItem(cle(passage, texte), String(n));
  } catch {
    // Stockage refusé : le compte reste en mémoire le temps de la page.
  }
}

const minutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Ecoute({ passageId, texte, langue, libre }: { passageId: string; texte: TextePassage; langue: string; /** Réécoute sans limite (question déjà corrigée). */ libre: boolean }) {
  const limite = texte.ecoutes ?? 1;
  const [faites, setFaites] = useState(0);
  const [url, setUrl] = useState<string | null>(texte.audioUrl);
  const [etat, setEtat] = useState<"" | "preparation" | "lecture" | "erreur">("");
  const [message, setMessage] = useState("");
  const [position, setPosition] = useState(0);
  const [duree, setDuree] = useState(0);
  const [transcriptionOuverte, setTranscriptionOuverte] = useState(false);
  const lecteur = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setFaites(lireCompte(passageId, texte.id));
    setUrl(texte.audioUrl);
  }, [passageId, texte.id, texte.audioUrl]);

  useEffect(() => () => lecteur.current?.pause(), []);

  const reste = Math.max(0, limite - faites);
  const peutEcouter = libre || reste > 0;

  async function ecouter() {
    if (!peutEcouter || etat === "lecture" || etat === "preparation") return;
    setMessage("");
    let adresse = url;
    if (!adresse) {
      setEtat("preparation");
      try {
        const { adresseEcoute } = await import("@/lib/travel/langues/base");
        adresse = await adresseEcoute(texte.id);
        setUrl(adresse);
      } catch (e) {
        const { messageLangues } = await import("@/lib/travel/langues/base");
        setMessage(messageLangues(e));
        setEtat("erreur");
        return;
      }
    }
    const audio = lecteur.current ?? new Audio();
    lecteur.current = audio;
    audio.src = adresse;
    audio.onloadedmetadata = () => setDuree(Number.isFinite(audio.duration) ? audio.duration : 0);
    audio.ontimeupdate = () => setPosition(audio.currentTime);
    audio.onended = () => {
      setEtat("");
      setPosition(0);
    };
    audio.onerror = () => {
      setEtat("erreur");
      setMessage("L'écoute n'a pas pu être lue. Vérifiez votre connexion, puis réessayez.");
    };
    setEtat("lecture");
    try {
      await audio.play();
      // L'écoute est comptée dès qu'elle commence, comme à l'examen.
      if (!libre) {
        const n = lireCompte(passageId, texte.id) + 1;
        ecrireCompte(passageId, texte.id, n);
        setFaites(n);
      }
    } catch {
      setEtat("erreur");
      setMessage("Touchez de nouveau « Écouter » : le téléphone a bloqué la lecture.");
    }
  }

  const libelle =
    etat === "preparation" ? "Préparation de l'écoute…" : etat === "lecture" ? "Écoute en cours…" : libre ? "Réécouter" : reste === 0 ? "Écoute terminée" : faites === 0 ? `Écouter${limite > 1 ? ` (${limite} écoutes)` : " (une seule écoute)"}` : `Écouter encore (${reste} écoute${reste > 1 ? "s" : ""} restante${reste > 1 ? "s" : ""})`;

  return (
    <div className="carte flex flex-col gap-3 rounded-carte p-4" lang={langue}>
      {texte.genre ? <p className="text-mention font-semibold uppercase tracking-wide text-green-700">{texte.genre}</p> : null}
      {texte.titre ? <p className="text-[15px] leading-relaxed text-ink">{texte.titre}</p> : null}
      <button
        type="button"
        onClick={() => void ecouter()}
        disabled={!peutEcouter || etat === "lecture" || etat === "preparation"}
        className={cx(
          "flex min-h-[56px] w-full items-center gap-3 rounded-champ px-4 text-left text-[15px] font-semibold transition disabled:cursor-default",
          peutEcouter ? "bouton-vert" : "border border-line bg-white text-ink-muted",
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">
          {etat === "preparation" || etat === "lecture" ? <Loader2 aria-hidden size={18} className={etat === "preparation" ? "animate-spin" : "animate-pulse"} /> : libre ? <RotateCcw aria-hidden size={18} /> : peutEcouter ? <Play aria-hidden size={18} /> : <Headphones aria-hidden size={18} />}
        </span>
        <span className="min-w-0 flex-1" lang="fr">
          {libelle}
        </span>
        {etat === "lecture" && duree > 0 ? <span className="montant shrink-0 text-petit">{minutes(position)} / {minutes(duree)}</span> : null}
      </button>
      {etat === "lecture" && duree > 0 ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-green-600 transition-[width]" style={{ width: `${Math.min(100, (position / duree) * 100)}%` }} />
        </div>
      ) : null}
      {message ? (
        <p role="alert" className="text-petit text-danger" lang="fr">
          {message}
        </p>
      ) : null}
      {texte.contenu ? (
        <div className="border-t border-line pt-2" lang="fr">
          <button type="button" onClick={() => setTranscriptionOuverte((o) => !o)} className="flex min-h-[40px] items-center gap-2 text-petit font-medium text-green-700" aria-expanded={transcriptionOuverte}>
            <ChevronDown aria-hidden size={16} className={cx("transition-transform", transcriptionOuverte && "rotate-180")} /> {transcriptionOuverte ? "Cacher la transcription" : "Lire la transcription"}
          </button>
          {transcriptionOuverte ? (
            <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink" lang={langue}>
              {texte.contenu}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
