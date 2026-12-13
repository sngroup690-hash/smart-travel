"use client";
// Smart TRAVEL — proposer d'installer l'appli (09/12/2026, Frank : « quand la personne revient sur la plateforme après avoir rejoint le
// groupe, on lui propose directement d'installer l'application »).
// Quand : la personne a touché « Rejoindre le groupe » (lib/entree.ts, noterGroupeRejoint) et revient sur le site, soit
// en revenant à l'onglet, soit à sa visite suivante. Jamais si l'appli est déjà installée (ouverte en plein écran).
// Comment : sur Android (Chrome), le vrai bouton « Installer » du téléphone ; sur iPhone, les 3 gestes de Safari
// (Apple ne permet pas d'installer d'un seul bouton) ; ailleurs, la page /installer.
// « Plus tard » : on ne redemande pas avant 3 jours.
import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
// le geste « Rejoindre le groupe » est noté par components/travel/tunnel/EtapeGroupe.tsx
export const CLE_GROUPE_REJOINT = "smart-travel:groupe-rejoint";
export const groupeDejaRejoint = () => { try { return window.localStorage.getItem(CLE_GROUPE_REJOINT) === "1"; } catch { return false; } };

const CLE_PLUS_TARD = "smart-travel:installer-plus-tard";
const CLE_INSTALLEE = "smart-travel:installee";
const ATTENTE_MS = 3 * 24 * 3600 * 1000;

type EvenementInstallation = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// L'évènement du navigateur arrive tôt, parfois avant que le composant soit affiché : on le garde ici.
let evenementGarde: EvenementInstallation | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    evenementGarde = e as EvenementInstallation;
  });
  window.addEventListener("appinstalled", () => {
    try { window.localStorage.setItem(CLE_INSTALLEE, "1"); } catch { /* stockage indisponible */ }
  });
}

const lire = (cle: string) => { try { return window.localStorage.getItem(cle); } catch { return null; } };
const ecrire = (cle: string, v: string) => { try { window.localStorage.setItem(cle, v); } catch { /* stockage indisponible */ } };

export function dejaInstallee(): boolean {
  if (lire(CLE_INSTALLEE) === "1") return true;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function aProposer(): boolean {
  if (!groupeDejaRejoint() || dejaInstallee()) return false;
  const plusTard = Number(lire(CLE_PLUS_TARD)) || 0;
  return Date.now() - plusTard > ATTENTE_MS;
}

/** Vrai quand le téléphone sait installer l'appli d'un seul bouton (Chrome sur Android). */
export const installationDirecte = (): boolean => Boolean(evenementGarde);

/** Ouvre la vraie fenêtre « Installer » du téléphone. Rend vrai si la personne a accepté. */
export async function installerMaintenant(): Promise<boolean> {
  const e = evenementGarde;
  if (!e) return false;
  await e.prompt();
  const choix = await e.userChoice.catch(() => ({ outcome: "dismissed" as const }));
  evenementGarde = null;
  if (choix.outcome === "accepted") ecrire(CLE_INSTALLEE, "1");
  return choix.outcome === "accepted";
}

export const estIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export default function ProposerInstallation() {
  const [ouvert, setOuvert] = useState(false);
  const [iphone, setIphone] = useState(false);
  const [android, setAndroid] = useState(false);

  useEffect(() => {
    setIphone(estIphone());
    const verifier = () => {
      if (document.visibilityState !== "visible" || !aProposer()) return;
      setAndroid(Boolean(evenementGarde));
      setOuvert(true);
    };
    // à la visite suivante : un court délai, le temps que la page s'affiche
    const t = window.setTimeout(verifier, 1500);
    // au retour sur l'onglet, après être allé dans WhatsApp
    document.addEventListener("visibilitychange", verifier);
    const quandPret = () => setAndroid(true);
    window.addEventListener("beforeinstallprompt", quandPret);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", verifier);
      window.removeEventListener("beforeinstallprompt", quandPret);
    };
  }, []);

  if (!ouvert) return null;

  const plusTard = () => {
    ecrire(CLE_PLUS_TARD, String(Date.now()));
    setOuvert(false);
  };
  const installer = async () => {
    const e = evenementGarde;
    if (!e) return;
    await e.prompt();
    const choix = await e.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    evenementGarde = null;
    if (choix.outcome === "accepted") ecrire(CLE_INSTALLEE, "1");
    else ecrire(CLE_PLUS_TARD, String(Date.now()));
    setOuvert(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titre-installer">
      <div className="w-full max-w-md rounded-[1.75rem] bg-white p-6 shadow-carte">
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green text-white">
            <Download size={24} aria-hidden />
          </span>
          <button type="button" onClick={plusTard} aria-label="Fermer" className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
            <X size={20} aria-hidden />
          </button>
        </div>
        <h2 id="titre-installer" className="mt-4 font-titre text-[24px] font-bold leading-tight text-ink">Installez Smart TRAVEL sur votre téléphone</h2>
        <p className="mt-2 leading-relaxed text-ink-muted">Elle s&apos;ouvre en un geste depuis votre écran d&apos;accueil, comme une vraie application, et votre feuille de route reste lisible sans internet.</p>

        {android ? (
          <button type="button" onClick={installer} className="bouton-vert mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-champ text-[17px] font-semibold">
            <Download size={20} aria-hidden /> Installer l&apos;application
          </button>
        ) : iphone ? (
          <ol className="mt-5 space-y-3">
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg font-titre font-bold">1</span>
              <span>Touchez <Share size={18} className="mx-0.5 inline -translate-y-0.5" aria-label="Partager" /> en bas de l&apos;écran.</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg font-titre font-bold">2</span>
              <span>Choisissez <SquarePlus size={18} className="mx-0.5 inline -translate-y-0.5" aria-hidden /> « Sur l&apos;écran d&apos;accueil ».</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg font-titre font-bold">3</span>
              <span>Touchez « Ajouter ».</span>
            </li>
          </ol>
        ) : (
          <p className="mt-5 rounded-champ bg-bg p-4 text-[15px] leading-relaxed text-ink">
            Ouvrez le menu de votre navigateur (⋮ ou ⋯), puis touchez « Installer l&apos;application » ou « Ajouter à l&apos;écran d&apos;accueil ».
          </p>
        )}
        <button type="button" onClick={plusTard} className="mx-auto mt-3 flex min-h-11 items-center px-4 text-sm font-semibold text-ink-muted underline underline-offset-4">
          Plus tard
        </button>
      </div>
    </div>
  );
}
