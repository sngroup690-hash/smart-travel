"use client";

// Le tableau de bord du jeu : le « vol du jour » et ses escales (les missions), la série de jours, les miles.

import Link from "next/link";
import { Check, ChevronRight, Clapperboard, Flame, Gamepad2, Lock, Plane, Play, RotateCcw, Stamp, Ticket } from "lucide-react";
import { Bouton, Carte, Progression, TitreCarte, cx } from "@/components/ui/base";
import { avancementThemes, limiteAtteinte, motsConnus, planDuJour, prochainRang, type Escale } from "@/lib/travel/langues/jeu/composer";
import { ficheLangue, theme as trouverTheme } from "@/lib/travel/langues/jeu/contenu";
import { NOMS_GENRES, RANG_MAX, numeroJour, statutDe } from "@/lib/travel/langues/jeu/regles";
import type { EtatJeu } from "@/lib/travel/langues/jeu/types";
import { Drapeau } from "../../Drapeau";
import { useJeu } from "./FournisseurJeu";
import { QuestionnaireGouts } from "./QuestionnaireGouts";
import { CarteLimite, ICONES_GENRES, ICONES_THEMES } from "./outils";

const JOURS = ["L", "M", "M", "J", "V", "S", "D"];

/** Initiale du jour de la semaine d'une date AAAA-MM-JJ. */
function initiale(jour: string): string {
  // Le 1er janvier 1970 était un jeudi : numéro du jour + 3, modulo 7, donne lundi = 0.
  return JOURS[(numeroJour(jour) + 3) % 7];
}

function Chiffre({ Icone, valeur, libelle, ton }: { Icone: typeof Flame; valeur: string; libelle: string; ton?: "jaune" }) {
  return (
    <div className="carte flex min-w-0 flex-col items-start gap-1 rounded-carte p-3">
      <Icone aria-hidden size={18} className={ton === "jaune" ? "text-yellow-500" : "text-green-700"} />
      <span className="montant font-titre text-[22px] font-semibold leading-none text-ink">{valeur}</span>
      <span className="text-mention leading-tight text-ink-muted">{libelle}</span>
    </div>
  );
}

