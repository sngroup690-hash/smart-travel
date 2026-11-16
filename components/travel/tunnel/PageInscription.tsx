"use client";

// Page du tunnel (demande de Frank, 16/11/2026), sur le modèle de la page de l'atelier Smart Gain :
// la promesse, le formulaire dès le premier écran (nom + e-mail), puis ce que la personne trouve dedans,
// les trois étapes et le formulaire une seconde fois. Rien ne parle d'essai ni de gratuité :
// l'accès offert s'annonce une fois dans la plateforme (/cadeau).

import { useRouter } from "next/navigation";
import { BadgeCheck, Briefcase, Languages, ListChecks, MapPinned, MessageCircle, ShieldAlert, UserRound, Wallet } from "lucide-react";
import { Carte } from "@/components/ui/base";
import { NOM } from "@/components/travel/Coque";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";

const ATOUTS = [
  { Icone: Wallet, titre: "Les vrais montants", texte: "Preuve de fonds, visa, billet : chaque chiffre vient d'une source officielle, en euros et en FCFA." },
  { Icone: ListChecks, titre: "Votre feuille de route", texte: "Du passeport au dépôt du visa, puis à l'installation : une étape à la fois, avec les pièces à réunir." },
  { Icone: MapPinned, titre: "Les adresses de votre ville", texte: "Ambassades, centres de visas, légalisations, tests de langue : où aller et avec quoi." },
  { Icone: Briefcase, titre: "Emploi et CV", texte: "Des offres réelles dans chaque pays, et votre CV au format attendu là-bas." },
  { Icone: Languages, titre: "Les langues", texte: "Allemand, TCF, TEF : entraînement, examens blancs et correction de vos erreurs." },
  { Icone: ShieldAlert, titre: "Les pièges", texte: "Faux agents, fausses offres, motifs de refus : ce qu'il faut savoir avant de payer qui que ce soit." },
];

const ETAPES = [
  { Icone: UserRound, titre: "Votre nom et votre e-mail", texte: "Votre espace se crée tout de suite. Pas de mot de passe à retenir." },
  { Icone: MessageCircle, titre: "Le groupe WhatsApp Smart TRAVEL", texte: "Vous le rejoignez juste après : c'est là que vous attend votre accès complet." },
  { Icone: ListChecks, titre: "Votre départ, étape par étape", texte: "Cinq questions sur votre projet, et votre plan est prêt." },
];

export function PageInscription() {
  const routeur = useRouter();
  const formulaire = (
    <EntreeRapide
      surEntree={(nouveau) => routeur.push(nouveau ? "/inscription/groupe" : "/accueil")}
      bouton="Accéder à la plateforme"
    />
  );

  return (
    <div className="min-h-dvh bg-bg">
      <EnTetePublic />
      <main className="mx-auto w-full max-w-[1080px] px-4 pb-16">
        <section className="grid items-start gap-6 pb-10 pt-2 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pt-10">
          <div className="flex flex-col gap-4 lg:pt-6">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-mention text-ink-muted">
              <BadgeCheck aria-hidden size={14} className="text-green-700" /> Montants officiels, vérifiés et datés
            </p>
            <h1 className="font-titre text-[30px] font-bold leading-[1.1] text-ink sm:text-[40px] lg:text-[50px]">
              Votre projet à l&apos;étranger commence ici.
            </h1>
            <p className="max-w-[52ch] text-[16px] leading-relaxed text-ink-muted sm:text-[17px]">
              Études, travail, séjour linguistique ou voyage : {NOM} vous dit ce qu&apos;il faut réunir, combien cela coûte vraiment et où aller dans votre ville.
            </p>
          </div>

          <Carte phare id="inscription" className="scroll-mt-4 flex flex-col gap-4 p-5 sm:p-6">
            <div>
              <h2 className="font-titre text-[21px] font-bold text-ink">Accédez à {NOM}</h2>
              <p className="mt-1 text-petit text-ink-muted">Votre nom et votre e-mail suffisent. Votre espace s&apos;ouvre tout de suite.</p>
            </div>
            {formulaire}
            <p className="text-center text-mention text-ink-muted">Un seul compte pour tous les Smart, Smart Book compris.</p>
          </Carte>
        </section>

        <section aria-labelledby="dedans" className="py-8">
          <h2 id="dedans" className="font-titre text-[24px] font-bold text-ink sm:text-[30px]">
            Ce qui vous attend dedans
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ATOUTS.map(({ Icone, titre, texte }) => (
              <li key={titre}>
                <Carte className="flex h-full gap-3 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                    <Icone aria-hidden size={20} />
                  </span>
                  <span>
                    <span className="block font-semibold text-ink">{titre}</span>
                    <span className="mt-1 block text-petit leading-relaxed text-ink-muted">{texte}</span>
                  </span>
                </Carte>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="etapes" className="py-8">
          <h2 id="etapes" className="font-titre text-[24px] font-bold text-ink sm:text-[30px]">
            Comment ça se passe
          </h2>
          <ol className="mt-5 grid gap-3 lg:grid-cols-3">
            {ETAPES.map(({ Icone, titre, texte }, i) => (
              <li key={titre}>
                <Carte className="flex h-full gap-3 p-4">
                  <span className="montant flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-700 font-titre text-[17px] font-bold text-on-green">{i + 1}</span>
                  <span>
                    <span className="flex items-center gap-2 font-semibold text-ink">
                      <Icone aria-hidden size={17} className="text-green-700" /> {titre}
                    </span>
                    <span className="mt-1 block text-petit leading-relaxed text-ink-muted">{texte}</span>
                  </span>
                </Carte>
              </li>
            ))}
          </ol>
        </section>

        <section className="py-8">
          <Carte phare className="mx-auto flex max-w-[520px] flex-col gap-4 p-5 sm:p-6">
            <h2 className="font-titre text-[21px] font-bold text-ink">Prêt à préparer votre départ ?</h2>
            {formulaire}
          </Carte>
        </section>
      </main>
      <PiedPublic />
    </div>
  );
}
