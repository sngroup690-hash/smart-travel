"use client";

// Liste des pays d'arrivée pour un pays de départ, rangés par régime (sans visa, à l'arrivée, e-visa…),
// avec filtre par continent et recherche. Le changement de pays de départ recharge la page (lien partageable).

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { cx } from "@/components/ui/base";
import { CONTINENTS, type Continent } from "@/lib/travel/continents";
import { REGIMES, simple, type Regime, type RegleVisa } from "@/lib/travel/voyage";
import { EtatRegle } from "./Briques";
import css from "./voyage.module.css";

export function ListeSansVisa({ regles, depart, departs }: { regles: RegleVisa[]; depart: string; departs: { code: string; nom: string }[] }) {
  const router = useRouter();
  const [regime, setRegime] = useState<Regime>("libre");
  const [continent, setContinent] = useState<Continent | "tous">("tous");
  const [cherche, setCherche] = useState("");

  const compte = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of regles) c[r.regime] = (c[r.regime] ?? 0) + 1;
    return c;
  }, [regles]);

  const visibles = useMemo(() => {
    const q = simple(cherche);
    return regles
      .filter((r) => (q ? simple(r.nom).includes(q) : r.regime === regime))
      .filter((r) => continent === "tous" || r.continent === continent)
      .sort((a, b) => Number(b.officiel) - Number(a.officiel) || (a.continent === "afrique" ? -1 : 0) - (b.continent === "afrique" ? -1 : 0) || a.nom.localeCompare(b.nom, "fr"));
  }, [regles, regime, continent, cherche]);

  const info = REGIMES.find((r) => r.code === regime)!;

  return (
    <div className="flex flex-col gap-5">
      <div className="carte-phare flex flex-col gap-3 rounded-carte p-4 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-petit font-semibold text-ink">Je pars de</span>
          <select
            className="champ min-h-[48px] w-full rounded-champ px-3 text-[16px]"
            value={depart}
            onChange={(e) => router.push(`/sans-visa?depart=${e.target.value}`, { scroll: false })}
          >
            {departs.map((d) => (
              <option key={d.code} value={d.code}>
                {d.nom}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-petit font-semibold text-ink">Chercher un pays</span>
          <span className="relative">
            <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              className="champ min-h-[48px] w-full rounded-champ pl-10 pr-3 text-[16px]"
              placeholder="Ex. Rwanda, Maroc, Brésil…"
              value={cherche}
              onChange={(e) => setCherche(e.target.value)}
            />
          </span>
        </label>
      </div>

      {!cherche ? (
        <div role="group" aria-label="Type d'entrée" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {REGIMES.map((r) => (
            <button
              key={r.code}
              type="button"
              aria-pressed={regime === r.code}
              onClick={() => setRegime(r.code)}
              className={cx(css.onglet, "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-petit font-semibold")}
              style={regime === r.code ? { background: r.couleur, borderColor: r.couleur, color: "#04130b" } : { borderColor: "var(--line)" }}
            >
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: regime === r.code ? "#04130b" : r.couleur }} />
              {r.court}
              <span className="rounded-full bg-[rgb(0_0_0/0.18)] px-2 text-mention">{compte[r.code] ?? 0}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div role="group" aria-label="Continent" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ code: "tous" as const, nom: "Tous les continents" }, ...CONTINENTS].map((c) => (
          <button
            key={c.code}
            type="button"
            aria-pressed={continent === c.code}
            onClick={() => setContinent(c.code)}
            className={cx(
              "inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-3 text-mention font-semibold transition-colors",
              continent === c.code ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted hover:text-ink",
            )}
          >
            {c.nom}
          </button>
        ))}
      </div>

      {!cherche ? <p className="text-petit text-ink-muted">{info.explication}</p> : null}

      {visibles.length ? (
        <ul className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3">
          {visibles.map((r, i) => {
            const couleur = REGIMES.find((x) => x.code === r.regime)!.couleur;
            return (
              <li key={r.arrivee} className={css.entre} style={{ ["--i" as string]: i }}>
                <Link
                  href={`/sans-visa/${depart.toLowerCase()}/${r.arrivee.toLowerCase()}`}
                  className={cx(css.carte, "carte flex h-full flex-col gap-2 rounded-carte border border-transparent p-4")}
                  style={{ ["--couleur" as string]: couleur }}
                >
                  <span className="flex items-center gap-3">
                    <Drapeau code={r.arrivee} taille={28} />
                    <span className="min-w-0 flex-1 truncate font-titre text-[17px] font-semibold text-ink">{r.nom}</span>
                    <EtatRegle officiel={r.officiel} aReverifier={r.aReverifier} />
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-petit">
                    <span className="rounded-full px-2 py-0.5 text-mention font-semibold" style={{ background: couleur, color: "#04130b" }}>
                      {REGIMES.find((x) => x.code === r.regime)!.court}
                    </span>
                    <span className="text-ink">{r.dureeJours ? `${r.dureeJours} jours` : "Durée : se renseigner"}</span>
                    {r.fraisTexte ? <span className="text-ink-muted">· {r.fraisTexte}</span> : null}
                  </span>
                  <span className="mt-auto text-mention font-semibold text-green-700">Voir la fiche, les frais et les contacts →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="carte rounded-carte p-4 text-petit text-ink-muted">Aucun pays dans ce choix. Essayez un autre continent ou un autre type d&apos;entrée.</p>
      )}
    </div>
  );
}
