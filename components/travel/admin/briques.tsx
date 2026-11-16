"use client";

// Briques communes du tableau de bord des administrateurs : chargement, erreurs, chiffres, petits graphiques, pages.

import { useCallback, useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, TriangleAlert } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { entier, LIBELLE_ACCES, messageAdmin, type AccesAdmin } from "@/lib/travel/admin";

/** Lit une donnée dans la base ; relit quand `cle` change ou quand on appelle `recharger`. */
export function useChargement<T>(lire: () => Promise<T>, cle: string) {
  const [donnees, setDonnees] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(true);
  const [tour, setTour] = useState(0);
  const lireRef = useRef(lire);
  lireRef.current = lire;

  useEffect(() => {
    let vivant = true;
    setEnCours(true);
    lireRef
      .current()
      .then((d) => {
        if (!vivant) return;
        setDonnees(d);
        setErreur(null);
      })
      .catch((e) => {
        if (vivant) setErreur(messageAdmin(e));
      })
      .finally(() => {
        if (vivant) setEnCours(false);
      });
    return () => {
      vivant = false;
    };
  }, [cle, tour]);

  const recharger = useCallback(() => setTour((t) => t + 1), []);
  return { donnees, erreur, enCours, recharger, setDonnees };
}

export function Attente({ lignes = 3 }: { lignes?: number }) {
  return (
    <div aria-busy className="flex flex-col gap-3" role="status">
      <span className="sr-only">Chargement</span>
      {Array.from({ length: lignes }, (_, i) => (
        <div key={i} className="carte h-20 animate-pulse rounded-carte opacity-60" />
      ))}
    </div>
  );
}

export function Refus({ message, reessayer }: { message: string; reessayer?: () => void }) {
  return (
    <Carte className="flex flex-col items-start gap-3" role="alert">
      <p className="flex items-start gap-2 text-[15px] text-ink">
        <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0 text-danger" />
        <span>{message}</span>
      </p>
      {reessayer && (
        <Bouton variante="secondaire" onClick={reessayer} className="min-h-[44px]">
          <RefreshCw aria-hidden size={16} /> Réessayer
        </Bouton>
      )}
    </Carte>
  );
}

/** Un bloc de chiffres que la base n'a pas pu lire (une table a changé) : on le dit, le reste de l'écran continue. */
export function BlocIllisible({ nom, message }: { nom: string; message: string }) {
  return (
    <p className="rounded-champ border border-line bg-yellow-100 px-3 py-2 text-petit text-ink">
      <strong>{nom}</strong> : cette partie n&apos;a pas pu être lue. La base a répondu : {message}
    </p>
  );
}

export function Message({ ton, children }: { ton: "bon" | "refus"; children: React.ReactNode }) {
  return (
    <p role={ton === "refus" ? "alert" : "status"} className={cx("rounded-champ px-3 py-2 text-petit", ton === "refus" ? "border border-danger text-ink" : "bg-green-100 text-ink")}>
      {children}
    </p>
  );
}

export function Chiffre({ titre, valeur, unite, detail, Icone }: { titre: string; valeur: string; unite?: string; detail?: React.ReactNode; Icone?: LucideIcon }) {
  return (
    <Carte className="flex h-full min-w-0 flex-col gap-1">
      <p className="flex items-start gap-2 text-petit leading-5 text-ink-muted">
        {Icone && <Icone aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />}
        <span className="min-w-0">{titre}</span>
      </p>
      <p className="flex flex-wrap items-baseline gap-x-1.5 font-titre font-semibold leading-tight text-ink">
        <span className="montant text-[24px] sm:text-[26px]">{valeur}</span>
        {unite ? <span className="text-petit font-medium text-ink-muted">{unite}</span> : null}
      </p>
      {detail ? <p className="text-mention text-ink-muted">{detail}</p> : null}
    </Carte>
  );
}

const jourCourt = (iso: string) => {
  const [, mois, jour] = iso.split("-");
  return `${jour}/${mois}`;
};

/**
 * Barres par jour, une seule série (le titre de la carte la nomme, donc pas de légende).
 * Le survol, le toucher ou le clavier donnent le chiffre exact ; un tableau reste disponible dessous.
 */
