import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { BoutonsContact, Prudence, Source } from "@/components/travel/voyage/Briques";
import { CarteLigne } from "@/components/travel/voyage/RechercheTransports";
import css from "@/components/travel/voyage/voyage.module.css";
import { nomPays } from "@/lib/travel/continents";
import { lireTransports, MODES, type Lieu } from "@/lib/travel/voyage";

export const revalidate = 3600;

type Params = { params: Promise<{ pays: string }> };

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;
  const nom = nomPays(params.pays);
  return {
    title: `Voyager au ${nom} : car, train, avion, bateau`,
    description: `Les compagnies de transport ${nom === "Cameroun" ? "du" : "de"} ${nom} : gares, aéroports, numéros pour réserver, horaires et tarifs publiés.`,
    alternates: { canonical: `/transports/${params.pays.toLowerCase()}` },
  };
}

const TYPE_LIEU: Record<Lieu["type"], string> = { gare: "Gare", agence: "Agence", aeroport: "Aéroport", port: "Port / gare maritime" };

export default async function PagePaysTransports(props: Params) {
  const params = await props.params;
  const code = params.pays.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) notFound();
  const t = await lireTransports(code);
  if (!t.operateurs.length && !t.lignes.length) notFound();
  const nom = nomPays(code);

  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden" style={{ background: "radial-gradient(110% 90% at 15% 0%, var(--fond-haut), var(--bg) 65%)" }}>
        <EnTetePublic />
        <div className="relative mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-4 pb-8 pt-6">
          <Link href={`/transports?pays=${code}`} className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-semibold text-ink-muted hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> Chercher un trajet
          </Link>
          <div className={`${css.entre} flex items-center gap-4`}>
            <Drapeau code={code} taille={52} />
            <h1 className="titre-lueur font-titre text-[30px] font-bold leading-tight sm:text-[40px]">Voyager : {nom}</h1>
          </div>
          <p className="text-[16px] text-ink-muted">
            {t.operateurs.length} compagnies, {t.lieux.length} gares, agences et aéroports, {t.lignes.length} trajets relevés.
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-8 px-4 pb-10">
        {MODES.map((m) => {
          const ops = t.operateurs.filter((o) => o.mode === m.code);
          if (!ops.length) return null;
          return (
            <section key={m.code} className="flex flex-col gap-3">
              <h2 className="font-titre text-[21px] font-semibold text-ink">
                <span aria-hidden>{m.emoji}</span> {m.nom}
              </h2>
              <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {ops.map((o, i) => {
                  const lieux = t.lieux.filter((l) => l.operateurId === o.id);
                  return (
                    <li key={o.id} className={`${css.entre} carte flex flex-col gap-2 rounded-carte p-4`} style={{ ["--i" as string]: i }}>
                      <p className="font-titre text-[17px] font-semibold text-ink">{o.nom}</p>
                      {o.note ? <p className="text-petit text-ink-muted">{o.note}</p> : null}
                      {!o.telephone ? <p className="text-petit text-ink-muted">Numéro non publié sur Internet.</p> : null}
                      <BoutonsContact telephone={o.telephone} whatsapp={o.whatsapp} site={o.site} nomSite="Site officiel" message="Bonjour, je voudrais des renseignements sur vos trajets, horaires et prix." />
                      {lieux.length ? (
                        <ul className="mt-1 flex flex-col gap-2 border-t border-line pt-2">
                          {lieux.map((l) => (
                            <li key={l.id} className="flex flex-col gap-1 text-petit">
                              <span className="flex items-start gap-2 text-ink">
                                <MapPin size={15} aria-hidden className="mt-0.5 shrink-0 text-[#FFD400]" />
                                <span>
                                  <strong>{l.nom}</strong> ({l.ville}){l.adresse ? ` : ${l.adresse}` : ""}
                                </span>
                              </span>
                              {l.telephone ? <BoutonsContact telephone={l.telephone} /> : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <Source url={o.sourceUrl} date={o.verifieLe} />
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        {t.lieux.some((l) => !l.operateurId) ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-titre text-[21px] font-semibold text-ink">Gares, aéroports et ports</h2>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {t.lieux
                .filter((l) => !l.operateurId)
                .map((l, i) => (
                  <li key={l.id} className={`${css.entre} carte flex flex-col gap-2 rounded-carte p-4`} style={{ ["--i" as string]: i }}>
                    <p className="text-mention font-semibold uppercase tracking-wide text-[#FFD400]">{TYPE_LIEU[l.type]}</p>
                    <p className="font-semibold text-ink">
                      {l.nom} ({l.ville})
                    </p>
                    {l.adresse ? <p className="text-petit text-ink-muted">{l.adresse}</p> : null}
                    <BoutonsContact telephone={l.telephone} />
                    <Source url={l.sourceUrl} date={l.verifieLe} />
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h2 className="font-titre text-[21px] font-semibold text-ink">Tous les trajets relevés</h2>
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {t.lignes.map((l, i) => (
              <CarteLigne key={l.id} l={l} t={t} i={i} />
            ))}
          </ul>
        </section>

        <Prudence>Les tarifs affichés sont ceux publiés sur Internet à la date indiquée : appelez toujours la compagnie avant de partir.</Prudence>
        <PiedPublic />
      </main>
    </div>
  );
}
