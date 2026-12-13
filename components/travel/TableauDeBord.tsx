"use client";

// Tableau de bord : le trajet, le score de préparation, le budget et la prochaine étape.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Bot, Briefcase, Bus, CheckCircle2, CircleDashed, Gift, Languages, MapPinned, Plane } from "lucide-react";
import { Carte, Progression, TitreCarte, cx } from "@/components/ui/base";
import { prenom } from "@/lib/travel/admin";
import { ecrire } from "@/lib/travel/devises";
import { avancement, etatsEtapes } from "@/lib/travel/essai";
import { calculerFaisabilite, scorePreparation } from "@/lib/travel/faisabilite";
import { destination as trouverDestination } from "@/lib/travel/pays";
import type { Apercu } from "@/lib/travel/types";
import { Billet, Jauge } from "./Resultat";
import { useSession } from "./Session";
import { CarteCommunaute } from "./Communaute";
import { reponsesCompletes } from "@/lib/travel/faisabilite";
import { CarteGuideOffert } from "./GuideOffert";
import { ResumeProfil } from "./ProfilCandidat";
import { useFeuille } from "./useFeuille";

const RACCOURCIS = [
  { href: "/emploi?onglet=pays", nom: "Dans mon pays", detail: "Offres et opportunités", Icone: Briefcase },
  { href: "/sans-visa", nom: "Sans visa", detail: "Où aller sans visa", Icone: Plane },
  { href: "/transports", nom: "Transports", detail: "Voyager entre villes", Icone: Bus },
] as const;

