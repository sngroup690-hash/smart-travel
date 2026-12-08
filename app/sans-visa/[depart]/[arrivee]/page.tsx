import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, FileText, Landmark, Plane, Receipt } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { BoutonsContact, EtatRegle, Prudence, Source } from "@/components/travel/voyage/Briques";
import css from "@/components/travel/voyage/voyage.module.css";
import { DEPARTS_VOYAGE, nomPays } from "@/lib/travel/continents";
import { dateFr, lienPrixVol, lireContactsPour, lireRegle1, REGIMES, type ContactVisa } from "@/lib/travel/voyage";

export const revalidate = 3600;

type Params = { params: Promise<{ depart: string; arrivee: string }> };

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;
  const d = params.depart.toUpperCase();
  const a = params.arrivee.toUpperCase();
  const r = await lireRegle1(d, a);
  const titre = `${nomPays(a)} depuis ${nomPays(d)} : visa, durée, frais`;
  return {
    title: titre,
    description: r ? `${REGIMES.find((x) => x.code === r.regime)?.nom}${r.dureeJours ? `, ${r.dureeJours} jours` : ""}. Papiers, frais, contacts et source officielle.` : titre,
    alternates: { canonical: `/sans-visa/${params.depart.toLowerCase()}/${params.arrivee.toLowerCase()}` },
  };
}

const TYPES: Record<ContactVisa["type"], string> = {
  immigration: "Immigration (site officiel)",
  evisa: "Visa en ligne (site officiel)",
  ambassade: "Ambassade",
  tourisme: "Office du tourisme",
  agence: "Agence",
};

