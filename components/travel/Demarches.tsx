"use client";

// Démarches locales : les papiers à réunir au pays de départ, et où aller (carte + annuaire).

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Clock, ExternalLink, FileText, Globe, LocateFixed, Lock, MapPin, Navigation, Phone, TriangleAlert } from "lucide-react";
import { Bouton, Carte, Puce, cx } from "@/components/ui/base";
import type { TitresDemarches } from "@/lib/travel/base";
import { ecrire } from "@/lib/travel/devises";
import { distanceKm, ecrireDistance, lienItineraire, type Position } from "@/lib/travel/distance";
import { DEPARTS_COMPLETS, destination as trouverDestination, paysDepart } from "@/lib/travel/pays";
import type { Demarche, Point } from "@/lib/travel/types";
import { CarteLieux } from "./CarteLieux";
import { useSession } from "./Session";

const CATEGORIES: Record<string, string> = {
  AMBASSADE: "Ambassades",
  CENTRE_VISA: "Centres de visas",
  PASSEPORT: "Passeport",
  LEGALISATION: "Légalisation",
  TEST_LANGUE: "Tests de langue",
  MEDECIN: "Médecins agréés",
  TRADUCTEUR: "Traducteurs",
  BANQUE: "Banques",
};

function FicheDemarche({ d }: { d: Demarche }) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <li className="carte rounded-carte">
      <button type="button" className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={ouverte} onClick={() => setOuverte((o) => !o)}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <FileText aria-hidden size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">{d.titre}</span>
          <span className="montant block text-mention text-ink-muted">
            {d.cout && d.cout.montant !== null ? ecrire(d.cout.montant, d.cout.devise) : "Coût variable"}
            {d.delai ? ` · ${d.delai}` : ""}
          </span>
        </span>
        <ChevronDown aria-hidden size={20} className={cx("shrink-0 text-ink-muted transition-transform", ouverte && "rotate-180")} />
      </button>
      {ouverte ? (
        <div className="flex flex-col gap-3 border-t border-line px-4 pb-4 pt-3 text-petit">
          {d.description ? <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{d.description}</p> : null}
          {d.cout?.detail ? <p className="text-ink-muted">{d.cout.detail}</p> : null}
          {d.ou ? (
            <p className="flex items-start gap-2 text-ink">
              <MapPin aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              {d.ou}
            </p>
          ) : null}
          {d.pieces.length ? (
            <div>
              <p className="mb-1 font-semibold text-ink">Pièces à apporter</p>
              <ul className="flex flex-col gap-1 pl-5 text-ink-muted">
                {d.pieces.map((p) => (
                  <li key={p} className="list-disc">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {d.pieges.length ? (
            <div className="rounded-champ bg-yellow-100 p-3">
              <p className="mb-1 flex items-center gap-2 font-semibold text-ink">
                <TriangleAlert aria-hidden size={16} className="text-yellow-500" /> Pièges à éviter
              </p>
              <ul className="flex flex-col gap-1 pl-5 text-ink">
                {d.pieges.map((p) => (
                  <li key={p} className="list-disc">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {d.enLigne ? (
              <a href={d.enLigne} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-1 font-medium text-green-700 underline">
                <Globe aria-hidden size={14} /> Site officiel
              </a>
            ) : null}
            {d.sources.slice(0, 3).map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-1 text-ink-muted underline">
                Source {i + 1} <ExternalLink aria-hidden size={12} />
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function Demarches() {
  const s = useSession();
  const pays = s.reponses.paysDepart ?? "CM";
  const nomPays = paysDepart(pays)?.nom ?? "";
  const dest = trouverDestination(s.reponses.destination);
  const [onglet, setOnglet] = useState<"lieux" | "papiers">("lieux");
  const [points, setPoints] = useState<Point[]>([]);
  const [demarches, setDemarches] = useState<Demarche[]>([]);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [categorie, setCategorie] = useState<string>("");
  const [pourMoi, setPourMoi] = useState(true);
  const [position, setPosition] = useState<Position | null>(null);
  const [geo, setGeo] = useState<"" | "en-cours" | "refus">("");
  const [choisi, setChoisi] = useState<string | null>(null);
  /** Non nul quand le détail est fermé pour cette personne : il ne reste que les titres. */
  const [verrou, setVerrou] = useState<TitresDemarches | null>(null);

  // Le détail est réservé à l'essai et aux formules payantes : la base le dit, et ne rend sinon que les titres.
  const niveau = s.abonnement?.acces ?? "";
  useEffect(() => {
    let vivant = true;
    setEtat("en-cours");
    import("@/lib/travel/base")
      .then(async ({ lirePoints, lireDemarches, lireTitresDemarches }) => {
        const titres = await lireTitresDemarches(pays);
        if (!titres.ouvert) return { titres, p: [] as Point[], d: [] as Demarche[] };
        const [p, d] = await Promise.all([lirePoints(pays), lireDemarches(pays)]);
        return { titres: null, p, d };
      })
      .then(({ titres, p, d }) => {
        if (!vivant) return;
        setVerrou(titres);
        setPoints(p);
        setDemarches(d);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
    // `niveau` : après un paiement, l'écran se rouvre tout seul.
  }, [pays, niveau]);

  const visibles = useMemo(() => {
    const liste = points.filter((p) => (!categorie || p.categorie === categorie) && (!pourMoi || !dest || p.paysConcernes.length === 0 || p.paysConcernes.includes(dest.code)));
    const avecDistance = liste.map((p) => ({ p, km: position && p.latitude !== null && p.longitude !== null ? distanceKm(position, { latitude: p.latitude, longitude: p.longitude }) : null }));
    const maVille = (s.reponses.villeDepart ?? "").toLowerCase();
    return avecDistance.sort((a, b) => {
      if (a.km !== null && b.km !== null) return a.km - b.km;
      if (a.km !== null) return -1;
      if (b.km !== null) return 1;
      const va = a.p.ville.toLowerCase() === maVille ? 0 : 1;
      const vb = b.p.ville.toLowerCase() === maVille ? 0 : 1;
      return va - vb || a.p.nom.localeCompare(b.p.nom, "fr");
    });
  }, [points, categorie, pourMoi, dest, position, s.reponses.villeDepart]);

  const categoriesPresentes = useMemo(() => Object.keys(CATEGORIES).filter((c) => points.some((p) => p.categorie === c)), [points]);

  function meLocaliser() {
    if (!("geolocation" in navigator)) return setGeo("refus");
    setGeo("en-cours");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setGeo("");
      },
      () => setGeo("refus"),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
    );
  }

  // Essai terminé, sans formule : les titres seulement, et le chemin vers la formule Essentiel.
  if (etat === "" && verrou) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-petit text-ink-muted">Démarches locales · {nomPays}</p>
          <h1 className="titre-lueur text-[24px]">Où aller, et combien ça coûte</h1>
        </div>
        <Carte phare className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-[16px] font-semibold text-ink">
            <Lock aria-hidden size={18} className="shrink-0 text-yellow-500" /> Réservé à la formule Essentiel
          </p>
          <p className="text-petit text-ink-muted">
            Votre essai est terminé. Les adresses, les prix, les pièces à réunir et les pièges de chaque démarche s&apos;ouvrent avec la formule Essentiel.
          </p>
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Voir les formules
          </Link>
        </Carte>
        {verrou.demarches.length > 0 ? (
          <Carte>
            <h2 className="mb-3 text-[16px] text-ink">Les démarches à prévoir</h2>
            <ol className="flex flex-col gap-2">
              {verrou.demarches.map((d, i) => (
                <li key={d.code || d.titre} className="flex items-start gap-3 text-petit text-ink">
                  <span className="montant flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-mention font-semibold text-green-700">{i + 1}</span>
                  <span className="min-w-0 flex-1">{d.titre}</span>
                  <Lock aria-hidden size={14} className="mt-0.5 shrink-0 text-ink-muted" />
                </li>
              ))}
            </ol>
          </Carte>
        ) : null}
        {verrou.lieux > 0 ? (
          <p className="text-petit text-ink-muted">
            L&apos;annuaire compte aussi <span className="montant font-semibold text-ink">{verrou.lieux}</span> {verrou.lieux > 1 ? "lieux vérifiés" : "lieu vérifié"} (ambassades, centres de visas, médecins agréés, traducteurs),
            avec la carte.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">Démarches locales · {nomPays}</p>
        <h1 className="titre-lueur text-[24px]">Où aller, et combien ça coûte</h1>
      </div>

      <div role="tablist" aria-label="Rubriques" className="grid grid-cols-2 gap-1 rounded-champ bg-white p-1">
        {(
          [
            ["lieux", "Où aller"],
            ["papiers", "Papiers à réunir"],
          ] as const
        ).map(([cle, nom]) => (
          <button key={cle} role="tab" type="button" aria-selected={onglet === cle} onClick={() => setOnglet(cle)} className={cx("min-h-[44px] rounded-[10px] px-2 text-petit font-semibold", onglet === cle ? "bg-green-100 text-green-700" : "text-ink-muted")}>
            {nom}
          </button>
        ))}
      </div>

      {etat === "en-cours" ? <div className="carte h-[220px] animate-pulse rounded-carte" aria-busy /> : null}
      {etat === "erreur" ? (
        <Carte>
          <p className="text-petit text-ink">Pas de connexion. L&apos;annuaire se chargera dès le retour du réseau.</p>
        </Carte>
      ) : null}

      {etat === "" && !DEPARTS_COMPLETS.includes(pays) && points.length === 0 && demarches.length === 0 ? (
        <Carte className="flex flex-col gap-2">
          <p className="font-semibold text-ink">L&apos;annuaire {nomPays} est en préparation</p>
          <p className="text-petit text-ink-muted">Nous vérifions une à une les adresses et les prix avant de les publier. Le Cameroun est ouvert ; les autres pays suivent. Votre feuille de route, elle, est déjà disponible.</p>
        </Carte>
      ) : null}

      {etat === "" && onglet === "lieux" && points.length > 0 ? (
        <>
          <CarteLieux points={visibles.map((v) => v.p)} position={position} choisi={choisi} surChoix={setChoisi} />
          <div className="flex flex-wrap items-center gap-2">
            <Bouton variante="secondaire" onClick={meLocaliser} disabled={geo === "en-cours"} className="min-h-[44px]">
              <LocateFixed aria-hidden size={16} /> {geo === "en-cours" ? "Recherche" : position ? "Position trouvée" : "Le plus proche de moi"}
            </Bouton>
            {dest ? (
              <Puce active={pourMoi} onClick={() => setPourMoi((v) => !v)}>
                Utiles pour : {dest.nom}
              </Puce>
            ) : null}
          </div>
          {geo === "refus" ? <p className="text-mention text-ink-muted">Position non disponible. Les lieux de votre ville sont affichés en premier.</p> : null}
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <Puce active={categorie === ""} onClick={() => setCategorie("")} className="shrink-0">
              Tout
            </Puce>
            {categoriesPresentes.map((c) => (
              <Puce key={c} active={categorie === c} onClick={() => setCategorie(c)} className="shrink-0">
                {CATEGORIES[c]}
              </Puce>
            ))}
          </div>
          <ul className="flex flex-col gap-3">
            {visibles.map(({ p, km }) => (
              <li key={p.id} className={cx("rounded-carte p-4", choisi === p.id ? "carte-phare" : "carte")}>
                <div className="flex items-start justify-between gap-3">
                  <button type="button" className="min-w-0 text-left" onClick={() => setChoisi(p.id)}>
                    <span className="block text-mention uppercase tracking-wide text-green-700">
                      {CATEGORIES[p.categorie] ?? p.categorie} · {p.ville}
                    </span>
                    <span className="block text-[15px] font-semibold text-ink">{p.nom}</span>
                  </button>
                  {km !== null ? <span className="montant shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-mention font-semibold text-green-700">{ecrireDistance(km)}</span> : null}
                </div>
                {p.adresse ? (
                  <p className="mt-1 flex items-start gap-2 text-petit text-ink-muted">
                    <MapPin aria-hidden size={15} className="mt-0.5 shrink-0" />
                    {p.adresse}
                  </p>
                ) : null}
                {p.horaires ? (
                  <p className="mt-1 flex items-start gap-2 text-petit text-ink-muted">
                    <Clock aria-hidden size={15} className="mt-0.5 shrink-0" />
                    {p.horaires}
                  </p>
                ) : null}
                {p.note ? <p className="mt-2 text-petit text-ink">{p.note}</p> : null}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-petit">
                  <a href={lienItineraire(p)} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-1 font-medium text-green-700 underline">
                    <Navigation aria-hidden size={14} /> Itinéraire
                  </a>
                  {p.telephone ? (
                    <a href={`tel:${p.telephone.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-[40px] items-center gap-1 font-medium text-green-700 underline">
                      <Phone aria-hidden size={14} /> {p.telephone}
                    </a>
                  ) : null}
                  {p.site ? (
                    <a href={p.site} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-1 font-medium text-green-700 underline">
                      <Globe aria-hidden size={14} /> Site
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {visibles.length === 0 ? <p className="text-petit text-ink-muted">Aucun lieu dans cette rubrique pour l&apos;instant.</p> : null}
        </>
      ) : null}

      {etat === "" && onglet === "papiers" && demarches.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {demarches.map((d) => (
            <FicheDemarche key={d.code} d={d} />
          ))}
        </ul>
      ) : null}
      {etat === "" && onglet === "papiers" && demarches.length === 0 && DEPARTS_COMPLETS.includes(pays) ? <p className="text-petit text-ink-muted">Les fiches arrivent.</p> : null}
      {etat === "" && onglet === "lieux" && points.length === 0 && DEPARTS_COMPLETS.includes(pays) ? <p className="text-petit text-ink-muted">Les adresses arrivent.</p> : null}
    </div>
  );
}
