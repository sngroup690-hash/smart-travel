"use client";

// Séries, chaînes et vidéos gratuites et légales : un lien vers la source officielle, et une activité à faire en regardant.

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, Lock, Plane } from "lucide-react";
import { Badge, Bouton, Carte, cx } from "@/components/ui/base";
import { ficheLangue, theme as trouverTheme } from "@/lib/travel/langues/jeu/contenu";
import { MILES_VIDEO, tampon } from "@/lib/travel/langues/jeu/regles";
import { LIENS_VERIFIES_LE, NOMS_GENRES_RESSOURCES, activiteDe, grilleBingo, limiteVideos, ressourcesPour } from "@/lib/travel/langues/jeu/ressources";
import type { EtatJeu, Lexique, Ressource, Suite } from "@/lib/travel/langues/jeu/types";
import { useJeu } from "./FournisseurJeu";
import { ICONES_THEMES } from "./outils";

function dateEnClair(jour: string): string {
  const [a, m, j] = jour.split("-");
  return a && m && j ? `${j}/${m}/${a}` : jour;
}

function Activite({ ressource, etat, lexique, surFini }: { ressource: Ressource; etat: EtatJeu; lexique: Lexique | null; surFini: (s: Suite) => void }) {
  const activite = activiteDe(ressource);
  const langue = ressource.langue;
  const grille = useMemo(() => (activite.code === "BINGO" && lexique ? grilleBingo(lexique, etat, ressource) : []), [activite.code, lexique, etat, ressource]);
  // Sans grille possible, on retombe sur les trois mots attrapés.
  const code = activite.code === "BINGO" && grille.length < 6 ? "TROIS_MOTS" : activite.code;
  const [coches, setCoches] = useState<string[]>([]);
  const [mots, setMots] = useState(["", "", ""]);
  const [pari, setPari] = useState("");
  const [verdict, setVerdict] = useState("");
  const [repetitions, setRepetitions] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const pret = code === "BINGO" ? coches.length >= 3 : code === "TROIS_MOTS" ? mots.every((m) => m.trim().length >= 2) : code === "PARI" ? pari.trim().length >= 3 && verdict !== "" : repetitions >= 3;

  async function finir() {
    setEnvoi(true);
    setErreur("");
    try {
      const { noterVideo } = await import("@/lib/travel/langues/jeu/base");
      const s = await noterVideo(ressource.id);
      if (!s) throw new Error("vide");
      surFini(s);
    } catch (e) {
      const { messageJeu } = await import("@/lib/travel/langues/jeu/base");
      setErreur(messageJeu(e));
      setEnvoi(false);
    }
  }

  return (
    <div className="mt-3 flex animate-monter flex-col gap-3 rounded-champ border border-line bg-white p-3">
      <div>
        <p className="font-semibold text-ink">{code === activite.code ? activite.nom : "Trois mots attrapés"}</p>
        <p className="mt-1 text-petit leading-relaxed text-ink-muted">
          {code === activite.code ? activite.consigne : "Regardez trois à six minutes. Attrapez trois mots ou expressions que vous comprenez, et écrivez-les ici."}
        </p>
      </div>

      {code === "BINGO" ? (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Grille de mots">
          {grille.map((m) => {
            const coche = coches.includes(m.cle);
            return (
              <button
                key={m.cle}
                type="button"
                aria-pressed={coche}
                onClick={() => setCoches(coche ? coches.filter((c) => c !== m.cle) : [...coches, m.cle])}
                className={cx("flex min-h-[64px] flex-col items-center justify-center rounded-champ border px-1 py-2 text-center transition-colors", coche ? "border-green-600 bg-green-100" : "border-line bg-white hover:border-green-600")}
              >
                <span lang={langue} className="break-words text-petit font-semibold leading-tight text-ink">{m.mot}</span>
                <span className="mt-0.5 text-[11px] leading-tight text-ink-muted">{m.sens}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {code === "TROIS_MOTS" ? (
        <div className="flex flex-col gap-2">
          {mots.map((m, n) => (
            <input
              key={n}
              value={m}
              lang={langue}
              maxLength={40}
              onChange={(e) => setMots(mots.map((x, k) => (k === n ? e.target.value : x)))}
              aria-label={`Mot ${n + 1}`}
              placeholder={`Mot ${n + 1}`}
              className="champ min-h-[48px] w-full rounded-champ px-3 text-[16px]"
            />
          ))}
        </div>
      ) : null}

      {code === "PARI" ? (
        <div className="flex flex-col gap-2">
          <textarea value={pari} onChange={(e) => setPari(e.target.value)} maxLength={200} rows={2} aria-label="Mon pari" placeholder="Mon pari : cet épisode va parler de…" className="champ w-full rounded-champ px-3 py-2 text-[16px]" />
          <p className="text-mention text-ink-muted">Après avoir regardé :</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Aviez-vous vu juste ?">
            {["J'avais vu juste", "Pas tout à fait"].map((v) => (
              <button key={v} type="button" role="radio" aria-checked={verdict === v} onClick={() => setVerdict(v)} className={cx("min-h-[46px] rounded-champ border px-2 text-petit font-semibold", verdict === v ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted")}>
                {v}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {code === "ACTEUR" ? (
        <div className="flex items-center gap-2" role="group" aria-label="Répétitions">
          {[1, 2, 3].map((n) => (
            <button key={n} type="button" aria-pressed={repetitions >= n} onClick={() => setRepetitions(repetitions >= n ? n - 1 : n)} className={cx("flex min-h-[48px] flex-1 items-center justify-center gap-1 rounded-champ border text-petit font-semibold", repetitions >= n ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted")}>
              {repetitions >= n ? <Check aria-hidden size={16} /> : null} {n === 1 ? "1re fois" : `${n}e fois`}
            </button>
          ))}
        </div>
      ) : null}

      {erreur ? <p role="alert" className="text-petit text-ink">{erreur}</p> : null}
      <Bouton disabled={!pret || envoi} onClick={finir}>
        {envoi ? "Un instant…" : "J'ai fini l'activité"}
      </Bouton>
    </div>
  );
}

function CarteRessource({ ressource, etat, lexique, ouverte, surOuvrir, surFini }: { ressource: Ressource; etat: EtatJeu; lexique: Lexique | null; ouverte: boolean; surOuvrir: () => void; surFini: (s: Suite) => void }) {
  const faite = etat.aujourdhui.videos.includes(ressource.id);
  const dejaVue = etat.videosVues.includes(ressource.id);
  const bloquee = !faite && limiteVideos(etat);
  return (
    <li className="carte rounded-carte p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-mention font-semibold text-green-700">{NOMS_GENRES_RESSOURCES[ressource.genre]}</span>
        <span className="text-mention text-ink-muted">{ressource.niveaux.join(" · ")}</span>
        {faite ? <Badge ton="vert">Fait aujourd&apos;hui</Badge> : dejaVue ? <Badge ton="jaune">Déjà vue</Badge> : null}
      </div>
      <h3 lang={ressource.langue} className="mt-1 font-titre text-[17px] font-semibold leading-snug text-ink">{ressource.titre}</h3>
      <p className="text-mention text-ink-muted">{ressource.editeur}</p>
      {ressource.pourquoi ? <p className="mt-2 text-petit leading-relaxed text-ink">{ressource.pourquoi}</p> : null}
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {ressource.themes.map((t) => {
          const Icone = ICONES_THEMES[t];
          return (
            <li key={t} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-mention text-ink-muted">
              {Icone ? <Icone aria-hidden size={12} /> : null}
              {trouverTheme(t)?.nom ?? t}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={ressource.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-3 text-petit font-semibold text-ink hover:border-green-600">
          Regarder <ExternalLink aria-hidden size={16} />
        </a>
        {faite ? (
          <span className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-champ bg-green-100 px-3 text-petit font-semibold text-green-700">
            <Check aria-hidden size={16} /> Activité faite
          </span>
        ) : bloquee ? (
          <Link href="/abonnement" className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink-muted">
            <Lock aria-hidden size={16} /> Abonnés
          </Link>
        ) : (
          <button type="button" aria-expanded={ouverte} onClick={surOuvrir} className="bouton-vert inline-flex min-h-[46px] items-center justify-center rounded-champ px-3 text-petit font-semibold">
            {ouverte ? "Fermer" : "L'activité"}
          </button>
        )}
      </div>
      {ouverte && !faite && !bloquee ? <Activite ressource={ressource} etat={etat} lexique={lexique} surFini={surFini} /> : null}
    </li>
  );
}

export function Videos() {
  const { etat, lexique, chargement, relire, poser } = useJeu();
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [tout, setTout] = useState(false);
  const [gain, setGain] = useState<Suite | null>(null);
  // Six ressources choisies suffisent à l'écran : les autres restent à portée, sous le bouton « Voir les autres ».
  const selection = useMemo(() => {
    const s = etat ? ressourcesPour(etat) : { pourVous: [], autres: [] };
    return { pourVous: s.pourVous.slice(0, 6), autres: [...s.pourVous.slice(6), ...s.autres] };
  }, [etat]);

  if (!etat) {
    return (
      <Carte>
        <p className="text-petit text-ink">{chargement === "erreur" ? "Pas de connexion. Les vidéos s'afficheront dès le retour du réseau." : "Ouverture des séries et vidéos…"}</p>
        {chargement === "erreur" ? (
          <Bouton variante="secondaire" className="mt-3" onClick={relire}>
            Réessayer
          </Bouton>
        ) : null}
      </Carte>
    );
  }

  if (!etat.gouts) {
    return (
      <Carte className="flex flex-col gap-3">
        <p className="text-petit text-ink">Choisissez d&apos;abord votre langue et vos goûts : les vidéos seront triées pour vous.</p>
        <Link href="/langues/jeu" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
          Commencer
        </Link>
      </Carte>
    );
  }

  const langue = ficheLangue(etat.gouts.langue);
  const surFini = (s: Suite) => {
    poser(s.etat);
    setGain(s);
    setOuverte(null);
    window.scrollTo({ top: 0 });
  };
  const liste = (ressources: Ressource[]) => (
    <ul className="flex flex-col gap-3">
      {ressources.map((r) => (
        <CarteRessource key={r.id} ressource={r} etat={etat} lexique={lexique} ouverte={ouverte === r.id} surOuvrir={() => setOuverte(ouverte === r.id ? null : r.id)} surFini={surFini} />
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/langues/jeu" className="inline-flex min-h-[44px] items-center gap-2 text-petit font-semibold text-green-700">
          <ArrowLeft aria-hidden size={16} /> Vol du jour
        </Link>
        <h1 className="titre-lueur text-[24px]">Séries et vidéos</h1>
        <p className="mt-1 text-petit leading-relaxed text-ink-muted">
          En {langue?.nom.toLowerCase()}, gratuites, sur le site ou la chaîne officielle de leur auteur. Regardez quelques minutes, faites la petite activité : <span className="montant font-semibold text-ink">{MILES_VIDEO} miles</span> à chaque fois, et votre journée est comptée.
        </p>
      </div>

      {gain ? (
        <Carte phare className="flex animate-monter flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Plane aria-hidden size={18} className="text-green-700" />
            {gain.miles + gain.primeSerie > 0 ? `+${gain.miles + gain.primeSerie} miles` : "Activité notée"}
          </p>
          <p className="text-petit text-ink-muted">
            {gain.premiereDuJour ? (gain.etat && gain.etat.serie > 1 ? `${gain.etat.serie} jours de suite. ` : "Votre série de jours commence. ") : ""}
            {gain.miles === 0 && !gain.dejaFaite ? "Les trois premières activités du jour rapportent des miles." : "Bien joué."}
          </p>
          {gain.tampons.map((code) => {
            const t = tampon(code);
            return t ? (
              <p key={code} className="rounded-champ border border-dashed border-green-600 bg-green-100 p-2 text-petit text-ink">
                Nouveau tampon : <strong>{t.nom}</strong>
              </p>
            ) : null;
          })}
        </Carte>
      ) : null}

      <Carte className="text-petit leading-relaxed text-ink-muted">
        <strong className="text-ink">Sous-titres :</strong> mettez-les dans la langue que vous apprenez dès que possible. Gardez le français seulement pour vos débuts. Quelques minutes bien regardées valent mieux qu&apos;une heure en fond sonore.
      </Carte>

      {limiteVideos(etat) ? (
        <Carte phare className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Lock aria-hidden size={18} className="text-yellow-500" /> Votre activité vidéo gratuite du jour est faite
          </p>
          <p className="text-petit text-ink-muted">Vous pouvez continuer à regarder. Les activités suivantes sont ouvertes aux abonnés, et reviennent demain pour tous.</p>
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Voir les formules
          </Link>
        </Carte>
      ) : null}

      {selection.pourVous.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-[16px] text-ink">Choisies pour vous</h2>
          <p className="text-mention text-ink-muted">D&apos;après vos goûts, votre projet et votre niveau.</p>
          {liste(selection.pourVous)}
        </section>
      ) : null}

      {selection.autres.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-[16px] text-ink">{selection.pourVous.length ? "Tout le reste du catalogue" : `Le catalogue en ${langue?.nom.toLowerCase()}`}</h2>
          {tout || !selection.pourVous.length ? (
            liste(selection.autres)
          ) : (
            <Bouton variante="secondaire" onClick={() => setTout(true)}>
              Voir les {selection.autres.length} autres
            </Bouton>
          )}
        </section>
      ) : null}

      {!selection.pourVous.length && !selection.autres.length ? (
        <Carte>
          <p className="text-petit text-ink">Le catalogue de cette langue arrive bientôt.</p>
        </Carte>
      ) : null}

      <p className="text-center text-mention text-ink-muted">Liens ouverts et contrôlés le {dateEnClair(LIENS_VERIFIES_LE)}. Smart TRAVEL ne copie aucune vidéo : chaque lien mène chez son auteur.</p>
    </div>
  );
}
