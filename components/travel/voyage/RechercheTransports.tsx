"use client";

// Recherche « De … vers … » dans un pays : toutes les façons d'y aller (car, train, avion, bateau),
// avec l'opérateur, la durée, les horaires, le tarif publié (ou « non affiché, appeler ») et les boutons de contact.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { cx } from "@/components/ui/base";
import { dateFr, formatTarif, MODES, simple, type LigneTransport, type Mode, type Transports } from "@/lib/travel/voyage";
import { BoutonsContact, Source } from "./Briques";
import { Reserver } from "./Reserver";
import css from "./voyage.module.css";

export function CarteLigne({ l, t, i = 0 }: { l: LigneTransport; t: Transports; i?: number }) {
  const op = t.operateurs.find((o) => o.id === l.operateurId) ?? null;
  const mode = MODES.find((m) => m.code === l.mode)!;
  const tarif = formatTarif(l);
  const depart = t.lieux.find((x) => x.operateurId && x.operateurId === l.operateurId && simple(x.ville) === simple(l.de));
  const tel = depart?.telephone ?? op?.telephone ?? null;
  return (
    <li className={cx(css.entre, "carte flex flex-col gap-2 rounded-carte p-4")} style={{ ["--i" as string]: i }}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="text-[26px] leading-none">
          {mode.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-titre text-[17px] font-semibold text-ink">
            {l.de} → {l.vers}
          </p>
          <p className="text-petit text-ink-muted">
            {mode.nom} · {op?.nom ?? l.compagnies ?? "Plusieurs compagnies"}
          </p>
          {op?.partenaire ? (
            <p className="mt-1 inline-flex rounded-full bg-[#FFD400] px-2 py-0.5 text-mention font-bold text-[#1a1500]">Partenaire Smart TRAVEL{op.reductionFcfa > 0 ? ` · −${new Intl.NumberFormat("fr-FR").format(op.reductionFcfa)} F` : ""}</p>
          ) : null}
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-1 text-petit min-[420px]:grid-cols-2">
        <div>
          <dt className="text-mention text-ink-muted">Durée</dt>
          <dd className="text-ink">{l.duree ?? "Non affichée"}</dd>
        </div>
        <div>
          <dt className="text-mention text-ink-muted">Tarif</dt>
          <dd className="font-semibold text-[#FFD400]">{tarif ?? (tel ? `Tarif non affiché, appeler le ${tel}` : "Tarif non affiché, demander à l'agence")}</dd>
          {tarif && l.tarifDate ? <dd className="text-mention text-ink-muted">Tarif publié en {dateFr(l.tarifDate)} : il a pu changer</dd> : null}
        </div>
        {l.horaires ? (
          <div className="min-[420px]:col-span-2">
            <dt className="text-mention text-ink-muted">Horaires</dt>
            <dd className="text-ink">{l.horaires}</dd>
          </div>
        ) : null}
        {l.tarifTexte && tarif !== l.tarifTexte ? (
          <div className="min-[420px]:col-span-2">
            <dt className="text-mention text-ink-muted">Détail</dt>
            <dd className="text-ink-muted">{l.tarifTexte}</dd>
          </div>
        ) : null}
        {depart ? (
          <div className="min-[420px]:col-span-2">
            <dt className="text-mention text-ink-muted">Départ</dt>
            <dd className="text-ink">
              {depart.nom}
              {depart.adresse ? `, ${depart.adresse}` : ""}
            </dd>
          </div>
        ) : null}
      </dl>
      {op?.partenaire ? <Reserver operateurId={op.id} ligneId={l.id} de={l.de} vers={l.vers} reduction={op.reductionFcfa} /> : null}
      <BoutonsContact telephone={tel} whatsapp={op?.whatsapp} site={op?.site} nomSite="Réserver en ligne" message={`Bonjour, je voudrais réserver un trajet ${l.de} → ${l.vers}. Quels sont les horaires et le prix ?`} />
      <Source url={l.sourceUrl} date={l.verifieLe} />
      {op && !op.partenaire && !tarif ? (
        <a href="/transporteurs" className="text-mention text-ink-muted underline">
          Vous êtes {op.nom} ? Affichez vos tarifs gratuitement
        </a>
      ) : null}
    </li>
  );
}

const VIDE: Transports = { operateurs: [], lieux: [], lignes: [] };

// La page n'envoie que les trajets du pays affiché (la page pesait 366 Ko avec les 24 pays) ; les autres pays sont
// chargés à la demande, une seule fois chacun.
export function RechercheTransports({ t: initial, pays, paysDispo }: { t: Transports; pays: string; paysDispo: { code: string; nom: string }[] }) {
  const [code, setCode] = useState(pays);
  const [parPays, setParPays] = useState<Record<string, Transports>>({ [pays]: initial });
  const [charge, setCharge] = useState(false);
  const t = useMemo(() => parPays[code] ?? VIDE, [parPays, code]);
  useEffect(() => {
    if (parPays[code]) return;
    let vivant = true;
    setCharge(true);
    fetch(`/api/transports?pays=${code}`)
      .then((r) => (r.ok ? (r.json() as Promise<Transports>) : null))
      .then((d) => vivant && d && setParPays((x) => ({ ...x, [code]: d })))
      .catch(() => undefined)
      .finally(() => vivant && setCharge(false));
    return () => {
      vivant = false;
    };
  }, [code, parPays]);
  const [de, setDe] = useState("");
  const [vers, setVers] = useState("");
  const [mode, setMode] = useState<Mode | "tous">("tous");

  const lignes = useMemo(() => t.lignes.filter((l) => l.pays === code), [t, code]);
  const villes = useMemo(() => [...new Set(lignes.flatMap((l) => [l.de, l.vers]))].sort((a, b) => a.localeCompare(b, "fr")), [lignes]);
  const trouvees = useMemo(() => {
    const a = simple(de);
    const b = simple(vers);
    return lignes
      .filter((l) => mode === "tous" || l.mode === mode)
      .filter((l) => {
        const x = simple(l.de);
        const y = simple(l.vers);
        // Les trajets se font dans les deux sens : Yaoundé → Douala trouve aussi la ligne Douala → Yaoundé.
        const sens1 = (!a || x.includes(a)) && (!b || y.includes(b));
        const sens2 = (!a || y.includes(a)) && (!b || x.includes(b));
        return sens1 || sens2;
      });
  }, [lignes, de, vers, mode]);

  return (
    <div className="flex flex-col gap-5">
      <div className="carte-phare flex flex-col gap-3 rounded-carte p-4">
        <div role="group" aria-label="Pays" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {paysDispo.map((p) => (
            <button
              key={p.code}
              type="button"
              aria-pressed={code === p.code}
              onClick={() => {
                setCode(p.code);
                setDe("");
                setVers("");
              }}
              className={cx(
                "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-3 text-petit font-semibold transition-colors",
                code === p.code ? "border-[#FFD400] bg-[#FFD400] text-[#1a1500]" : "border-line text-ink-muted hover:text-ink",
              )}
            >
              <Drapeau code={p.code} taille={18} /> {p.nom}
            </button>
          ))}
          {charge && (
            <span role="status" className="inline-flex min-h-[44px] shrink-0 items-center px-2 text-petit text-ink-muted">
              Chargement des trajets…
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-petit font-semibold text-ink">De</span>
            <input list="villes-transport" className="champ min-h-[48px] w-full rounded-champ px-3 text-[16px]" placeholder="Ville de départ" value={de} onChange={(e) => setDe(e.target.value)} />
          </label>
          <button
            type="button"
            aria-label="Inverser départ et arrivée"
            onClick={() => {
              setDe(vers);
              setVers(de);
            }}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center self-center rounded-full border border-line text-ink hover:border-green-600 sm:self-end"
          >
            <ArrowRightLeft size={18} aria-hidden />
          </button>
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-petit font-semibold text-ink">Vers</span>
            <input list="villes-transport" className="champ min-h-[48px] w-full rounded-champ px-3 text-[16px]" placeholder="Ville d'arrivée" value={vers} onChange={(e) => setVers(e.target.value)} />
          </label>
          <datalist id="villes-transport">
            {villes.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </div>
        <div role="group" aria-label="Moyen de transport" className="-mx-1 flex gap-2 overflow-x-auto px-1">
          {[{ code: "tous" as const, nom: "Tous", emoji: "🧭" }, ...MODES].map((m) => (
            <button
              key={m.code}
              type="button"
              aria-pressed={mode === m.code}
              onClick={() => setMode(m.code)}
              className={cx(
                "inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full border px-3 text-mention font-semibold transition-colors",
                mode === m.code ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted hover:text-ink",
              )}
            >
              <span aria-hidden>{m.emoji}</span> {m.nom}
            </button>
          ))}
        </div>
      </div>

      <p className="text-petit text-ink-muted">
        {trouvees.length} trajet{trouvees.length > 1 ? "s" : ""} trouvé{trouvees.length > 1 ? "s" : ""}.{" "}
        <Link href={`/transports/${code.toLowerCase()}`} className="font-semibold text-green-700 underline">
          Voir toutes les compagnies, gares et aéroports du pays
        </Link>
      </p>

      {trouvees.length ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {trouvees.map((l, i) => (
            <CarteLigne key={l.id} l={l} t={t} i={i} />
          ))}
        </ul>
      ) : (
        <p className="carte rounded-carte p-4 text-petit text-ink-muted">
          Pas encore de trajet relevé entre ces deux villes. Regardez la page du pays pour appeler directement les compagnies.
        </p>
      )}
    </div>
  );
}
