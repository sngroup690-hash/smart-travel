"use client";

// Dernière étape du tunnel (demande de Frank, 16/11/2026) : rejoindre le groupe WhatsApp de Smart TRAVEL.
// Le lien posé dans le groupe (/cadeau) ouvre l'accès gratuit de la période. Si le lien du groupe n'est pas
// encore réglé dans l'admin, l'accès a démarré tout seul : on ouvre directement l'espace.
// Depuis le 17/11/2026 : le groupe est RÉSERVÉ AUX INSCRITS. Sans compte, la page montre l'inscription ; sans
// numéro WhatsApp, elle le demande. La base ne donne le lien du groupe qu'à un compte qui a un numéro.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Lock, MessageCircle } from "lucide-react";
import { Bouton, Carte } from "@/components/ui/base";
import { Logo, NOM } from "@/components/travel/Coque";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { ChampsContact, lireSaisie, saisieDepuis, type SaisieContact } from "@/components/travel/FicheContact";
import { useSession } from "@/components/travel/Session";
import { NUMERO_INTERNATIONAL } from "@/lib/travel/contact";
import { lireGroupeTunnel } from "@/lib/travel/tunnel";
import { CLE_GROUPE_REJOINT } from "@/components/travel/ProposerInstallation";

/** Compte ouvert mais sans numéro WhatsApp : on le demande avant de montrer le groupe. */
function NumeroManquant() {
  const s = useSession();
  const [saisie, setSaisie] = useState<SaisieContact>(() => saisieDepuis(s.nom || s.nomCompte, "", s.reponses.paysDepart));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const lu = lireSaisie(saisie);
    if (lu.erreur !== null) return setErreur(lu.erreur);
    setEnCours(true);
    setErreur("");
    try {
      // Le numéro va dans le compte (lu par la base pour ouvrir le groupe) et dans le profil s'il existe déjà.
      const { supabase } = await import("@/lib/supabase");
      const base = await supabase();
      const { error } = await base.auth.updateUser({ data: { nom: lu.nom, telephone: lu.telephone } });
      if (error) throw error;
      if (s.profilEnLigne) await s.enregistrerContact(lu.nom, lu.telephone);
    } catch {
      setErreur("Votre numéro n'a pas pu être enregistré. Réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Carte phare className="flex flex-col gap-4 p-5">
      <div className="text-center">
        <h1 className="font-titre text-[22px] font-bold leading-tight text-ink">Votre numéro WhatsApp</h1>
        <p className="mt-1 text-petit text-ink-muted">Le groupe est réservé aux inscrits. Indiquez le numéro avec lequel vous allez le rejoindre.</p>
      </div>
      <form onSubmit={envoyer} noValidate className="flex flex-col gap-4 text-left">
        <ChampsContact
          valeur={saisie}
          surChangement={(v) => {
            setSaisie(v);
            setErreur("");
          }}
          prefixe="groupe"
        />
        {erreur ? (
          <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
            {erreur}
          </p>
        ) : null}
        <Bouton type="submit" disabled={enCours} className="min-h-[52px] w-full text-[16px]">
          {enCours ? "Un instant" : "Continuer vers le groupe"}
        </Bouton>
      </form>
    </Carte>
  );
}

export function EtapeGroupe() {
  const s = useSession();
  const [lien, setLien] = useState<string | null | undefined>(undefined);
  const [touche, setTouche] = useState(false);
  // Relit le lien une fois l'inscription terminée ici même (le numéro vient d'être rangé dans le compte).
  const [tour, setTour] = useState(0);
  const prenom = (s.nomCompte || s.nom || "").split(" ")[0];
  const numero = s.telephone || s.telephoneCompte;
  const numeroConnu = NUMERO_INTERNATIONAL.test(numero);

  useEffect(() => {
    if (!s.userId || !numeroConnu) return;
    let vivant = true;
    void lireGroupeTunnel(s.reponses.destination).then((l) => {
      if (vivant) setLien(l);
    });
    return () => {
      vivant = false;
    };
  }, [s.reponses.destination, s.userId, numeroConnu, tour]);

  // Pas encore inscrit : l'inscription d'abord, le groupe ensuite (sur cette même page).
  if (s.pret && s.compteVerifie && !s.userId) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <Logo taille={56} />
          <p className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-petit font-semibold text-green-700">
            <Lock aria-hidden size={15} /> Groupe réservé aux inscrits
          </p>
          <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">Inscrivez-vous pour rejoindre le groupe WhatsApp {NOM}</h1>
          <p className="text-petit text-ink-muted">Votre nom et votre numéro WhatsApp. Le lien du groupe s&apos;affiche juste après.</p>
        </div>
        <Carte>
          <EntreeRapide bouton="M'inscrire et rejoindre le groupe" surEntree={() => {
              setLien(undefined);
              setTour((n) => n + 1);
            }}
          />
        </Carte>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo taille={56} />
        {s.userId ? (
          <p className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-petit font-semibold text-green-700">
            <Check aria-hidden size={16} /> {prenom ? `${prenom}, votre espace est prêt` : "Votre espace est prêt"}
          </p>
        ) : null}
      </div>

      {s.userId && !numeroConnu ? (
        <NumeroManquant />
      ) : lien === undefined ? (
        <Carte className="h-[220px] animate-pulse" aria-busy />
      ) : lien ? (
        <Carte phare className="flex flex-col gap-4 p-5 text-center">
          <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">Dernière étape : rejoignez le groupe WhatsApp {NOM}</h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">
            C&apos;est dans le groupe que vous attend <strong className="text-ink">votre accès complet à la plateforme</strong>. On y échange aussi entre personnes qui préparent leur départ.
          </p>
          <a
            href={lien}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => { setTouche(true); try { window.localStorage.setItem(CLE_GROUPE_REJOINT, "1"); } catch { /* stockage indisponible */ } }}
            className="bouton-vert inline-flex min-h-[58px] items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold"
          >
            <MessageCircle aria-hidden size={22} /> Rejoindre le groupe WhatsApp
          </a>
          <p className="text-petit text-ink-muted">Dans le groupe, touchez le lien de la description : votre accès s&apos;ouvre tout de suite.</p>
          {touche ? (
            <Link href="/accueil" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line px-5 text-[15px] font-semibold text-ink">
              J&apos;ai rejoint le groupe <ArrowRight aria-hidden size={18} />
            </Link>
          ) : null}
        </Carte>
      ) : (
        <Carte phare className="flex flex-col gap-4 p-5 text-center">
          <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">Bienvenue dans {NOM}</h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">Cinq questions sur votre projet, et votre feuille de route est prête.</p>
          <Link href="/accueil" className="bouton-vert inline-flex min-h-[56px] items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold">
            Ouvrir mon espace <ArrowRight aria-hidden size={20} />
          </Link>
        </Carte>
      )}

      {lien ? (
        <Link href="/accueil" className="text-center text-petit font-medium text-ink-muted underline">
          Continuer vers mon espace
        </Link>
      ) : null}
    </main>
  );
}