export function BarresJours({ donnees, unite }: { donnees: { jour: string; n: number }[]; unite: [string, string] }) {
  const [actif, setActif] = useState<number | null>(null);
  const max = Math.max(1, ...donnees.map((d) => d.n));
  const total = donnees.reduce((s, d) => s + d.n, 0);
  const choisi = actif !== null ? donnees[actif] : null;
  const dire = (n: number) => `${entier(n)} ${n > 1 ? unite[1] : unite[0]}`;
  if (donnees.length === 0) return <p className="text-petit text-ink-muted">Aucun chiffre pour l&apos;instant.</p>;
  const milieu = donnees[Math.floor(donnees.length / 2)];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-petit">
        <span className="text-ink" aria-live="polite">
          {choisi ? `${jourCourt(choisi.jour)} : ${dire(choisi.n)}` : `${dire(total)} sur ${donnees.length} jours`}
        </span>
        <span className="montant shrink-0 text-mention text-ink-muted">Jour le plus fort : {entier(Math.max(0, ...donnees.map((d) => d.n)))}</span>
      </div>
      <div className="relative mt-3 h-36" onMouseLeave={() => setActif(null)}>
        <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          <span className="border-t border-line" />
          <span className="border-t border-line opacity-60" />
          <span className="border-t border-line" />
        </div>
        <ol className="relative flex h-full items-end gap-[2px]">
          {donnees.map((d, i) => (
            <li key={d.jour} className="h-full min-w-0 flex-1">
              <button
                type="button"
                aria-label={`${jourCourt(d.jour)} : ${dire(d.n)}`}
                onMouseEnter={() => setActif(i)}
                onFocus={() => setActif(i)}
                onBlur={() => setActif(null)}
                onClick={() => setActif(i)}
                className="flex h-full w-full items-end rounded-[4px]"
              >
                <span
                  className={cx("block w-full rounded-t-[4px] transition-colors", d.n === 0 ? "bg-line" : actif === i ? "bg-green-700" : "bg-green-600", actif !== null && actif !== i && d.n > 0 && "opacity-60")}
                  style={{ height: d.n === 0 ? 2 : `${Math.max(4, (d.n / max) * 100)}%` }}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="montant mt-1 flex justify-between text-mention text-ink-muted">
        <span>{jourCourt(donnees[0].jour)}</span>
        <span>{jourCourt(milieu.jour)}</span>
        <span>{jourCourt(donnees[donnees.length - 1].jour)}</span>
      </div>
      <details className="mt-2">
        <summary className="inline-flex min-h-[36px] cursor-pointer items-center text-mention font-medium text-green-700 underline">Voir les chiffres en tableau</summary>
        <div className="mt-2 max-h-56 overflow-y-auto rounded-champ border border-line">
          <table className="w-full text-left text-petit">
            <thead className="text-ink-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Jour</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Nombre</th>
              </tr>
            </thead>
            <tbody>
              {[...donnees].reverse().map((d) => (
                <tr key={d.jour} className="border-t border-line">
                  <td className="montant px-3 py-1.5 text-ink">{jourCourt(d.jour)}</td>
                  <td className="montant px-3 py-1.5 text-right text-ink">{entier(d.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Répartition : une barre par ligne, une seule couleur (la longueur dit la part), le chiffre écrit à côté. */
export function Repartition({ lignes, vide }: { lignes: { nom: string; n: number }[]; vide: string }) {
  const total = lignes.reduce((s, l) => s + l.n, 0);
  const max = Math.max(1, ...lignes.map((l) => l.n));
  if (lignes.length === 0 || total === 0) return <p className="text-petit text-ink-muted">{vide}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {lignes.map((l) => (
        <li key={l.nom}>
          <div className="flex items-baseline justify-between gap-3 text-petit">
            <span className="min-w-0 truncate text-ink">{l.nom}</span>
            <span className="montant shrink-0 text-ink-muted">
              {entier(l.n)} · {Math.round((l.n / total) * 100)} %
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-green-600" style={{ width: `${Math.max(2, (l.n / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BadgeAcces({ acces }: { acces: AccesAdmin }) {
  const classes = acces === "ACTIF" ? "bg-green-100 text-green-700" : acces === "ESSAI" ? "bg-yellow-100 text-ink" : "border border-line text-ink-muted";
  return <span className={cx("inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-mention font-semibold", classes)}>{LIBELLE_ACCES[acces] ?? acces}</span>;
}

export function Etiquette({ ton, children }: { ton: "vert" | "jaune" | "neutre" | "rouge"; children: React.ReactNode }) {
  const classes =
    ton === "vert" ? "bg-green-100 text-green-700" : ton === "jaune" ? "bg-yellow-100 text-ink" : ton === "rouge" ? "border border-danger text-danger" : "border border-line text-ink-muted";
  return <span className={cx("inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-mention font-semibold", classes)}>{children}</span>;
}

export function Pages({ total, limite, decalage, changer }: { total: number; limite: number; decalage: number; changer: (decalage: number) => void }) {
  if (total <= limite) return null;
  const debut = total === 0 ? 0 : decalage + 1;
  const fin = Math.min(total, decalage + limite);
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      <p className="montant text-petit text-ink-muted">
        {entier(debut)} à {entier(fin)} sur {entier(total)}
      </p>
      <div className="flex gap-2">
        <Bouton variante="secondaire" className="min-h-[44px] px-3" disabled={decalage === 0} onClick={() => changer(Math.max(0, decalage - limite))}>
          <ChevronLeft aria-hidden size={18} /> Avant
        </Bouton>
        <Bouton variante="secondaire" className="min-h-[44px] px-3" disabled={fin >= total} onClick={() => changer(decalage + limite)}>
          Après <ChevronRight aria-hidden size={18} />
        </Bouton>
      </div>
    </nav>
  );
}

/** Case de recherche : prévient l'écran 350 ms après la dernière touche. */
export function Recherche({ valeur, changer, exemple, nom }: { valeur: string; changer: (v: string) => void; exemple: string; nom: string }) {
  const [saisie, setSaisie] = useState(valeur);
  const changerRef = useRef(changer);
  changerRef.current = changer;
  useEffect(() => setSaisie(valeur), [valeur]);
  useEffect(() => {
    if (saisie === valeur) return;
    const t = setTimeout(() => changerRef.current(saisie), 350);
    return () => clearTimeout(t);
  }, [saisie, valeur]);
  return (
    <label className="relative block min-w-0">
      <span className="sr-only">{nom}</span>
      <Search aria-hidden size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
      <input type="search" className="champ pl-10" placeholder={exemple} value={saisie} onChange={(e) => setSaisie(e.target.value)} />
    </label>
  );
}

export function Choix({ nom, valeur, changer, options }: { nom: string; valeur: string; changer: (v: string) => void; options: { valeur: string; nom: string }[] }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-mention text-ink-muted">
      {nom}
      <select className="champ" value={valeur} onChange={(e) => changer(e.target.value)}>
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.nom}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TitrePage({ sur, titre, droite }: { sur: string; titre: string; droite?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="text-petit text-ink-muted">{sur}</p>
        <h1 className="titre-lueur text-[24px] lg:text-[28px]">{titre}</h1>
      </div>
      {droite}
    </div>
  );
}
