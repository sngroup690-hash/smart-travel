"use client";

// Le lien du groupe WhatsApp (tunnel du 16/11/2026). Pas connecté : nom + e-mail d'abord.
// Connecté : l'accès gratuit de la période s'ouvre (une seule fois par compte) et on l'annonce clairement.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Briefcase, Gift, Languages, ListChecks, MessageSquare } from "lucide-react";
import { Bouton, Carte } from "@/components/ui/base";
import { Logo, NOM } from "@/components/travel/Coque";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { useSession } from "@/components/travel/Session";
import { messageErreur } from "@/lib/supabase";
import { cleAnnonce, joursAvant, ouvrirCadeau, type Cadeau } from "@/lib/travel/tunnel";

const OUVERT = [
  { Icone: ListChecks, texte: "Toute votre feuille de route, étape par étape" },
  { Icone: MessageSquare, texte: "Le conseiller, pour vos questions" },
  { Icone: BookOpen, texte: "Le guide de chaque destination" },
  { Icone: Briefcase, texte: "Les offres d'emploi et votre CV" },
  { Icone: Languages, texte: "Les langues : entraînement et examens blancs" },
];

export function PageCadeau() {
  const s = useSession();
  const [cadeau, setCadeau] = useState<Cadeau | null>(null);
  const [erreur, setErreur] = useState("");

  const ouvrir = useCallback(async () => {
    setErreur("");
    try {
      const c = await ouvrirCadeau();
      setCadeau(c);
      try {
        if (s.userId) window.localStorage.setItem(cleAnnonce(s.userId), "1");
      } catch {
        /* stockage indisponible */
      }
    } catch (e) {
      setErreur(messageErreur(e));
    }
  }, [s.userId]);

  useEffect(() => {
    if (s.pret && s.userId && !cadeau) void ouvrir();
  }, [s.pret, s.userId, cadeau, ouvrir]);

  const prenom = (s.nom || s.nomCompte || "").split(" ")[0];
  const restants = cadeau ? (cadeau.essaiFin ? joursAvant(cadeau.essaiFin) : cadeau.jours) : 0;
  // Entrée avec rechargement complet : l'espace relit l'accès qui vient de s'ouvrir.
  const entrer = () => window.location.assign(cadeau && !cadeau.profil ? "/bienvenue" : "/accueil");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10">
      <div className="flex justify-center">
        <Logo taille={56} />
      </div>

      {!s.pret ? (
        <Carte className="h-[260px] animate-pulse" aria-busy />
      ) : !s.userId ? (
        <Carte phare className="flex flex-col gap-4 p-5">
          <div className="text-center">
            <h1 className="font-titre text-[24px] font-bold leading-tight text-ink">Votre accès {NOM} vous attend</h1>
            <p className="mt-1 text-petit text-ink-muted">Votre nom et votre numéro WhatsApp, et il s&apos;ouvre tout de suite.</p>
          </div>
          <EntreeRapide surEntree={() => undefined} bouton="Ouvrir mon accès" />
        </Carte>
      ) : erreur ? (
        <Carte className="flex flex-col gap-3 p-5 text-center">
          <p role="alert" className="text-[15px] text-ink">{erreur}</p>
          <Bouton onClick={() => void ouvrir()}>Réessayer</Bouton>
        </Carte>
      ) : !cadeau ? (
        <Carte className="h-[260px] animate-pulse" aria-busy />
      ) : restants > 0 ? (
        <Carte phare className="flex flex-col gap-4 p-5">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-yellow-100 text-yellow-500">
              <Gift aria-hidden size={28} />
            </span>
            <h1 className="font-titre text-[26px] font-bold leading-tight text-ink">
              {prenom ? `${prenom}, c'est` : "C'est"} gratuit pour vous pendant <span className="montant whitespace-nowrap text-green-700">{cadeau.nouveau ? cadeau.jours : restants} jours</span>
            </h1>
            <p className="text-[15px] text-ink-muted">{cadeau.nouveau ? "Tout est ouvert, dès maintenant :" : `Votre accès est ouvert : encore ${restants} ${restants > 1 ? "jours" : "jour"}.`}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {OUVERT.map(({ Icone, texte }) => (
              <li key={texte} className="flex items-center gap-3 rounded-champ bg-bg px-3 py-2 text-[15px] text-ink">
                <Icone aria-hidden size={18} className="shrink-0 text-green-700" /> {texte}
              </li>
            ))}
          </ul>
          <Bouton onClick={entrer} className="min-h-[56px] w-full text-[17px]">
            {cadeau.profil ? `Entrer dans ${NOM}` : "Préparer mon plan"} <ArrowRight aria-hidden size={20} />
          </Bouton>
          {!cadeau.profil ? <p className="text-center text-petit text-ink-muted">Cinq questions sur votre projet, et vos {cadeau.jours} jours commencent.</p> : null}
        </Carte>
      ) : (
        <Carte className="flex flex-col gap-3 p-5 text-center">
          <h1 className="font-titre text-[22px] font-bold text-ink">Votre accès offert est déjà utilisé</h1>
          <p className="text-[15px] text-ink-muted">L&apos;accès gratuit s&apos;ouvre une seule fois par compte. Pour tout rouvrir, choisissez une formule.</p>
          <Link href="/abonnement" className="bouton-vert inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ px-5 text-[16px] font-semibold">
            Voir les formules <ArrowRight aria-hidden size={18} />
          </Link>
          <Link href="/accueil" className="text-petit font-medium text-green-700 underline">
            Ouvrir mon espace
          </Link>
        </Carte>
      )}
      {/* Sans visa et transports (18/11/2026). */}
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        <Link href="/sans-visa" className="carte flex min-h-[56px] items-center gap-3 rounded-carte px-4 py-3 text-petit font-semibold text-ink hover:border-green-600">
          <span aria-hidden className="text-[22px]">🌍</span> Où aller sans visa ?
        </Link>
        <Link href="/transports" className="carte flex min-h-[56px] items-center gap-3 rounded-carte px-4 py-3 text-petit font-semibold text-ink hover:border-green-600">
          <span aria-hidden className="text-[22px]">🚌</span> Voyager dans le pays
        </Link>
      </div>
    </main>
  );
}