export default async function FicheSansVisa(props: Params) {
  const params = await props.params;
  const depart = params.depart.toUpperCase();
  const arrivee = params.arrivee.toUpperCase();
  const [regle, contacts] = await Promise.all([lireRegle1(depart, arrivee), lireContactsPour(depart, arrivee)]);
  if (!regle) notFound();
  const info = REGIMES.find((r) => r.code === regle.regime)!;
  const capitale = DEPARTS_VOYAGE.find((p) => p.code === depart)?.capitale ?? nomPays(depart);

  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden" style={{ background: `radial-gradient(110% 90% at 15% 0%, ${info.couleur}33, var(--bg) 65%)` }}>
        <EnTetePublic />
        <div className="relative mx-auto flex w-full max-w-[860px] flex-col gap-4 px-4 pb-8 pt-6">
          <Link href={`/sans-visa?depart=${depart}`} className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-semibold text-ink-muted hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> Tous les pays depuis {nomPays(depart)}
          </Link>
          <div className={`${css.entre} flex items-center gap-4`}>
            <Drapeau code={arrivee} taille={56} />
            <div className="min-w-0">
              <p className="text-petit text-ink-muted">Depuis {nomPays(depart)}</p>
              <h1 className="titre-lueur font-titre text-[30px] font-bold leading-tight sm:text-[40px]">{regle.nom}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${css.pouls} rounded-full px-3 py-1 text-petit font-bold`} style={{ background: info.couleur, color: "#04130b" }}>
              {info.nom}
            </span>
            <EtatRegle officiel={regle.officiel} aReverifier={regle.aReverifier} />
          </div>
          <p className="max-w-[640px] text-[16px] text-ink-muted">{info.explication}</p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[860px] flex-col gap-4 px-4 pb-10">
        <section className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
          {[
            { Icone: CalendarDays, titre: "Durée autorisée", valeur: regle.dureeJours ? `${regle.dureeJours} jours` : "Non affichée : demandez à l'ambassade" },
            { Icone: Receipt, titre: "Frais d'entrée", valeur: regle.fraisTexte ?? "Non affichés : appelez l'ambassade" },
            { Icone: FileText, titre: "Papiers", valeur: regle.papiers ?? "Passeport valable au moins 6 mois (à confirmer)" },
          ].map(({ Icone, titre, valeur }, i) => (
            <div key={titre} className={`${css.entre} carte flex flex-col gap-1 rounded-carte p-4`} style={{ ["--i" as string]: i + 1 }}>
              <Icone size={20} aria-hidden className="text-[#FFD400]" />
              <p className="text-mention font-semibold uppercase tracking-wide text-ink-muted">{titre}</p>
              <p className="text-[16px] font-semibold text-ink">{valeur}</p>
            </div>
          ))}
        </section>

        {regle.note ? <Prudence>{regle.note}</Prudence> : null}

        {regle.portailUrl ? (
          <a href={regle.portailUrl} target="_blank" rel="noopener noreferrer" className="carte-phare flex min-h-[56px] items-center gap-3 rounded-carte p-4 text-ink hover:opacity-95">
            <Landmark size={22} aria-hidden className="text-[#FFD400]" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Site officiel de l&apos;entrée au pays</span>
              <span className="block truncate text-mention text-ink-muted">{regle.portailUrl.replace(/^https?:\/\//, "")}</span>
            </span>
            <span aria-hidden>→</span>
          </a>
        ) : null}

        <section className="carte flex flex-col gap-3 rounded-carte p-4">
          <h2 className="font-titre text-[19px] font-semibold text-ink">Le billet pour y aller</h2>
          <p className="text-petit text-ink-muted">
            Le prix d&apos;un billet change chaque jour : nous n&apos;affichons pas de prix inventé. Regardez le prix du jour au départ de {capitale}, puis faites acheter votre billet par une agence partenaire (avec la réduction
            Smart TRAVEL).
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={lienPrixVol(capitale, arrivee)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-4 text-[15px] font-semibold text-ink hover:border-green-600">
              Voir le prix du jour
            </a>
            <Link href="/billet" className="bouton-or inline-flex min-h-[48px] items-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
              <Plane size={18} aria-hidden /> Acheter mon billet
            </Link>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-titre text-[19px] font-semibold text-ink">Contacts utiles</h2>
          {contacts.length ? (
            <ul className="flex flex-col gap-3">
              {contacts.map((c, i) => (
                <li key={c.id} className={`${css.entre} carte flex flex-col gap-2 rounded-carte p-4`} style={{ ["--i" as string]: i }}>
                  <p className="text-mention font-semibold uppercase tracking-wide text-[#FFD400]">{TYPES[c.type]}</p>
                  <p className="font-semibold text-ink">{c.nom}</p>
                  {c.adresse || c.ville ? <p className="text-petit text-ink-muted">{[c.adresse, c.ville].filter(Boolean).join(", ")}</p> : null}
                  {c.fraisTexte ? <p className="text-petit text-ink">Ce qu&apos;affiche le site : {c.fraisTexte}</p> : null}
                  {c.note ? <p className="text-mention text-ink-muted">{c.note}</p> : null}
                  {!c.telephone && c.type === "ambassade" ? <p className="text-petit text-ink-muted">Numéro non affiché sur la source : passez par le site.</p> : null}
                  <BoutonsContact telephone={c.telephone} whatsapp={c.whatsapp} site={c.site} nomSite="Site officiel" message="Bonjour, je prépare un voyage et j'aimerais un renseignement sur l'entrée dans votre pays." />
                  <Source url={c.sourceUrl} date={c.verifieLe} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="carte rounded-carte p-4 text-petit text-ink-muted">Contacts pas encore vérifiés pour ce pays. Demandez à notre conseiller dans votre espace.</p>
          )}
        </section>

        <div className="flex flex-col gap-1">
          <Source url={regle.sourceUrl} nom={regle.sourceNom} date={regle.verifieLe} />
          <p className="text-mention text-ink-muted">Fiche vérifiée le {dateFr(regle.verifieLe)}.</p>
        </div>
        <Prudence>
          Avant d&apos;acheter le billet, vérifiez la règle avec la compagnie aérienne et l&apos;ambassade : elles ont le dernier mot. Smart TRAVEL ne délivre pas de visa et n&apos;en promet aucun.
        </Prudence>
        <PiedPublic />
      </main>
    </div>
  );
}
