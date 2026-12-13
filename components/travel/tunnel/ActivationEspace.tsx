"use client";

// Juste après l'inscription par le numéro (Frank, 01/12/2026, « exactement comme pour l'atelier ») :
// 13/12/2026 (Frank) : « Attention, ton inscription n'est pas encore terminée » + gros bouton « Valider mon inscription » vers le groupe.
// « Attention : votre espace voyage n'est pas encore activé. Dernière étape : rejoignez le groupe WhatsApp. »
// Tant que la personne n'a pas touché le bouton du groupe, l'espace reste fermé (la Garde montre cette page).
// Comme l'atelier Smart Gain, c'est le geste « rejoindre le groupe » qui active (personne ne peut voir qui
// est vraiment entré dans le groupe) : il range la date dans le compte et ouvre l'accès offert.
// Les comptes d'avant le 01/12 n'ont pas le drapeau : ils ne voient jamais cette page.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, MessageCircle } from "lucide-react";
import { Carte } from "@/components/ui/base";
import { Logo, NOM } from "@/components/travel/Coque";
import { useSession } from "@/components/travel/Session";
import { activerEspace } from "@/lib/travel/entree";
import { lireGroupeTunnel, lireSuite, ouvrirCadeau } from "@/lib/travel/tunnel";

export function ActivationEspace() {
  const s = useSession();
  const routeur = useRouter();
  const [lien, setLien] = useState<string | null | undefined>(undefined);
  const [active, setActive] = useState(false);
  const prenom = (s.nomCompte || s.nom || "").split(" ")[0];

  // Pas de compte : retour à l'inscription.
  useEffect(() => {
    if (s.pret && s.compteVerifie && !s.userId) routeur.replace("/inscription");
  }, [s.pret, s.compteVerifie, s.userId, routeur]);

  // Le lien du groupe est lu d'avance : le bouton l'ouvre directement (sinon le téléphone bloque la fenêtre).
  useEffect(() => {
    if (!s.userId) return;
    let vivant = true;
    void lireGroupeTunnel(null).then((l) => {
      if (vivant) setLien(l);
    });
    return () => {
      vivant = false;
    };
  }, [s.userId, s.reponses.destination]);

  // 13/12/2026 : toujours dans l'espace (sans profil, la Garde demande seulement le projet et le pays).
  const suite = () => lireSuite() ?? "/accueil";

  function activer() {
    setActive(true);
    // En arrière-plan : la date d'activation dans le compte, puis l'accès offert.
    void activerEspace()
      .catch(() => undefined)
      .then(() => ouvrirCadeau())
      .catch(() => undefined);
  }

  // Groupe pas encore réglé dans l'admin : on n'enferme personne, l'espace s'active tout de suite.
  useEffect(() => {
    if (lien === null && s.userId && !active) activer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lien, s.userId]);

  if (!s.pret || !s.compteVerifie || !s.userId || lien === undefined) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy>
        <Logo taille={56} />
      </div>
    );
  }

  if (active || !s.groupeEnAttente) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10 text-center">
        <div className="flex flex-col items-center gap-3">
          <Logo taille={56} />
          <p className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-petit font-semibold text-green-700">
            <Check aria-hidden size={16} /> Espace voyage activé
          </p>
        </div>
        <Carte phare className="flex flex-col gap-4 p-5">
          <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">{prenom ? `Bravo ${prenom} !` : "Bravo !"} Votre espace voyage est activé</h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">Feuille de route, conseiller, guides, emploi, langues : tout vous attend.</p>
          <button
            type="button"
            onClick={() => routeur.push(suite())}
            className="bouton-vert inline-flex min-h-[58px] items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold"
          >
            Entrer dans mon espace <ArrowRight aria-hidden size={20} />
          </button>
          {lien ? (
            <a href={lien} target="_blank" rel="noopener noreferrer" className="text-petit font-medium text-green-700 underline">
              Rouvrir le groupe WhatsApp {NOM}
            </a>
          ) : null}
        </Carte>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10 text-center">
      <div className="flex flex-col items-center gap-4">
        <Logo taille={56} />
        <p className="inline-flex animate-pulse items-center gap-2 rounded-full bg-danger px-6 py-3 text-[20px] font-black uppercase tracking-wide text-on-danger shadow-[0_0_32px_rgba(239,68,68,0.45)]">
          Attention{prenom ? ` ${prenom}` : ""}
        </p>
        <h1 className="font-titre text-[28px] font-bold leading-tight text-ink">Votre inscription n&apos;est pas encore terminée</h1>
        <p className="text-[16px] leading-relaxed text-ink-muted">
          Dernière étape : touchez le bouton vert et rejoignez le groupe WhatsApp {NOM} pour <strong className="text-ink">valider votre inscription</strong> et ouvrir votre espace voyage.
        </p>
      </div>
      <style>{`@keyframes valider-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}.cta-valider{animation:valider-pulse 1.8s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.cta-valider{animation:none}}`}</style>
      <a
        href={lien ?? "#"}
        target="_blank"
        rel="noopener noreferrer"
        onClick={activer}
        className="cta-valider flex min-h-[80px] flex-col items-center justify-center rounded-champ bg-[#25d366] px-5 py-4 text-center text-[20px] font-black uppercase leading-tight text-white shadow-[0_6px_0_#128c7e] transition hover:brightness-105"
      >
        <span className="inline-flex items-center gap-2">
          <MessageCircle aria-hidden size={24} /> Valider mon inscription
        </span>
        <span className="mt-1 block text-[13px] font-bold normal-case opacity-90">en rejoignant le groupe WhatsApp</span>
      </a>
      <p className="text-petit text-ink-muted">C&apos;est dans le groupe que vous recevez les offres, les conseils et les nouveautés. C&apos;est vous qui rejoignez : personne ne vous y ajoute de force.</p>
    </main>
  );
}