export function TableauDeBord() {
  const s = useSession();
  const r = s.reponses;
  const { feuille, etat } = useFeuille();
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [aujourdhui, setAujourdhui] = useState<Date | null>(null);

  useEffect(() => setAujourdhui(new Date()), []);

  useEffect(() => {
    if (!r.paysDepart || !r.destination || !r.projet) return;
    let vivant = true;
    import("@/lib/travel/base")
      .then(({ lireApercu }) => lireApercu(r.paysDepart!, r.destination!, r.projet!))
      .then((a) => vivant && setApercu(a))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [r.paysDepart, r.destination, r.projet]);

  const faisabilite = useMemo(() => (apercu ? calculerFaisabilite(apercu, r, s.taux) : null), [apercu, r, s.taux]);
  const etapes = feuille?.etapes ?? [];
  const fait = avancement(etapes);
  const langue = trouverDestination(r.destination)?.langue ?? "";
  const score = useMemo(() => (aujourdhui ? scorePreparation(r, faisabilite?.couverture ?? null, langue, fait, aujourdhui) : null), [r, faisabilite, langue, fait, aujourdhui]);
  const prochaine = etatsEtapes(etapes).find((e) => e.etat === "en-cours" || e.etat === "reservee");
  const couleur = !score ? "jaune" : score.score >= 70 ? "vert" : score.score >= 40 ? "jaune" : "rouge";

  return (
    <div className="flex flex-col gap-4">
      <div>
        {/* Le vrai prénom (donné à l'entrée), jamais le début de l'adresse e-mail. */}
        <p className="text-petit text-ink-muted">Bonjour{prenom(s.nom) ? ` ${prenom(s.nom)}` : ""},</p>
        <h1 className="titre-lueur text-[26px]">Votre projet, où il en est</h1>
      </div>

      {/* Frank (19/11/2026) : l'accueil ne parle pas que du départ. Trois raccourcis vers ce qui sert tout de suite. */}
      <nav aria-label="Raccourcis" className="grid grid-cols-3 gap-2">
        {RACCOURCIS.map(({ href, nom, detail, Icone }) => (
          <Link key={href} href={href} className="carte touche flex min-h-[96px] flex-col items-start gap-1.5 rounded-carte p-3 transition hover:border-green-600">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-green-700">
              <Icone aria-hidden size={18} />
            </span>
            <span className="text-petit font-semibold leading-tight text-ink">{nom}</span>
            <span className="text-mention leading-tight text-ink-muted">{detail}</span>
          </Link>
        ))}
      </nav>

      {/* Frank (13/12/2026) : le profil candidat (photo, métier…) et l'invitation au groupe WhatsApp et à l'appli. */}
      {/* 13/12/2026 : entré avec 2 choix seulement ; le reste du projet se complète ici, quand la personne avance. */}
      {!reponsesCompletes(s.reponses) ? (
        <Link href="/projet" className="touche flex min-h-[64px] items-center gap-3 rounded-carte border border-yellow-500 bg-yellow-100 px-4 py-3 text-ink">
          <span className="min-w-0 flex-1">
            <strong className="block text-[15px]">Complétez votre projet en 1 minute</strong>
            <span className="text-petit text-ink-muted">Diplôme, passeport et budget : vos étapes et vos montants deviennent exacts.</span>
          </span>
          <span aria-hidden className="text-[20px]">→</span>
        </Link>
      ) : null}
      <ResumeProfil />
      <CarteCommunaute />

      {/* Frank (18/11/2026) : le guide pratique offert à l'inscription, toujours à portée de main. */}
      <CarteGuideOffert />

      <Billet reponses={r} nomVisa={feuille?.procedure?.nomVisa ?? apercu?.nomVisa} />

      <Carte phare>
        <TitreCarte droite={<span className="montant font-titre text-[22px] font-bold text-ink">{score ? score.score : "…"}<span className="text-petit font-medium text-ink-muted"> / 100</span></span>}>Score de préparation</TitreCarte>
        <Progression valeur={(score?.score ?? 0) / 100} couleur={couleur} libelle="Score de préparation" />
        <ul className="mt-3 flex flex-col gap-2">
          {(score?.points ?? []).map((p) => (
            <li key={p.cle} className="flex items-start gap-2 text-petit">
              {p.obtenu >= p.sur ? <CheckCircle2 aria-hidden size={18} className="mt-0.5 shrink-0 text-green-700" /> : <CircleDashed aria-hidden size={18} className="mt-0.5 shrink-0 text-yellow-500" />}
              <span className="min-w-0 flex-1 text-ink-muted">
                <span className="font-semibold text-ink">{p.libelle}</span> : {p.conseil}
              </span>
              <span className="montant shrink-0 text-mention text-ink-muted">
                {p.obtenu}/{p.sur}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-mention text-ink-muted">Ce score mesure l&apos;avancée de votre dossier, pas vos chances de visa : la décision appartient au consulat.</p>
      </Carte>

      <div className="grid gap-4 sm:grid-cols-2">
        <Carte className="flex items-center gap-4">
          <Jauge couverture={faisabilite?.couverture ?? null} niveau={faisabilite?.niveau ?? "inconnu"} taille={112} />
          <div className="min-w-0">
            <h2 className="text-[16px] text-ink">Budget</h2>
            {faisabilite ? (
              <>
                <p className="montant text-petit text-ink-muted">Exigé : {ecrire(faisabilite.totalEur, "EUR")}</p>
                <p className={cx("montant text-petit font-semibold", faisabilite.ecartEur > 0 ? "text-yellow-500" : "text-green-700")}>{faisabilite.ecartEur > 0 ? `Reste : ${ecrire(faisabilite.ecartEur, "EUR")}` : "Budget couvert"}</p>
              </>
            ) : (
              <p className="text-petit text-ink-muted">Montants en cours de vérification.</p>
            )}
            <Link href="/bienvenue?voir=budget" className="mt-1 inline-flex min-h-[48px] items-center gap-1 text-petit font-medium text-green-700 underline">
              Voir le détail
            </Link>
          </div>
        </Carte>

        <Carte className="flex flex-col gap-2">
          <h2 className="text-[16px] text-ink">Prochaine étape</h2>
          {etat === "en-cours" ? <div className="h-12 animate-pulse rounded-champ bg-line" aria-busy /> : null}
          {etat === "erreur" ? <p className="text-petit text-ink-muted">Pas de connexion pour l&apos;instant.</p> : null}
          {etat === "" && prochaine ? (
            <>
              <p className="text-[15px] font-semibold text-ink">
                {prochaine.etape.ordre}. {prochaine.etape.titre}
              </p>
              <p className="montant text-mention text-ink-muted">
                {etapes.filter((e) => e.faite).length} étape{etapes.filter((e) => e.faite).length > 1 ? "s" : ""} validée{etapes.filter((e) => e.faite).length > 1 ? "s" : ""} sur {etapes.length}
              </p>
            </>
          ) : null}
          {etat === "" && !prochaine ? <p className="text-petit text-ink-muted">{etapes.length ? "Toutes les étapes sont validées. Bon voyage." : "Ce parcours est en cours de vérification : il s'ouvrira ici dès que ses montants sont contrôlés."}</p> : null}
          <Link href="/parcours" className="bouton-vert mt-auto inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
            Ouvrir ma feuille de route <ArrowRight aria-hidden size={18} />
          </Link>
        </Carte>
      </div>

      <Link href="/demarches" className="carte touche flex min-h-[72px] items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <MapPinned aria-hidden size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Mes démarches à {r.villeDepart || "faire sur place"}</span>
          <span className="block text-petit text-ink-muted">Passeport, légalisations, ambassades, centres de visas : où aller et combien ça coûte.</span>
        </span>
        <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
      </Link>

      <Link href="/conseiller" className="carte touche flex min-h-[72px] items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Bot aria-hidden size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Poser une question au conseiller</span>
          <span className="block text-petit text-ink-muted">Il connaît votre parcours et répond avec les montants vérifiés et leurs sources.</span>
        </span>
        <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
      </Link>

      <Link href="/emploi" className="carte touche flex min-h-[72px] items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Briefcase aria-hidden size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Emploi et CV</span>
          <span className="block text-petit text-ink-muted">Des offres cherchées pour vous chaque jour, le suivi de vos candidatures, et votre CV à la forme du pays.</span>
        </span>
        <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
      </Link>

      <Link href="/langues" className="carte touche flex min-h-[72px] items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Languages aria-hidden size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Académie de langues</span>
          <span className="block text-petit text-ink-muted">Préparez votre test de langue avec des simulations corrigées.</span>
        </span>
        <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
      </Link>

      {/* Guides des destinations (session langues-ludiques, 16/11) : réservés à la formule Complet. */}
      <Link href="/guide" className="carte touche flex min-h-[72px] items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <BookOpen aria-hidden size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Le guide de votre destination</span>
          <span className="block text-petit text-ink-muted">Visas, budget, installation, travail, pièges et conseils de Frank Simo, pays par pays.</span>
        </span>
        <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
      </Link>

      {/* Parrainage : 11 inscrits par le lien = la formule Complet offerte (Frank, 18/11/2026 : « 50 c'est beaucoup, mets 11 »,
          et le bandeau doit clignoter). Le vrai seuil est en base (tv_reglages.parrainage_seuil = 11). */}
      <Link href="/parrainage" className="parrainage-clignote carte touche flex min-h-[72px] items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
        <span className="parrainage-cadeau flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Gift aria-hidden size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Invitez vos proches</span>
          <span className="block text-petit text-ink-muted">Partagez votre lien : quand 11 personnes s&apos;inscrivent, la formule Complet vous est offerte.</span>
        </span>
        <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
      </Link>
    </div>
  );
}
