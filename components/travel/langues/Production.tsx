"use client";

// Expression écrite et orale : écrire avec le compte des mots, parler au micro, échanger avec l'examinateur (une IA qui
// joue son rôle et répond à voix haute), puis la correction de chaque tâche sur la grille officielle et la note estimée.
// Le texte est gardé dans la base au fil de l'écriture ; la voix est mise en texte par le relais (Whisper de Groq).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, ChevronDown, Flag, Info, Loader2, Mic, Play, RotateCcw, Send, Square, Timer } from "lucide-react";
import { Badge, Bouton, Carte, cx } from "@/components/ui/base";
import { NOMS_MODES, adresseExamen, ecrireMinuteur, ficheEpreuve, ficheExamen } from "@/lib/travel/langues/formats";
import { ecrireNclcSimple, estimerProduction, etatMots, motsCopie, pointsTacheGoethe, type CorrectionTache, type EstimationProduction } from "@/lib/travel/langues/production";
import type { FicheEpreuve, FicheExamen, FichePartie, Passage, ProductionPassage, TachePassage, TourOral } from "@/lib/travel/langues/types";

type Brouillon = { texte: string; formulaire: Record<string, string> };
const VIDE: ProductionPassage = { texte: "", formulaire: null, transcription: "", tours: [], secondes: null, etat: "brouillon", correction: null };

function partieDe(epreuve: FicheEpreuve | null, tache: TachePassage): FichePartie | null {
  return epreuve?.parties.find((p) => p.numero === tache.partie) ?? null;
}

/** Remplace la production d'une tâche dans le passage. */
function avecProduction(passage: Passage, tacheId: string, morceau: Partial<ProductionPassage>): Passage {
  return { ...passage, taches: passage.taches.map((t) => (t.id === tacheId ? { ...t, production: { ...(t.production ?? VIDE), ...morceau } } : t)) };
}

function aDuContenu(t: TachePassage): boolean {
  const p = t.production;
  if (!p) return false;
  return motsCopie(p.texte) > 0 || Object.values(p.formulaire ?? {}).some((v) => v.trim()) || motsCopie(p.transcription) > 0 || p.tours.some((x) => x.qui === "candidat");
}

// ---------------------------------------------------------------- Micro

const TYPES_AUDIO = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

function messageMicro(e: unknown): string {
  const nom = e && typeof e === "object" && "name" in e ? String((e as { name: unknown }).name) : "";
  if (nom === "NotAllowedError" || nom === "SecurityError") return "Le micro est refusé. Autorisez le micro pour ce site dans votre navigateur, puis réessayez.";
  if (nom === "NotFoundError") return "Aucun micro n'a été trouvé sur cet appareil.";
  return "Ce navigateur ne sait pas enregistrer la voix. Utilisez Chrome ou Safari à jour.";
}

function versDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onload = () => ok(String(lecteur.result));
    lecteur.onerror = () => ko(lecteur.error);
    lecteur.readAsDataURL(blob);
  });
}

type Enregistrement = { audio: string; secondes: number };

/** Enregistre la voix ; s'arrête tout seul au bout de « max » secondes. */
function useMicro() {
  const [actif, setActif] = useState(false);
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const morceaux = useRef<Blob[]>([]);
  const debut = useRef(0);
  const horloge = useRef<ReturnType<typeof setInterval> | null>(null);
  const finAuto = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attente = useRef<((r: Enregistrement | null) => void) | null>(null);

  const nettoyer = useCallback(() => {
    if (horloge.current) clearInterval(horloge.current);
    if (finAuto.current) clearTimeout(finAuto.current);
    horloge.current = null;
    finAuto.current = null;
    recorder.current?.stream.getTracks().forEach((piste) => piste.stop());
    recorder.current = null;
    setActif(false);
  }, []);

  useEffect(() => () => nettoyer(), [nettoyer]);

  const arreter = useCallback((): Promise<Enregistrement | null> => {
    const r = recorder.current;
    if (!r || r.state === "inactive") return Promise.resolve(null);
    return new Promise((ok) => {
      attente.current = ok;
      r.stop();
    });
  }, []);

  const demarrer = useCallback(
    async (max: number, surFinAuto?: (e: Enregistrement | null) => void) => {
      setErreur("");
      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setErreur(messageMicro(null));
        return false;
      }
      try {
        const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const type = TYPES_AUDIO.find((t) => typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(t));
        const r = new MediaRecorder(flux, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
        morceaux.current = [];
        r.ondataavailable = (e) => {
          if (e.data.size) morceaux.current.push(e.data);
        };
        r.onstop = async () => {
          const duree = Math.round((Date.now() - debut.current) / 1000);
          const blob = new Blob(morceaux.current, { type: r.mimeType || type || "audio/webm" });
          nettoyer();
          const resultat = blob.size > 800 ? { audio: await versDataUrl(blob), secondes: duree } : null;
          attente.current?.(resultat);
          attente.current = null;
        };
        recorder.current = r;
        debut.current = Date.now();
        setSecondes(0);
        r.start(1000);
        setActif(true);
        horloge.current = setInterval(() => setSecondes(Math.round((Date.now() - debut.current) / 1000)), 500);
        finAuto.current = setTimeout(() => {
          void arreter().then((e) => surFinAuto?.(e));
        }, max * 1000);
        return true;
      } catch (e) {
        nettoyer();
        setErreur(messageMicro(e));
        return false;
      }
    },
    [arreter, nettoyer],
  );

  return { actif, secondes, erreur, demarrer, arreter };
}

