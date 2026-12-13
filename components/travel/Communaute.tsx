"use client";

// Inviter à rejoindre le groupe WhatsApp de Smart TRAVEL et à installer l'appli (Frank, 13/12/2026).
// • CarteCommunaute : une carte dans l'accueil et le profil, avec ce qui reste à faire (groupe, appli) ;
// • BandeauCommunaute : un petit bandeau discret en bas de l'écran, une fois par écran au plus, jamais bloquant ;
//   refermé, il revient 3 jours plus tard. Rien ne s'affiche quand tout est fait.
// Le lien du groupe vient de la base (Admin → Réglages, celui du pays visé d'abord) ; à défaut, le groupe général.

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Download, MessageCircle, Share, Smartphone, SquarePlus, UsersRound, X } from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { Feuille } from "@/components/ui/Feuille";
import { CLE_GROUPE_REJOINT, aProposer, dejaInstallee, estIphone, groupeDejaRejoint, installationDirecte, installerMaintenant } from "./ProposerInstallation";
import { useSession } from "./Session";

export const GROUPE_PAR_DEFAUT = "https://chat.whatsapp.com/F5spSkMXatC1YiwuCJWavD";

const CLE_BANDEAU = "smart-travel:bandeau-communaute";
const RETOUR_MS = 3 * 24 * 3600 * 1000;

let lienGarde: { pays: string; lien: string } | null = null;

type Communaute = {
  pret: boolean;
  lien: string;
  rejoint: boolean;
  installee: boolean;
  /** À appeler au clic sur « Rejoindre le groupe » (le lien s'ouvre lui-même). */
  noterRejoint: () => void;
  /** Installe d'un bouton (Android) ou ouvre les gestes à faire (iPhone, autres). */
  installer: () => Promise<void>;
  aide: boolean;
  fermerAide: () => void;
};