function Semaine({ etat }: { etat: EtatJeu }) {
  return (
    <ol className="flex justify-between gap-1" aria-label="Vos sept derniers jours">
      {etat.semaine.map((j) => {
        const joue = j.missions > 0 || j.videos > 0;
        const aujourdhui = j.jour === etat.jour;
        return (
          <li key={j.jour} className="flex flex-1 flex-col items-center gap-1">
            <span className={cx("text-mention", aujourdhui ? "font-semibold text-ink" : "text-ink-muted")}>{initiale(j.jour)}</span>
            <span
              className={cx("flex h-9 w-9 items-center justify-center rounded-full border", joue ? "border-green-600 bg-green-600 text-on-green" : aujourdhui ? "border-green-600 text-ink-muted" : "border-line text-ink-muted")}
              aria-label={`${j.jour} : ${joue ? "joué" : "pas joué"}`}
            >
              {joue ? <Check aria-hidden size={16} /> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function LigneEscale({ escale, prochain, bloquee }: { escale: Escale; prochain: number | null; bloquee: boolean }) {
  const Icone = ICONES_GENRES[escale.genre];
  const nom = NOMS_GENRES[escale.genre];
  const aJouer = !escale.faite && escale.rang === prochain;
  const verrou = !escale.faite && bloquee;
  return (
    <li className={cx("flex items-center gap-3 rounded-carte border p-3", aJouer ? "carte-phare" : "carte", !escale.faite && !aJouer ? "opacity-70" : "")}>
      <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", escale.faite ? "bg-green-600 text-on-green" : aJouer ? "bg-green-100 text-green-700" : "border border-line text-ink-muted")}>
        {escale.faite ? <Check aria-hidden size={20} /> : verrou ? <Lock aria-hidden size={18} /> : <Icone aria-hidden size={20} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-mention text-ink-muted">
          {escale.bonus ? "Mission bonus" : `Escale ${escale.rang}`}
        </span>
        <span className="block font-titre text-[16px] font-semibold text-ink">{nom.nom}</span>
        <span className="block text-mention text-ink-muted">
          {escale.faite ? `${escale.justes} sur ${escale.total} · +${escale.miles} miles` : verrou ? "Ouverte aux abonnés" : nom.detail}
        </span>
      </span>
      {escale.faite ? (
        <Link href={`/langues/jeu/mission/${escale.rang}`} aria-label={`Rejouer la mission ${escale.rang}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted hover:border-green-600">
          <RotateCcw aria-hidden size={18} />
        </Link>
      ) : aJouer ? (
        <Link href={`/langues/jeu/mission/${escale.rang}`} className="bouton-vert inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
          <Play aria-hidden size={16} /> Jouer
        </Link>
      ) : null}
    </li>
  );
}

export function Jeu() {
  const { etat, lexique, chargement, relire } = useJeu();

  if (!etat) {
    return (
      <Carte>
        <p className="text-petit text-ink">{chargement === "erreur" ? "Pas de connexion. Votre jeu s'ouvrira dès le retour du réseau." : "Ouverture de votre jeu…"}</p>
        {chargement === "erreur" ? (
          <Bouton variante="secondaire" className="mt-3" onClick={relire}>
            Réessayer
          </Bouton>
        ) : null}
      </Carte>
    );
  }

  if (!etat.gouts) return <QuestionnaireGouts />;

  const langue = ficheLangue(etat.gouts.langue);
  const plan = planDuJour(etat);
  const prochain = prochainRang(etat);
  const limite = limiteAtteinte(etat);
  const faites = etat.aujourdhui.missions.length;
  const objectif = etat.objectif || plan.length;
  const statut = statutDe(etat.miles);
  const themes = lexique ? avancementThemes(lexique, etat) : [];
  const bonusPossible = !limite && faites >= objectif && prochain !== null && prochain <= RANG_MAX && !plan.some((p) => p.rang === prochain);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <Gamepad2 aria-hidden size={16} /> Apprendre en jouant
        </p>
        <h1 className="titre-lueur text-[24px]">Votre vol du jour</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-petit text-ink-muted">
          <Drapeau code={langue?.pays} /> {langue?.nom} · {etat.gouts.minutes} minutes par jour
          <Link href="/langues/jeu/gouts" className="font-semibold text-green-700">
            Changer
          </Link>
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Chiffre Icone={Flame} ton="jaune" valeur={String(etat.serie)} libelle={etat.serie > 1 ? "jours de suite" : "jour de suite"} />
        <Chiffre Icone={Plane} valeur={String(etat.miles).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")} libelle="miles" />
        <Chiffre Icone={Ticket} valeur={String(etat.jokers)} libelle={etat.jokers > 1 ? "billets flexibles" : "billet flexible"} />
      </div>

      <Carte className="flex flex-col gap-3">
        <Semaine etat={etat} />
        <p className="text-mention leading-relaxed text-ink-muted">
          {etat.joueAujourdhui
            ? "Bravo, votre journée est comptée. À demain pour faire grandir votre série."
            : etat.jokerEnJeu
              ? "Vous avez manqué hier : jouez aujourd'hui, votre billet flexible garde votre série."
              : etat.serie > 0
                ? "Une seule mission aujourd'hui suffit à garder votre série."
                : "Une seule mission par jour suffit à lancer votre série."}
        </p>
      </Carte>

      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[16px] text-ink">Les escales du jour</h2>
          <p className="text-mention text-ink-muted">
            <span className="montant">{Math.min(faites, objectif)}</span> sur <span className="montant">{objectif}</span>
          </p>
        </div>
        <Progression valeur={objectif ? faites / objectif : 0} couleur="vert" libelle={`Objectif du jour : ${Math.min(faites, objectif)} sur ${objectif} missions`} />
        <ul className="mt-1 flex flex-col gap-2">
          {plan.map((e) => (
            <LigneEscale key={e.rang} escale={e} prochain={prochain} bloquee={etat.quotaMissions !== null && !e.faite && (limite || e.rang !== prochain)} />
          ))}
        </ul>
        {bonusPossible ? (
          <Link href={`/langues/jeu/mission/${prochain}`} className="mt-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
            <Play aria-hidden size={16} /> Jouer une mission bonus
          </Link>
        ) : null}
        {faites >= objectif && !limite ? <p className="text-mention text-ink-muted">Objectif du jour atteint. Les missions bonus rapportent encore des miles.</p> : null}
      </section>

      {limite ? <CarteLimite /> : null}

      <div className="grid grid-cols-2 gap-2">
        <Link href="/langues/jeu/videos" className="carte flex min-h-[96px] flex-col justify-between gap-2 rounded-carte p-3 transition-colors hover:border-green-600">
          <Clapperboard aria-hidden size={20} className="text-green-700" />
          <span>
            <span className="block font-semibold text-ink">Séries et vidéos</span>
            <span className="block text-mention text-ink-muted">Regardez, faites l&apos;activité, gagnez des miles.</span>
          </span>
        </Link>
        <Link href="/langues/jeu/passeport" className="carte flex min-h-[96px] flex-col justify-between gap-2 rounded-carte p-3 transition-colors hover:border-green-600">
          <Stamp aria-hidden size={20} className="text-yellow-500" />
          <span>
            <span className="block font-semibold text-ink">Mon passeport</span>
            <span className="block text-mention text-ink-muted">
              {statut.nom} · <span className="montant">{etat.tampons.length}</span> {etat.tampons.length > 1 ? "tampons" : "tampon"}
            </span>
          </span>
        </Link>
      </div>

      {themes.length ? (
        <Carte>
          <TitreCarte droite={<span className="text-mention text-ink-muted"><span className="montant">{motsConnus(etat)}</span> {motsConnus(etat) > 1 ? "mots connus" : "mot connu"}</span>}>Vos thèmes</TitreCarte>
          <ul className="flex flex-col gap-3">
            {themes.map((t) => {
              const fiche = trouverTheme(t.theme);
              const Icone = ICONES_THEMES[t.theme];
              return (
                <li key={t.theme} className="flex items-center gap-3">
                  {Icone ? <Icone aria-hidden size={18} className="shrink-0 text-green-700" /> : null}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-petit font-semibold text-ink">{fiche?.nom ?? t.theme}</span>
                      <span className="shrink-0 text-mention text-ink-muted">
                        <span className="montant">{t.vus}</span> sur <span className="montant">{t.total}</span> mots vus
                      </span>
                    </span>
                    <span className="mt-1 block">
                      <Progression valeur={t.total ? t.vus / t.total : 0} couleur="vert" libelle={`${fiche?.nom ?? t.theme} : ${t.vus} mots vus sur ${t.total}`} />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Carte>
      ) : null}

      <Link href="/langues" className="carte flex items-center gap-3 rounded-carte p-4 transition-colors hover:border-green-600">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Préparer un test officiel</span>
          <span className="block text-mention text-ink-muted">TCF, TEF, Goethe : entraînement corrigé et examen blanc.</span>
        </span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-ink-muted" />
      </Link>
    </div>
  );
}