function jouer(audio: string | null): Promise<boolean> {
  if (!audio) return Promise.resolve(false);
  try {
    const a = new Audio(audio);
    return a.play().then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

// ---------------------------------------------------------------- Morceaux communs

function Consigne({ tache, partie, langue }: { tache: TachePassage; partie: FichePartie | null; langue: string }) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-petit font-semibold text-ink">{tache.titre || partie?.titre}</p>
        {partie?.detail ? <p className="text-mention text-ink-muted">{partie.detail}</p> : null}
      </div>
      <p className="whitespace-pre-line text-[16px] leading-relaxed text-ink" lang={langue}>
        {tache.consigne}
      </p>
      {tache.documents.map((d, i) => (
        <div key={i} className="carte rounded-carte p-4" lang={langue}>
          {d.titre ? <p className="mb-1 text-mention font-semibold uppercase tracking-wide text-green-700">{d.titre}</p> : null}
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{d.texte}</p>
        </div>
      ))}
      {tache.points.length ? (
        <ul className="flex flex-col gap-1.5 rounded-champ border border-line p-3" lang={langue}>
          {tache.points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-[15px] text-ink">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-green-600" />
              {p}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Alerte({ texte, abonnement }: { texte: string; abonnement?: boolean }) {
  if (!texte) return null;
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-champ border border-danger p-3">
      <p className="text-petit text-ink">{texte}</p>
      {abonnement ? (
        <Link href="/abonnement" className="bouton-or inline-flex min-h-[44px] items-center justify-center self-start rounded-champ px-4 text-petit font-semibold">
          Voir la formule Complet
        </Link>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Écrit

function TacheEcrite({
  passage,
  tache,
  partie,
  langue,
  brouillon,
  surBrouillon,
  bloque,
}: {
  passage: Passage;
  tache: TachePassage;
  partie: FichePartie | null;
  langue: string;
  brouillon: Brouillon;
  surBrouillon: (b: Brouillon) => void;
  bloque: boolean;
}) {
  const mots = motsCopie(brouillon.texte);
  const etat = etatMots(mots, partie?.mots);
  const [garde, setGarde] = useState<"" | "en-cours" | "garde" | "erreur">("");
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dernier = useRef(JSON.stringify(brouillon));

  // Gardé dans la base quelques secondes après la dernière frappe.
  useEffect(() => {
    if (bloque) return;
    const valeur = JSON.stringify(brouillon);
    if (valeur === dernier.current) return;
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = setTimeout(async () => {
      setGarde("en-cours");
      try {
        const { ecrire } = await import("@/lib/travel/langues/base");
        await ecrire(passage.id, tache.id, brouillon.texte, tache.formulaire ? brouillon.formulaire : null);
        dernier.current = valeur;
        setGarde("garde");
      } catch {
        setGarde("erreur");
      }
    }, 2500);
    return () => {
      if (minuterie.current) clearTimeout(minuterie.current);
    };
  }, [brouillon, bloque, passage.id, tache.id, tache.formulaire]);

  return (
    <div className="flex flex-col gap-3">
      <Consigne tache={tache} partie={partie} langue={langue} />
      {tache.formulaire ? (
        <div className="flex flex-col gap-3 rounded-carte border border-line p-4" lang={langue}>
          {tache.formulaire.map((champ) => (
            <label key={champ} className="flex flex-col gap-1">
              <span className="text-petit font-semibold text-ink">{champ}</span>
              <input
                className="champ min-h-[48px] rounded-champ px-3 text-[16px]"
                value={brouillon.formulaire[champ] ?? ""}
                disabled={bloque}
                autoComplete="off"
                onChange={(e) => surBrouillon({ ...brouillon, formulaire: { ...brouillon.formulaire, [champ]: e.target.value.slice(0, 120) } })}
              />
            </label>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <textarea
            className="champ min-h-[240px] w-full resize-y rounded-champ p-3 text-[16px] leading-relaxed"
            value={brouillon.texte}
            disabled={bloque}
            lang={langue}
            spellCheck={false}
            placeholder={langue === "de" ? "Schreiben Sie hier…" : "Écrivez ici…"}
            onChange={(e) => surBrouillon({ ...brouillon, texte: e.target.value.slice(0, 12000) })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-mention">
            <span className={cx("montant font-semibold", etat === "bon" ? "text-green-700" : etat ? "text-danger" : "text-ink-muted")}>
              {mots} mot{mots > 1 ? "s" : ""}
              {partie?.mots ? ` · demandé : ${partie.mots.max ? `${partie.mots.min} à ${partie.mots.max}` : `${partie.mots.min} au moins`}` : ""}
              {etat === "court" ? " · trop court" : etat === "long" ? " · trop long" : ""}
            </span>
            <span className="text-ink-muted">{garde === "en-cours" ? "Enregistrement…" : garde === "garde" ? "Texte gardé" : garde === "erreur" ? "Pas de connexion : le texte est gardé sur cet appareil" : ""}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Oral : parole seule

function TacheOrale({ passage, tache, partie, langue, surChange }: { passage: Passage; tache: TachePassage; partie: FichePartie | null; langue: string; surChange: Changer }) {
  const micro = useMicro();
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState("");
  const [prepa, setPrepa] = useState<number | null>(null);
  const prod = tache.production ?? VIDE;
  const parole = partie?.parole ?? 180;
  const dejaParle = prod.secondes ?? 0;
  const reste = Math.max(0, parole + 30 - dejaParle);
  const fini = prod.etat === "envoye" || prod.etat === "corrige";

  useEffect(() => {
    if (prepa === null || prepa <= 0) return;
    const t = setTimeout(() => setPrepa((p) => (p === null ? null : p - 1)), 1000);
    return () => clearTimeout(t);
  }, [prepa]);

  async function envoyer(e: Enregistrement | null) {
    if (!e) {
      setMessage("Rien n'a été enregistré. Parlez près du micro, puis réessayez.");
      return;
    }
    setEnvoi(true);
    setMessage("");
    try {
      const { envoyerParole } = await import("@/lib/travel/langues/base");
      const r = await envoyerParole(passage.id, tache.id, e.audio, e.secondes);
      surChange((avant) => avecProduction(avant, tache.id, { transcription: r.transcription, secondes: dejaParle + e.secondes }));
    } catch (err) {
      const { messageLangues } = await import("@/lib/travel/langues/base");
      setMessage(messageLangues(err));
    } finally {
      setEnvoi(false);
    }
  }

  async function commencer() {
    if (partie?.preparation && dejaParle === 0 && prepa === null) {
      setPrepa(partie.preparation);
      return;
    }
    setPrepa(null);
    await micro.demarrer(Math.min(reste, 300), (e) => void envoyer(e));
  }

  return (
    <div className="flex flex-col gap-3">
      <Consigne tache={tache} partie={partie} langue={langue} />
      {prepa !== null && prepa > 0 ? (
        <Carte phare className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Timer aria-hidden size={18} className="text-green-700" /> Préparation : <span className="montant">{ecrireMinuteur(prepa)}</span>
          </p>
          <p className="text-petit text-ink-muted">Préparez vos idées. Vous pouvez commencer à parler avant la fin.</p>
          <Bouton onClick={() => void commencer()}>
            <Mic aria-hidden size={18} /> Je commence à parler
          </Bouton>
        </Carte>
      ) : null}
      {prod.transcription ? (
        <div className="rounded-champ border border-line p-3">
          <p className="mb-1 text-mention font-semibold text-ink-muted">Ce que vous avez dit (transcription automatique)</p>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink" lang={langue}>
            {prod.transcription}
          </p>
        </div>
      ) : null}
      <p className="montant text-petit text-ink-muted">
        Temps de parole : {ecrireMinuteur(dejaParle + (micro.actif ? micro.secondes : 0))} · prévu : environ {ecrireMinuteur(parole)}
      </p>
      {!fini && (prepa === null || prepa <= 0) ? (
        micro.actif ? (
          <Bouton onClick={() => void micro.arreter().then((e) => envoyer(e))}>
            <Square aria-hidden size={18} /> J&apos;ai fini · envoyer ({ecrireMinuteur(micro.secondes)})
          </Bouton>
        ) : (
          <Bouton disabled={envoi || reste <= 5} onClick={() => void commencer()} variante={dejaParle > 0 ? "secondaire" : "principal"}>
            {envoi ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <Mic aria-hidden size={18} />}
            {envoi ? "Mise en texte de votre voix…" : dejaParle > 0 ? "Continuer à parler" : partie?.preparation && dejaParle === 0 && prepa === null ? "Commencer la préparation" : "Commencer à parler"}
          </Bouton>
        )
      ) : null}
      {micro.actif ? <p className="flex items-center gap-2 text-petit text-danger"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" /> Enregistrement en cours…</p> : null}
      <Alerte texte={micro.erreur || message} />
    </div>
  );
}

// ---------------------------------------------------------------- Oral : échange avec l'examinateur

function Bulles({ tours, langue }: { tours: TourOral[]; langue: string }) {
  if (!tours.length) return null;
  return (
    <ol className="flex flex-col gap-2" lang={langue}>
      {tours.map((t, i) => (
        <li key={i} className={cx("max-w-[88%] rounded-carte px-3 py-2 text-[15px] leading-relaxed", t.qui === "candidat" ? "self-end bg-green-100 text-ink" : "self-start border border-line bg-white text-ink")}>
          <span className="mb-0.5 block text-mention font-semibold text-ink-muted" lang="fr">
            {t.qui === "candidat" ? "Vous" : "Examinateur"}
          </span>
          {t.texte}
        </li>
      ))}
    </ol>
  );
}

function TacheDialogue({ passage, tache, partie, langue, surChange }: { passage: Passage; tache: TachePassage; partie: FichePartie | null; langue: string; surChange: Changer }) {
  const micro = useMicro();
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState("");
  const [derniere, setDerniere] = useState<string | null>(null);
  const [prepa, setPrepa] = useState<number | null>(null);
  const [debut, setDebut] = useState<number | null>(null);
  const [maintenant, setMaintenant] = useState(Date.now());
  const [conclu, setConclu] = useState(false);
  const prod = tache.production ?? VIDE;
  const parole = partie?.parole ?? 180;
  const commence = prod.tours.length > 0;
  const fini = prod.etat === "envoye" || prod.etat === "corrige";
  const ecoule = debut !== null ? Math.round((maintenant - debut) / 1000) : (prod.secondes ?? 0);
  const tempsFini = ecoule >= parole;

  useEffect(() => {
    if (!commence || fini) return;
    if (debut === null) setDebut(Date.now() - (prod.secondes ?? 0) * 1000);
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, [commence, fini, debut, prod.secondes]);

  useEffect(() => {
    if (prepa === null || prepa <= 0) return;
    const t = setTimeout(() => setPrepa((p) => (p === null ? null : p - 1)), 1000);
    return () => clearTimeout(t);
  }, [prepa]);

  async function echange(audio: Enregistrement | null, fin = false) {
    setEnvoi(true);
    setMessage("");
    try {
      const { echanger } = await import("@/lib/travel/langues/base");
      const r = await echanger(passage.id, tache.id, audio?.audio ?? null, audio?.secondes ?? 0, fin);
      surChange((avant) => avecProduction(avant, tache.id, { tours: r.tours, secondes: (prod.secondes ?? 0) + (audio?.secondes ?? 0) }));
      if (fin) setConclu(true);
      setDerniere(r.audio);
      if (!(await jouer(r.audio)) && r.audio) setMessage("Touchez « Réécouter l'examinateur » : le téléphone a bloqué la lecture.");
    } catch (err) {
      const { messageLangues, lirePassage } = await import("@/lib/travel/langues/base");
      setMessage(messageLangues(err));
      // La phrase de la personne est gardée par le relais même quand l'IA n'a pas répondu : on relit l'échange.
      const relu = await lirePassage(passage.id).catch(() => null);
      if (relu) surChange(relu);
    } finally {
      setEnvoi(false);
    }
  }

  async function demarrerEchange() {
    if (partie?.preparation && prepa === null) {
      setPrepa(partie.preparation);
      return;
    }
    setPrepa(null);
    setDebut(Date.now());
    await echange(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <Consigne tache={tache} partie={partie} langue={langue} />
      {prepa !== null && prepa > 0 ? (
        <Carte phare className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Timer aria-hidden size={18} className="text-green-700" /> Préparation : <span className="montant">{ecrireMinuteur(prepa)}</span>
          </p>
          <Bouton onClick={() => void demarrerEchange()}>Je suis prêt, commencer l&apos;échange</Bouton>
        </Carte>
      ) : null}
      <Bulles tours={prod.tours} langue={langue} />
      {commence ? (
        <p className="montant text-petit text-ink-muted">
          Temps d&apos;échange : {ecrireMinuteur(Math.min(ecoule, parole))} sur {ecrireMinuteur(parole)}
        </p>
      ) : null}
      {!fini ? (
        !commence ? (
          prepa === null || prepa <= 0 ? (
            <Bouton disabled={envoi} onClick={() => void demarrerEchange()}>
              {envoi ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <Play aria-hidden size={18} />}
              {envoi ? "L'examinateur arrive…" : partie?.preparation ? "Commencer la préparation" : "Commencer l'échange"}
            </Bouton>
          ) : null
        ) : conclu ? (
          <p className="text-petit text-ink-muted">L&apos;échange est terminé. Demandez la correction.</p>
        ) : tempsFini && !micro.actif ? (
          <Bouton disabled={envoi} onClick={() => void echange(null, true)}>
            {envoi ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <Flag aria-hidden size={18} />} Le temps est écoulé : terminer l&apos;échange
          </Bouton>
        ) : micro.actif ? (
          <Bouton onClick={() => void micro.arreter().then((e) => (e ? echange(e) : setMessage("Rien n'a été enregistré. Réessayez.")))}>
            <Send aria-hidden size={18} /> J&apos;ai fini ma phrase ({ecrireMinuteur(micro.secondes)})
          </Bouton>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Bouton disabled={envoi} onClick={() => void micro.demarrer(60, (e) => (e ? void echange(e) : undefined))} className="sm:flex-1">
              {envoi ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <Mic aria-hidden size={18} />}
              {envoi ? "L'examinateur vous répond…" : "Parler"}
            </Bouton>
            {derniere ? (
              <Bouton variante="secondaire" disabled={envoi} onClick={() => void jouer(derniere)} className="sm:flex-1">
                <RotateCcw aria-hidden size={18} /> Réécouter l&apos;examinateur
              </Bouton>
            ) : null}
            <Bouton variante="discret" disabled={envoi} onClick={() => void echange(null, true)}>
              <Flag aria-hidden size={18} /> Terminer l&apos;échange
            </Bouton>
          </div>
        )
      ) : null}
      {micro.actif ? <p className="flex items-center gap-2 text-petit text-danger"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" /> Enregistrement en cours (60 secondes au plus par phrase)…</p> : null}
      <Alerte texte={micro.erreur || message} />
    </div>
  );
}

// ---------------------------------------------------------------- Correction d'une tâche

function lettresGoethe(epreuve: FicheEpreuve | null, partie: number): { nom: string; points: number[] }[] {
  const n = epreuve?.notation;
  return n?.type === "goethe" ? (n.taches.find((t) => t.numero === partie)?.criteres ?? []) : [];
}

function VueCorrection({ correction, epreuve, partie, langue }: { correction: CorrectionTache; epreuve: FicheEpreuve | null; partie: number; langue: string }) {
  const [versionOuverte, setVersionOuverte] = useState(false);
  const notation = epreuve?.notation;
  const grille = lettresGoethe(epreuve, partie);
  const points = notation?.type === "goethe" ? pointsTacheGoethe(grille, correction) : null;
  return (
    <div className="flex flex-col gap-3 rounded-carte border border-line p-4">
      <div className="flex flex-wrap items-center gap-2">
        {notation?.type === "sur20" && typeof correction.note === "number" ? <Badge ton="vert">{correction.note} sur 20</Badge> : null}
        {points ? <Badge ton="vert">{String(points.points).replace(".", ",")} points sur {String(points.sur).replace(".", ",")}</Badge> : null}
        {correction.niveau ? <Badge ton="jaune">{correction.niveau === "A0" ? "A1 non atteint" : `Niveau ${correction.niveau}`}</Badge> : null}
        {typeof correction.mots === "number" && correction.mots > 0 ? <span className="montant text-mention text-ink-muted">{correction.mots} mots</span> : null}
      </div>
      {correction.formulaire?.length ? (
        <ul className="flex flex-col gap-1.5">
          {correction.formulaire.map((f) => (
            <li key={f.champ} className="flex items-start gap-2 text-petit text-ink" lang={langue}>
              {f.juste ? <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" /> : <AlertTriangle aria-hidden size={16} className="mt-0.5 shrink-0 text-danger" />}
              <span>
                <strong>{f.champ}</strong> : {f.reponse || "(vide)"}
                {f.juste ? "" : ` → ${f.attendu}`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {correction.criteres.length ? (
        <div className="flex flex-col gap-2">
          <p className="text-petit font-semibold text-ink">La grille officielle</p>
          {correction.criteres.map((c, i) => {
            const g = grille.find((x) => x.nom === c.nom) ?? grille[i];
            const rang = "ABCDEF".indexOf(String(c.note ?? ""));
            return (
              <div key={`${c.nom}-${i}`} className="rounded-champ border border-line p-3">
                <p className="flex flex-wrap items-center justify-between gap-2 text-petit font-semibold text-ink">
                  <span>{c.nom}</span>
                  <span className="montant text-green-700">
                    {c.note && g && rang >= 0 ? `${c.note} · ${String(g.points[Math.min(rang, g.points.length - 1)]).replace(".", ",")} point${g.points[Math.min(rang, g.points.length - 1)] >= 2 ? "s" : ""}` : c.niveau ? c.niveau : ""}
                  </span>
                </p>
                {c.commentaire ? <p className="mt-1 text-petit leading-relaxed text-ink-muted">{c.commentaire}</p> : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {correction.consigne?.commentaire ? (
        <p className={cx("text-petit leading-relaxed", correction.consigne.respectee ? "text-ink" : "text-danger")}>
          <strong>La consigne : </strong>
          {correction.consigne.commentaire}
        </p>
      ) : null}
      {correction.erreurs?.length ? (
        <div>
          <p className="mb-1 text-petit font-semibold text-ink">Vos erreurs, corrigées</p>
          <ul className="flex flex-col gap-2">
            {correction.erreurs.map((e, i) => (
              <li key={i} className="rounded-champ border border-line p-3 text-petit">
                <p lang={langue}>
                  <span className="text-danger line-through">{e.extrait}</span> → <strong className="text-green-700">{e.correction}</strong>
                </p>
                {e.explication ? <p className="mt-1 text-ink-muted">{e.explication}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {correction.pointsForts?.length ? (
        <div>
          <p className="mb-1 text-petit font-semibold text-ink">Ce qui est réussi</p>
          <ul className="flex flex-col gap-1 pl-5 text-petit text-ink">
            {correction.pointsForts.map((p) => (
              <li key={p} className="list-disc">
                {p}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {correction.aAmeliorer?.length ? (
        <div>
          <p className="mb-1 text-petit font-semibold text-ink">Pour progresser</p>
          <ul className="flex flex-col gap-1 pl-5 text-petit text-ink">
            {correction.aAmeliorer.map((p) => (
              <li key={p} className="list-disc">
                {p}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {correction.versionAmelioree ? (
        <div className="border-t border-line pt-2">
          <button type="button" onClick={() => setVersionOuverte((o) => !o)} className="flex min-h-[40px] items-center gap-2 text-petit font-medium text-green-700" aria-expanded={versionOuverte}>
            <ChevronDown aria-hidden size={16} className={cx("transition-transform", versionOuverte && "rotate-180")} /> {versionOuverte ? "Cacher la version améliorée" : "Voir une version améliorée"}
          </button>
          {versionOuverte ? (
            <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink" lang={langue}>
              {correction.versionAmelioree}
            </p>
          ) : null}
        </div>
      ) : null}
      {correction.par ? <p className="text-mention text-ink-muted">Corrigé par {correction.par}, sur la grille officielle de l&apos;examen.</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------- Note de l'épreuve

function CarteEstimation({ estimation, examen }: { estimation: EstimationProduction; examen: FicheExamen }) {
  return (
    <Carte phare className="flex flex-col gap-2">
      <p className="text-petit text-ink-muted">Estimation de votre résultat</p>
      {estimation.type === "sur20" ? (
        <>
          <p className="montant font-titre text-[24px] font-semibold leading-tight text-ink">environ {estimation.note} sur 20</p>
          <div className="flex flex-wrap gap-2">
            <Badge ton="vert">{estimation.niveau ? `Niveau ${estimation.niveau}` : "A1 non atteint"}</Badge>
            {estimation.nclc ? <Badge ton="vert">{ecrireNclcSimple(estimation.nclc.min, estimation.nclc.plancher, estimation.nclc.plafond)}</Badge> : null}
          </div>
        </>
      ) : estimation.type === "tef" ? (
        <>
          <p className="montant font-titre text-[24px] font-semibold leading-tight text-ink">
            {estimation.niveau ? `entre ${estimation.scoreMin} et ${estimation.scoreMax} sur 699` : "moins de 100 sur 699"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge ton="vert">{estimation.niveau ? `Niveau ${estimation.niveau}` : "A1 non atteint"}</Badge>
            <Badge ton="vert">
              {estimation.nclcMin === estimation.nclcMax ? ecrireNclcSimple(estimation.nclcMin, estimation.plancher, estimation.plafond) : `${ecrireNclcSimple(estimation.nclcMin, estimation.plancher, estimation.plafond)} à ${ecrireNclcSimple(estimation.nclcMax, estimation.plancher, estimation.plafond).replace("NCLC ", "")}`}
            </Badge>
          </div>
        </>
      ) : (
        <>
          <p className="montant font-titre text-[24px] font-semibold leading-tight text-ink">
            {String(estimation.points).replace(".", ",")} points sur {String(estimation.sur).replace(".", ",")}
          </p>
          <p className="text-petit text-ink">
            {estimation.reussi ? `Au-dessus du seuil de réussite du niveau ${estimation.niveau} (${Math.round(estimation.seuil * 100)} %).` : `En dessous du seuil de réussite du niveau ${estimation.niveau} (${Math.round(estimation.seuil * 100)} %).`}
          </p>
        </>
      )}
      {examen.objectif && estimation.type !== "goethe" ? <p className="text-mention text-ink-muted">{examen.objectif.texte}</p> : null}
      <p className="flex items-start gap-2 rounded-champ border border-line p-3 text-mention leading-relaxed text-ink-muted">
        <Info aria-hidden size={14} className="mt-0.5 shrink-0" />
        <span>
          C&apos;est une estimation de Smart TRAVEL, pas un résultat officiel. Chaque tâche est corrigée par une intelligence artificielle gratuite, sur la grille officielle de l&apos;examen ; la note de l&apos;épreuve est calculée à partir de ces corrections.
          {estimation.type === "sur20" && examen.nclc ? " Le niveau NCLC vient de la table officielle du gouvernement canadien." : ""}
          {estimation.type === "tef" ? " Les tranches de score par niveau sont à confirmer ; les niveaux NCLC viennent de la table officielle." : ""}
        </span>
      </p>
    </Carte>
  );
}

/** Change le passage : une valeur, ou une fonction appliquée à sa dernière version (plusieurs corrections en même temps). */
type Changer = (c: Passage | ((avant: Passage) => Passage)) => void;

// ---------------------------------------------------------------- Le passage

function TacheCorrigee({ passage, tache, epreuve, langue, surChange, auto }: { passage: Passage; tache: TachePassage; epreuve: FicheEpreuve | null; langue: string; surChange: Changer; auto: boolean }) {
  const [ouverte, setOuverte] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<{ texte: string; abonnement: boolean } | null>(null);
  const lance = useRef(false);
  const prod = tache.production;
  const contenu = aDuContenu(tache);

  const corriger = useCallback(async () => {
    setEnvoi(true);
    setErreur(null);
    try {
      const { corriger: demander } = await import("@/lib/travel/langues/base");
      const correction = await demander(passage.id, tache.id);
      surChange((avant) => avecProduction(avant, tache.id, { etat: "corrige", correction }));
    } catch (e) {
      const { messageLangues, estLimiteAcces } = await import("@/lib/travel/langues/base");
      setErreur({ texte: messageLangues(e), abonnement: estLimiteAcces(e) });
    } finally {
      setEnvoi(false);
    }
  }, [passage, tache.id, surChange]);

  useEffect(() => {
    if (auto && contenu && !prod?.correction && !lance.current) {
      lance.current = true;
      void corriger();
    }
  }, [auto, contenu, prod?.correction, corriger]);

  return (
    <li className="carte flex flex-col gap-3 rounded-carte p-4">
      <button type="button" className="flex items-center justify-between gap-3 text-left" onClick={() => setOuverte((o) => !o)} aria-expanded={ouverte}>
        <span className="min-w-0">
          <span className="block font-titre text-[16px] font-semibold text-ink">{tache.titre}</span>
          <span className="block truncate text-mention text-ink-muted" lang={langue}>
            {tache.consigne}
          </span>
        </span>
        <ChevronDown aria-hidden size={18} className={cx("shrink-0 text-ink-muted transition-transform", ouverte && "rotate-180")} />
      </button>
      {ouverte ? (
        <>
          {prod?.texte ? (
            <div className="rounded-champ border border-line p-3">
              <p className="mb-1 text-mention font-semibold text-ink-muted">Votre texte</p>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink" lang={langue}>
                {prod.texte}
              </p>
            </div>
          ) : null}
          {prod?.transcription ? (
            <div className="rounded-champ border border-line p-3">
              <p className="mb-1 text-mention font-semibold text-ink-muted">Ce que vous avez dit (transcription automatique)</p>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink" lang={langue}>
                {prod.transcription}
              </p>
            </div>
          ) : null}
          {prod?.tours.length ? <Bulles tours={prod.tours} langue={langue} /> : null}
          {prod?.correction ? (
            <VueCorrection correction={prod.correction} epreuve={epreuve} partie={tache.partie} langue={langue} />
          ) : contenu ? (
            <Bouton disabled={envoi} onClick={() => void corriger()}>
              {envoi ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <CheckCircle2 aria-hidden size={18} />}
              {envoi ? "Correction en cours (jusqu'à une minute)…" : "Corriger cette tâche"}
            </Bouton>
          ) : (
            <p className="text-petit text-ink-muted">Tâche laissée vide : elle compte zéro.</p>
          )}
          {erreur ? <Alerte texte={erreur.texte} abonnement={erreur.abonnement} /> : null}
        </>
      ) : null}
    </li>
  );
}

function BilanProduction({ passage, surChange, auto }: { passage: Passage; surChange: Changer; auto: boolean }) {
  const examen = ficheExamen(passage.examen);
  const epreuve = ficheEpreuve(passage.examen, passage.epreuve);
  const langue = examen?.langue ?? "fr";
  const estimation = examen && epreuve ? estimerProduction(examen, epreuve, passage.taches.map((t) => ({ partie: t.partie, correction: t.production?.correction ?? (aDuContenu(t) ? null : { criteres: [], note: 0, niveau: null }) }))) : null;
  const partiel = passage.taches.length < (epreuve?.questions ?? 0);
  const retour = examen ? `/langues/${adresseExamen(examen.code)}` : "/langues";
  return (
    <div className="flex flex-col gap-4">
      <Link href={retour} className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-medium text-green-700">
        <ArrowLeft aria-hidden size={16} /> {examen?.nom ?? "Tous les tests"}
      </Link>
      <div>
        <p className="text-petit text-ink-muted">
          {NOMS_MODES[passage.mode]} · {epreuve?.nom ?? passage.epreuve}
        </p>
        <h1 className="titre-lueur text-[24px]">Votre correction</h1>
      </div>
      {estimation && examen ? <CarteEstimation estimation={estimation} examen={examen} /> : null}
      {partiel ? <p className="text-petit text-ink-muted">Un entraînement sur une tâche ne donne pas la note de l&apos;épreuve : passez l&apos;examen blanc complet pour obtenir une estimation.</p> : null}
      {epreuve?.production === "oral" ? (
        <p className="flex items-start gap-2 text-mention text-ink-muted">
          <Info aria-hidden size={14} className="mt-0.5 shrink-0" /> À l&apos;oral, seule la transcription automatique de votre voix est corrigée : la prononciation n&apos;est pas jugée ici.
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {passage.taches.map((t) => (
          <TacheCorrigee key={t.id} passage={passage} tache={t} epreuve={epreuve} langue={langue} surChange={surChange} auto={auto} />
        ))}
      </ul>
      <Link href={retour} className="inline-flex min-h-[48px] items-center justify-center rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink transition hover:border-green-600">
        Retour au test
      </Link>
    </div>
  );
}

export function PassageProduction({ passage, surChange }: { passage: Passage; surChange: Changer }) {
  const examen = ficheExamen(passage.examen);
  const epreuve = ficheEpreuve(passage.examen, passage.epreuve);
  const langue = examen?.langue ?? "fr";
  const ecrit = epreuve?.production === "ecrit";
  const examenBlanc = passage.mode === "EXAMEN";
  const [index, setIndex] = useState(0);
  const [brouillons, setBrouillons] = useState<Record<string, Brouillon>>(() =>
    Object.fromEntries(passage.taches.map((t) => [t.id, { texte: t.production?.texte ?? "", formulaire: t.production?.formulaire ?? {} }])),
  );
  const [envoi, setEnvoi] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [message, setMessage] = useState<{ texte: string; abonnement: boolean } | null>(null);
  const [termineIci, setTermineIci] = useState(false);
  const decalage = useRef(new Date(passage.maintenant).getTime() - Date.now());
  const limite = passage.limiteLe ? new Date(passage.limiteLe).getTime() : 0;
  const reste = useCallback(() => Math.max(0, Math.round((limite - (Date.now() + decalage.current)) / 1000)), [limite]);
  const [secondes, setSecondes] = useState(reste);
  const brouillonsRef = useRef(brouillons);
  brouillonsRef.current = brouillons;
  const finEnCours = useRef(false);

  const tache = passage.taches[Math.min(index, passage.taches.length - 1)];
  const partie = tache ? partieDe(epreuve, tache) : null;
  const corrigee = tache?.production?.etat === "corrige";

  const garderTout = useCallback(async () => {
    if (!ecrit) return;
    const { ecrire } = await import("@/lib/travel/langues/base");
    for (const t of passage.taches) {
      const b = brouillonsRef.current[t.id];
      if (!b || t.production?.etat === "corrige" || t.production?.etat === "envoye") continue;
      await ecrire(passage.id, t.id, b.texte, t.formulaire ? b.formulaire : null).catch(() => null);
    }
  }, [ecrit, passage.id, passage.taches]);

  const finir = useCallback(async () => {
    if (finEnCours.current) return;
    finEnCours.current = true;
    setEnvoi(true);
    setMessage(null);
    try {
      await garderTout();
      const { terminer } = await import("@/lib/travel/langues/base");
      const fini = await terminer(passage.id);
      if (!fini) throw new Error("vide");
      setTermineIci(true);
      window.scrollTo({ top: 0 });
      surChange(fini);
    } catch {
      setMessage({ texte: "Pas de connexion. Votre travail est gardé : réessayez dans un instant.", abonnement: false });
      finEnCours.current = false;
    } finally {
      setEnvoi(false);
    }
  }, [garderTout, passage.id, surChange]);

  useEffect(() => {
    if (!examenBlanc || passage.termine) return;
    const horloge = setInterval(() => {
      const r = reste();
      setSecondes(r);
      if (r <= 0) void finir();
    }, 1000);
    return () => clearInterval(horloge);
  }, [examenBlanc, passage.termine, reste, finir]);

  // Correction d'une tâche en entraînement : le texte est gardé, puis envoyé au correcteur.
  async function corrigerTache() {
    if (!tache) return;
    setEnvoi(true);
    setMessage(null);
    try {
      const { ecrire, corriger } = await import("@/lib/travel/langues/base");
      if (ecrit) {
        const b = brouillons[tache.id];
        await ecrire(passage.id, tache.id, b.texte, tache.formulaire ? b.formulaire : null);
      }
      const correction = await corriger(passage.id, tache.id);
      let suite = avecProduction(passage, tache.id, { etat: "corrige", correction });
      if (ecrit) suite = avecProduction(suite, tache.id, { texte: brouillons[tache.id].texte, formulaire: tache.formulaire ? brouillons[tache.id].formulaire : null });
      surChange(suite);
    } catch (e) {
      const { messageLangues, estLimiteAcces } = await import("@/lib/travel/langues/base");
      setMessage({ texte: messageLangues(e), abonnement: estLimiteAcces(e) });
    } finally {
      setEnvoi(false);
    }
  }

  const pret = useMemo(() => {
    if (!tache) return false;
    if (ecrit) {
      const b = brouillons[tache.id];
      return tache.formulaire ? Object.values(b?.formulaire ?? {}).some((v) => v.trim()) : motsCopie(b?.texte ?? "") >= 3;
    }
    return aDuContenu(tache);
  }, [tache, brouillons, ecrit]);

  if (passage.termine) return <BilanProduction passage={passage} surChange={surChange} auto={termineIci || examenBlanc} />;
  if (!tache) return null;

  return (
    <div className="flex flex-col gap-4">
      {examenBlanc ? (
        <div className="verre sticky top-[calc(env(safe-area-inset-top,0px)+56px)] z-20 -mx-4 flex items-center justify-between gap-3 border-b border-line px-4 py-3 lg:top-0">
          <p className="text-petit font-semibold text-ink">{epreuve?.nom ?? passage.epreuve}</p>
          <p role="timer" aria-label="Temps restant" className={cx("montant inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[15px] font-semibold", secondes <= 300 ? "bg-yellow-100 text-ink" : "bg-green-100 text-ink")}>
            <Timer aria-hidden size={16} className={secondes <= 300 ? "text-yellow-500" : "text-green-700"} /> {ecrireMinuteur(secondes)}
          </p>
        </div>
      ) : (
        <Link href={examen ? `/langues/${adresseExamen(examen.code)}` : "/langues"} className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-medium text-green-700">
          <ArrowLeft aria-hidden size={16} /> {examen?.nom ?? "Tous les tests"}
        </Link>
      )}

      <div>
        <p className="text-petit text-ink-muted">
          {NOMS_MODES[passage.mode]} · {epreuve?.nom ?? passage.epreuve}
        </p>
        {epreuve?.consigne && index === 0 ? <p className="mt-1 text-mention leading-relaxed text-ink-muted">{epreuve.consigne}</p> : null}
      </div>

      {passage.taches.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tâches">
          {passage.taches.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              onClick={() => {
                setIndex(i);
                window.scrollTo({ top: 0 });
              }}
              className={cx(
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-petit font-semibold transition-colors",
                i === index ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted hover:border-green-600",
              )}
            >
              {aDuContenu(t) || motsCopie(brouillons[t.id]?.texte ?? "") > 0 ? <Check aria-hidden size={14} className="text-green-700" /> : null}
              {t.titre || `Tâche ${i + 1}`}
            </button>
          ))}
        </div>
      ) : null}

      {ecrit ? (
        <TacheEcrite
          key={tache.id}
          passage={passage}
          tache={tache}
          partie={partie}
          langue={langue}
          brouillon={brouillons[tache.id] ?? { texte: "", formulaire: {} }}
          surBrouillon={(b) => setBrouillons((avant) => ({ ...avant, [tache.id]: b }))}
          bloque={envoi || corrigee || tache.production?.etat === "envoye"}
        />
      ) : partie?.mode === "dialogue" || tache.dialogue ? (
        <TacheDialogue key={tache.id} passage={passage} tache={tache} partie={partie} langue={langue} surChange={surChange} />
      ) : (
        <TacheOrale key={tache.id} passage={passage} tache={tache} partie={partie} langue={langue} surChange={surChange} />
      )}

      {!examenBlanc && tache.production?.correction ? <VueCorrection correction={tache.production.correction} epreuve={epreuve} partie={tache.partie} langue={langue} /> : null}

      {message ? <Alerte texte={message.texte} abonnement={message.abonnement} /> : null}

      {examenBlanc ? (
        <div className="flex flex-col gap-2">
          {index < passage.taches.length - 1 ? (
            <Bouton disabled={envoi} onClick={() => { setIndex(index + 1); window.scrollTo({ top: 0 }); }}>
              Tâche suivante
            </Bouton>
          ) : null}
          {confirmer ? (
            <Carte phare className="flex flex-col gap-3" role="alertdialog" aria-label="Terminer l'épreuve">
              <p className="font-semibold text-ink">Terminer l&apos;épreuve et la faire corriger ?</p>
              <p className="text-petit text-ink-muted">
                Après la fin, vos {ecrit ? "textes" : "réponses"} ne peuvent plus changer. Chaque tâche est ensuite corrigée sur la grille officielle (une minute environ par tâche).
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Bouton disabled={envoi} onClick={() => void finir()} className="sm:flex-1">
                  {envoi ? "Un instant" : "Terminer et corriger"}
                </Bouton>
                <Bouton variante="secondaire" disabled={envoi} onClick={() => setConfirmer(false)} className="sm:flex-1">
                  Continuer
                </Bouton>
              </div>
            </Carte>
          ) : (
            <Bouton variante={index < passage.taches.length - 1 ? "discret" : "principal"} disabled={envoi} onClick={() => setConfirmer(true)}>
              <Flag aria-hidden size={18} /> Terminer l&apos;épreuve
            </Bouton>
          )}
        </div>
      ) : corrigee ? (
        <Bouton disabled={envoi} onClick={() => void finir()}>
          {envoi ? "Un instant" : "Voir mon bilan"}
        </Bouton>
      ) : (
        <Bouton disabled={envoi || !pret} onClick={() => void corrigerTache()}>
          {envoi ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <CheckCircle2 aria-hidden size={18} />}
          {envoi ? "Correction en cours (jusqu'à une minute)…" : "Envoyer à la correction"}
        </Bouton>
      )}
    </div>
  );
}