function useCommunaute(): Communaute {
  const s = useSession();
  const pays = s.reponses.destination ?? "";
  const [pret, setPret] = useState(false);
  const [lien, setLien] = useState(lienGarde?.pays === pays ? lienGarde.lien : GROUPE_PAR_DEFAUT);
  const [rejointIci, setRejointIci] = useState(false);
  const [installee, setInstallee] = useState(false);
  const [aide, setAide] = useState(false);

  useEffect(() => {
    setRejointIci(groupeDejaRejoint());
    setInstallee(dejaInstallee());
    setPret(true);
    const surInstallee = () => setInstallee(true);
    window.addEventListener("appinstalled", surInstallee);
    return () => window.removeEventListener("appinstalled", surInstallee);
  }, []);

  useEffect(() => {
    if (lienGarde?.pays === pays) return;
    let vivant = true;
    void import("@/lib/travel/tunnel")
      .then(({ lireGroupeTunnel }) => lireGroupeTunnel(pays || null))
      .then((l) => {
        const choisi = l ?? GROUPE_PAR_DEFAUT;
        lienGarde = { pays, lien: choisi };
        if (vivant) setLien(choisi);
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [pays]);

  const noterRejoint = useCallback(() => {
    try {
      window.localStorage.setItem(CLE_GROUPE_REJOINT, "1");
    } catch {
      // stockage indisponible : on le saura à la prochaine visite par le compte
    }
    setRejointIci(true);
  }, []);

  const installer = useCallback(async () => {
    if (installationDirecte()) {
      if (await installerMaintenant()) setInstallee(true);
      return;
    }
    setAide(true);
  }, []);

  return { pret, lien, rejoint: rejointIci || s.groupeRejoint, installee, noterRejoint, installer, aide, fermerAide: () => setAide(false) };
}

/** Les gestes pour installer quand le téléphone ne propose pas de bouton (iPhone, navigateurs sans installation directe). */
function AideInstallation({ ouverte, surFermeture }: { ouverte: boolean; surFermeture: () => void }) {
  const [iphone, setIphone] = useState(false);
  useEffect(() => setIphone(estIphone()), []);
  return (
    <Feuille ouverte={ouverte} surFermeture={surFermeture} titre="Installer Smart TRAVEL" description="Elle s'ouvre ensuite d'un geste depuis l'écran de votre téléphone, comme une vraie application.">
      {iphone ? (
        <ol className="flex flex-col gap-3 pb-2">
          {[
            <>Touchez <Share size={18} className="mx-0.5 inline -translate-y-0.5" aria-label="Partager" /> en bas de l&apos;écran (Safari).</>,
            <>Choisissez <SquarePlus size={18} className="mx-0.5 inline -translate-y-0.5" aria-hidden /> « Sur l&apos;écran d&apos;accueil ».</>,
            <>Touchez « Ajouter ».</>,
          ].map((texte, i) => (
            <li key={i} className="flex items-center gap-3 text-[15px] text-ink">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 font-titre font-bold text-green-700">{i + 1}</span>
              <span>{texte}</span>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="flex flex-col gap-3 pb-2">
          {["Ouvrez le menu du navigateur (⋮ en haut à droite, ou ⋯).", "Touchez « Installer l'application » ou « Ajouter à l'écran d'accueil ».", "Confirmez : l'icône Smart TRAVEL apparaît sur votre écran."].map((texte, i) => (
            <li key={texte} className="flex items-center gap-3 text-[15px] text-ink">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 font-titre font-bold text-green-700">{i + 1}</span>
              <span>{texte}</span>
            </li>
          ))}
        </ol>
      )}
    </Feuille>
  );
}

/** Carte de l'accueil et du profil : ce qui reste à faire pour ne rien manquer. */
export function CarteCommunaute() {
  const c = useCommunaute();
  if (!c.pret || (c.rejoint && c.installee)) return null;
  return (
    <Carte className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <UsersRound aria-hidden size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] text-ink">Ne manquez rien de Smart TRAVEL</h2>
          <p className="text-petit text-ink-muted">Les nouvelles offres, les bourses et les conseils arrivent d&apos;abord dans le groupe WhatsApp. L&apos;appli s&apos;ouvre d&apos;un geste, même avec une petite connexion.</p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {!c.rejoint ? (
          <a href={c.lien} target="_blank" rel="noopener noreferrer" onClick={c.noterRejoint} className="bouton-whatsapp inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
            <MessageCircle aria-hidden size={18} /> Rejoindre le groupe WhatsApp
          </a>
        ) : null}
        {!c.installee ? (
          <button type="button" onClick={() => void c.installer()} className={cx("inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold", c.rejoint ? "bouton-vert" : "border border-line bg-white text-ink hover:border-green-600")}>
            <Download aria-hidden size={18} /> Installer l&apos;application
          </button>
        ) : null}
      </div>
      <AideInstallation ouverte={c.aide} surFermeture={c.fermerAide} />
    </Carte>
  );
}

/** Écrans où la carte est déjà affichée (pas de bandeau en double), et écrans de paiement (rien ne doit gêner). */
const SANS_BANDEAU = [/^\/accueil/, /^\/profil/, /^\/abonnement/];

/** Petit bandeau en bas de l'écran : une seule invitation à la fois, refermable, de retour 3 jours plus tard. */
export function BandeauCommunaute() {
  const c = useCommunaute();
  const chemin = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
    if (!c.pret || (c.rejoint && c.installee) || SANS_BANDEAU.some((r) => r.test(chemin))) return;
    let ferme = 0;
    try {
      ferme = Number(window.localStorage.getItem(CLE_BANDEAU)) || 0;
    } catch {
      // stockage indisponible : le bandeau peut revenir
    }
    if (Date.now() - ferme < RETOUR_MS) return;
    // Laisse l'écran s'afficher d'abord ; si la grande fenêtre « Installez » va s'ouvrir, on ne double pas.
    const t = window.setTimeout(() => {
      if (!(c.rejoint && aProposer())) setVisible(true);
    }, 4000);
    return () => window.clearTimeout(t);
  }, [chemin, c.pret, c.rejoint, c.installee]);

  const fermer = () => {
    try {
      window.localStorage.setItem(CLE_BANDEAU, String(Date.now()));
    } catch {
      // le bandeau reviendra à la prochaine visite
    }
    setVisible(false);
  };

  if (!visible) return <AideInstallation ouverte={c.aide} surFermeture={c.fermerAide} />;
  const groupe = !c.rejoint;
  return (
    <>
      <div role="region" aria-label="Invitation" className="bandeau-communaute fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+86px)] z-30 mx-auto max-w-[560px] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[400px]">
        <div className="verre flex items-center gap-3 rounded-[20px] border border-line p-2.5 pl-3 shadow-carte">
          <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", groupe ? "pastille-whatsapp" : "bg-green-100 text-green-700")}>
            {groupe ? <MessageCircle aria-hidden size={19} /> : <Smartphone aria-hidden size={19} />}
          </span>
          <p className="min-w-0 flex-1 text-petit leading-snug text-ink">{groupe ? "Offres et bourses arrivent d'abord sur WhatsApp." : "Gardez Smart TRAVEL sur votre écran."}</p>
          {groupe ? (
            <a
              href={c.lien}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                c.noterRejoint();
                setVisible(false);
              }}
              className="bouton-whatsapp inline-flex min-h-[48px] shrink-0 items-center rounded-full px-4 text-petit font-semibold"
            >
              Rejoindre
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                void c.installer();
                setVisible(false);
              }}
              className="bouton-vert inline-flex min-h-[48px] shrink-0 items-center rounded-full px-4 text-petit font-semibold"
            >
              Installer
            </button>
          )}
          <button type="button" onClick={fermer} aria-label="Fermer l'invitation" className="flex h-12 w-10 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink">
            <X aria-hidden size={18} />
          </button>
        </div>
      </div>
      <AideInstallation ouverte={c.aide} surFermeture={c.fermerAide} />
    </>
  );
}
