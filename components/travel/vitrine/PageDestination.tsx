// Page publique d'une destination : donner envie de partir, avec des opportunités réelles et vérifiées.
// Tout chiffre affiché vient de la base, avec sa source ; les offres d'emploi sont celles que le relais collecte en direct.

import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Award, BadgeCheck, Briefcase, Camera, Clock, GraduationCap, Languages, Plane, Rocket, ShieldAlert, Sparkles, Wallet } from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { NOM } from "@/components/travel/Coque";
import { LienBillet } from "@/components/travel/agences/Champs";
import { cx } from "@/components/ui/base";
import { dateCourte } from "@/lib/travel/conseiller";
import {
  ecrireChiffre,
  ecrireMontantPublic,
  ecrireNombre,
  NOMS_PROJETS,
  NOMS_TYPES,
  versLePays,
  type DestinationPublique,
  type ResumeDestination,
  type TypeOpportunite,
} from "@/lib/travel/vitrine";
import type { Projet } from "@/lib/travel/types";
import { BoutonDepart, Compteur, Reveler } from "./Animations";
import { CartePays, CreditPhoto, FondPays, TitreAnime, TrajetAnime } from "./Elements";
import { EnTetePublic, PiedPublic } from "./Coque";
import css from "./animations.module.css";

const ICONES_TYPE: Record<TypeOpportunite, typeof Briefcase> = { travail: Briefcase, etudes: GraduationCap, bourse: Award, apres_etudes: Rocket, langue: Languages, voyage: Plane };
const ICONES_PROJET: Record<Projet, typeof Briefcase> = { ETUDES: GraduationCap, TRAVAIL: Briefcase, LANGUE: Languages, TOURISME: Camera };
const NOMS_SOURCES: Record<string, string> = {
  arbeitsagentur: "Agence fédérale pour l'emploi",
  arbeitnow: "Arbeitnow",
  eures: "EURES",
  "workforce-australia": "Workforce Australia",
  "guichet-emplois": "Guichet-Emplois",
};

function Section({ id, surtitre, titre, texte, children }: { id?: string; surtitre?: string; titre: string; texte?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 py-10 sm:py-14">
      <Reveler className="mb-6 max-w-[62ch]">
        {surtitre ? <p className="mb-2 text-mention font-semibold uppercase tracking-[0.14em] text-green-700">{surtitre}</p> : null}
        <h2 className="titre-lueur text-[26px] leading-tight sm:text-[34px]">{titre}</h2>
        {texte ? <p className="mt-3 text-[16px] leading-relaxed text-ink-muted">{texte}</p> : null}
      </Reveler>
      {children}
    </section>
  );
}

export function PageDestination({ d, autres }: { d: DestinationPublique; autres: ResumeDestination[] }) {
  const v = d.vitrine;
  const photo = v.photos[0] ?? null;
  const vers = versLePays(d.code, d.nom);
  const chiffres = [
    { valeur: d.offres.total, libelle: `offres d'emploi réelles publiées en ce moment ${vers}`, Icone: Briefcase },
    { valeur: d.offres.visa, libelle: `offres d'emploi (sur les ${ecrireNombre(d.offres.total)}) dont l'employeur dit recruter aussi des personnes qui vivent à l'étranger`, Icone: Sparkles },
    { valeur: d.offres.formations, libelle: "formations en alternance : vous apprenez un métier en étant payé", Icone: GraduationCap },
    { valeur: v.bourses.length, libelle: v.bourses.length > 1 ? "bourses officielles ouvertes aux Africains" : "bourse officielle ouverte aux Africains", Icone: Award },
  ].filter((c) => c.valeur > 0);
  const verifie = dateCourte(v.verifieLe ?? d.verifieLe);

  return (
    <div className="min-h-dvh">
      {/* ---------------------------------------------------------------- Ouverture */}
      <header className="relative isolate flex min-h-[88svh] flex-col overflow-hidden">
        <FondPays code={d.code} photo={photo} camera priorite />
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(4 10 7 / 0.55) 0%, rgb(4 10 7 / 0.15) 32%, rgb(4 10 7 / 0.7) 70%, var(--bg) 100%)" }} />
        <EnTetePublic surPhoto />
        <div className="relative mx-auto mt-auto flex w-full max-w-[1080px] flex-col gap-5 px-4 pb-10 pt-24">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-[rgba(0,0,0,0.40)] px-3 py-1.5 text-mention font-semibold uppercase tracking-[0.14em] text-[#ffffff] backdrop-blur">
            <Drapeau code={d.code} taille={14} /> Destination
          </p>
          <TitreAnime texte={`Partir ${vers}`} className="max-w-[16ch] font-titre text-[44px] font-bold leading-[1.02] text-[#ffffff] drop-shadow sm:text-[72px]" />
          {v.accroche ? <p className="max-w-[46ch] text-[18px] leading-relaxed text-[rgba(255,255,255,0.85)] sm:text-[20px]">{v.accroche}</p> : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <BoutonDepart destination={d.code} className={cx("bouton-vert inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-semibold", css.pouls)}>
              Tester ma faisabilité pour ce pays <ArrowRight aria-hidden size={18} />
            </BoutonDepart>
            <a href="#opportunites" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ border border-[rgba(255,255,255,0.30)] bg-[rgba(0,0,0,0.30)] px-6 text-[16px] font-semibold text-[#ffffff] backdrop-blur hover:border-[rgba(255,255,255,0.60)]">
              Voir les opportunités <ArrowDown aria-hidden size={18} />
            </a>
          </div>
          {v.villePhare ? <TrajetAnime depart="Douala" arrivee={v.villePhare} className="mt-2 max-w-[520px] rounded-carte border border-[rgba(255,255,255,0.15)] bg-[rgba(0,0,0,0.35)] p-4 backdrop-blur" /> : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-4 pb-10">
        {v.alerte ? (
          <Reveler comme="section" className="mt-4 flex items-start gap-3 rounded-carte border-2 border-yellow-500 bg-yellow-100 p-5">
            <ShieldAlert aria-hidden size={24} className="mt-0.5 shrink-0 text-yellow-500" />
            <div>
              <h2 className="text-[18px] text-ink">À savoir d&apos;abord</h2>
              <p className="mt-1 text-petit leading-relaxed text-ink">{v.alerte}</p>
            </div>
          </Reveler>
        ) : null}
        {/* ---------------------------------------------------------------- Chiffres en direct */}
        {chiffres.length ? (
          <section aria-label="En ce moment" className="-mt-2 pt-6">
            <ul className={cx("grid grid-cols-2 gap-3", chiffres.length >= 4 ? "sm:grid-cols-4" : chiffres.length === 3 ? "sm:grid-cols-3" : "")}>
              {chiffres.map(({ valeur, libelle, Icone }, i) => (
                <Reveler key={libelle} comme="li" delai={i * 90} className="carte-phare flex flex-col gap-1 rounded-carte p-4 sm:p-5">
                  <Icone aria-hidden size={20} className="text-green-700" />
                  <span className="font-titre text-[30px] font-bold leading-none text-ink sm:text-[38px]">
                    <Compteur valeur={valeur} />
                  </span>
                  <span className="text-petit text-ink-muted">{libelle}</span>
                </Reveler>
              ))}
            </ul>
            {d.offres.total > 0 ? (
              <p className="mt-3 flex items-center gap-2 text-mention text-ink-muted">
                <span className={cx("inline-block h-2 w-2 rounded-full bg-green-600", css.direct)} aria-hidden /> Offres collectées auprès de sources publiques officielles, plusieurs fois par jour.
              </p>
            ) : null}
          </section>
        ) : null}

        {/* ---------------------------------------------------------------- Pourquoi ce pays */}
        {v.atouts.length ? (
          <Section surtitre="Pourquoi ce pays" titre={`Ce qui attire ${vers}`}>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {v.atouts.map((a, i) => (
                <Reveler key={a.titre} comme="li" delai={i * 80} className="carte flex flex-col gap-2 rounded-carte p-5">
                  <BadgeCheck aria-hidden size={22} className="text-green-700" />
                  <h3 className="text-[17px] text-ink">{a.titre}</h3>
                  <p className="text-petit leading-relaxed text-ink-muted">{a.texte}</p>
                  {a.source ? (
                    <a href={a.source} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1 text-mention text-green-700 underline">
                      Source officielle <ArrowUpRight aria-hidden size={12} />
                    </a>
                  ) : null}
                </Reveler>
              ))}
            </ul>
          </Section>
        ) : null}

        {/* ---------------------------------------------------------------- Opportunités */}
        {v.opportunites.length ? (
          <Section id="opportunites" surtitre="Les opportunités" titre={v.alerte ? "Ce que le pays offre" : "Des portes réellement ouvertes"} texte={v.alerte ? "Lisez d'abord l'avertissement ci-dessus : certaines de ces voies ne sont pas ouvertes en ce moment depuis le Cameroun. Chaque chiffre vient d'une page officielle, avec son lien." : "Chaque chiffre vient d'une page officielle, avec son lien. Rien n'est promis : le visa reste la décision du consulat."}>
            <ul className="grid gap-3 lg:grid-cols-2">
              {v.opportunites.map((o, i) => {
                const Icone = ICONES_TYPE[o.type];
                const c = o.chiffre ? ecrireChiffre(o.chiffre) : null;
                return (
                  <Reveler key={o.titre} comme="li" delai={(i % 2) * 90} className="carte group flex gap-4 rounded-carte p-5 transition hover:border-green-600">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-green-700 transition-transform group-hover:scale-110">
                      <Icone aria-hidden size={22} />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <p className="text-mention font-semibold uppercase tracking-wider text-green-700">{NOMS_TYPES[o.type]}</p>
                      <h3 className="text-[18px] leading-snug text-ink">{o.titre}</h3>
                      {c && o.chiffre ? (
                        <p className="flex flex-wrap items-baseline gap-x-2">
                          <span className="montant font-titre text-[30px] font-bold leading-none text-ink">{c.valeur}</span>
                          <span className="text-[15px] font-semibold text-ink">{c.suite}</span>
                          <span className="w-full text-mention text-ink-muted">{o.chiffre.libelle}</span>
                        </p>
                      ) : null}
                      <p className="text-petit leading-relaxed text-ink-muted">{o.texte}</p>
                      <a href={o.source} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-1 text-mention text-green-700 underline">
                        Source officielle <ArrowUpRight aria-hidden size={12} />
                      </a>
                    </div>
                  </Reveler>
                );
              })}
            </ul>
          </Section>
        ) : null}

        {/* ---------------------------------------------------------------- Métiers recherchés */}
        {v.metiers.length ? (
          <section aria-labelledby="titre-metiers" className="py-8">
            <Reveler className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <h2 id="titre-metiers" className="text-[22px] text-ink">
                Les métiers qui manquent de bras
              </h2>
              <a href={v.metiers[0].source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-mention text-green-700 underline">
                D&apos;après la liste officielle <ArrowUpRight aria-hidden size={12} />
              </a>
            </Reveler>
            <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
              <ul className={cx(css.bande, "gap-3 py-1")} style={{ ["--duree" as string]: `${Math.max(24, v.metiers.length * 5)}s` }}>
                {[...v.metiers, ...v.metiers].map((m, i) => (
                  <li key={`${m.nom}-${i}`} aria-hidden={i >= v.metiers.length} className="carte inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-medium text-ink">
                    <Briefcase aria-hidden size={16} className="text-green-700" /> {m.nom}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {/* ---------------------------------------------------------------- Bourses */}
        {v.bourses.length ? (
          <Section surtitre="Étudier sans tout payer" titre="Les bourses officielles" texte="Des bourses publiques ouvertes aux étudiants africains. Les places sont limitées : on dépose tôt, avec un dossier solide.">
            <ul className="grid gap-3 sm:grid-cols-2">
              {v.bourses.map((b, i) => (
                <Reveler key={b.nom} comme="li" delai={i * 80} className="carte-phare flex flex-col gap-2 rounded-carte p-5">
                  <Award aria-hidden size={22} className="text-yellow-500" />
                  <h3 className="text-[17px] text-ink">{b.nom}</h3>
                  {b.organisme ? <p className="text-mention text-ink-muted">{b.organisme}</p> : null}
                  {b.niveaux.length ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {b.niveaux.map((n) => (
                        <li key={n} className="rounded-full border border-line px-2.5 py-0.5 text-mention capitalize text-ink">
                          {n}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {b.couvre ? <p className="text-petit text-ink-muted">{b.couvre}</p> : null}
                  {b.periode ? (
                    <p className="flex items-start gap-1.5 text-mention text-ink-muted">
                      <Clock aria-hidden size={13} className="mt-0.5 shrink-0" /> {b.periode}
                    </p>
                  ) : null}
                  <a href={b.url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex w-fit items-center gap-1 text-petit font-semibold text-green-700 underline">
                    Page officielle de la bourse <ArrowUpRight aria-hidden size={14} />
                  </a>
                </Reveler>
              ))}
            </ul>
          </Section>
        ) : null}

        {/* ---------------------------------------------------------------- Offres en ce moment */}
        {d.offres.exemples.length ? (
          <Section surtitre="En ce moment" titre={`Des offres d'emploi réelles ${vers}`} texte="Quelques annonces récentes, prises sur des sites publics. Dans votre espace, Smart TRAVEL cherche celles de votre métier et vous prévient des nouvelles.">
            <ul className="grid gap-3 sm:grid-cols-2">
              {d.offres.exemples.map((o, i) => (
                <Reveler key={o.url} comme="li" delai={i * 70} className="carte flex flex-col gap-2 rounded-carte p-4">
                  {o.visa ? <span className="w-fit rounded-full bg-yellow-100 px-2 py-0.5 text-mention font-semibold text-ink">Recrute aussi à l&apos;étranger</span> : null}
                  <h3 className="text-[16px] leading-snug text-ink">{o.titre}</h3>
                  <p className="text-petit text-ink-muted">{[o.employeur, o.lieu].filter(Boolean).join(" · ") || "Employeur précisé dans l'annonce"}</p>
                  <p className="text-mention text-ink-muted">
                    {NOMS_SOURCES[o.source] ?? "Source publique"}
                    {o.publieeLe ? ` · publiée le ${dateCourte(o.publieeLe)}` : ""}
                  </p>
                  <a href={o.url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex w-fit items-center gap-1 text-petit font-semibold text-green-700 underline">
                    Voir l&apos;annonce <ArrowUpRight aria-hidden size={14} />
                  </a>
                </Reveler>
              ))}
            </ul>
            <Reveler className="mt-4">
              <Link href="/emploi" className="inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-5 text-[15px] font-semibold text-ink hover:border-green-600">
                Recevoir les offres de mon métier <ArrowRight aria-hidden size={18} />
              </Link>
            </Reveler>
          </Section>
        ) : null}

        {/* ---------------------------------------------------------------- Les façons d'y aller */}
        {d.parcours.length ? (
          <Section surtitre="Comment y aller" titre={`${d.parcours.length === 4 ? "Quatre" : d.parcours.length} façon${d.parcours.length > 1 ? "s" : ""} de partir ${vers}`} texte={verifie ? `Montants officiels vérifiés le ${verifie}, chacun avec sa source dans votre feuille de route.` : undefined}>
            <ul className="grid gap-3 sm:grid-cols-2">
              {d.parcours.map((p, i) => {
                const Icone = ICONES_PROJET[p.projet];
                return (
                  <Reveler key={p.projet} comme="li" delai={i * 80} className="carte flex flex-col gap-3 rounded-carte p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                        <Icone aria-hidden size={20} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[18px] text-ink">{NOMS_PROJETS[p.projet].titre}</h3>
                        {p.nomVisa ? <p className="truncate text-mention text-ink-muted">{p.nomVisa}</p> : null}
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-petit">
                      <div className="rounded-champ border border-line p-2.5">
                        <dt className="text-mention text-ink-muted">Argent à prouver</dt>
                        <dd className="montant font-semibold text-ink">{ecrireMontantPublic(p.preuveFonds)}</dd>
                      </div>
                      <div className="rounded-champ border border-line p-2.5">
                        <dt className="text-mention text-ink-muted">Frais de visa</dt>
                        <dd className="montant font-semibold text-ink">{ecrireMontantPublic(p.fraisVisa)}</dd>
                      </div>
                      {p.delai?.officiel ? (
                        <div className="rounded-champ border border-line p-2.5">
                          <dt className="text-mention text-ink-muted">Délai officiel</dt>
                          <dd className="montant font-semibold text-ink">{ecrireNombre(p.delai.officiel)} jours</dd>
                        </div>
                      ) : null}
                      {p.etapes ? (
                        <div className="rounded-champ border border-line p-2.5">
                          <dt className="text-mention text-ink-muted">Feuille de route</dt>
                          <dd className="font-semibold text-ink">{p.etapes} étapes guidées</dd>
                        </div>
                      ) : null}
                    </dl>
                    <BoutonDepart destination={d.code} projet={p.projet} className="mt-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-champ border border-green-600 px-4 text-[15px] font-semibold text-green-700 hover:bg-green-100">
                      Je veux {NOMS_PROJETS[p.projet].verbe} {vers} <ArrowRight aria-hidden size={16} />
                    </BoutonDepart>
                  </Reveler>
                );
              })}
            </ul>
            {d.vol?.min ? (
              <Reveler className="mt-4 flex items-start gap-3 rounded-carte border border-line p-4">
                <Plane aria-hidden size={20} className="mt-0.5 shrink-0 text-green-700" />
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-petit text-ink-muted">
                    Billet d&apos;avion : à partir de <span className="montant font-semibold text-ink">{ecrireMontantPublic({ montant: d.vol.min, devise: d.vol.devise })}</span> l&apos;aller simple depuis {d.vol.depuis || "Douala"} (estimation relevée sur un comparateur
                    {d.vol.source ? (
                      <>
                        ,{" "}
                        <a href={d.vol.source} target="_blank" rel="noopener noreferrer" className="underline">
                          voir la source
                        </a>
                      </>
                    ) : null}
                    ). Ne l&apos;achetez qu&apos;une fois le visa obtenu.
                  </p>
                  {/* Agences partenaires (session « agences », 16/11/2026). */}
                  <LienBillet destination={d.code} className="text-petit" />
                </div>
              </Reveler>
            ) : null}
          </Section>
        ) : null}

        {/* ---------------------------------------------------------------- Prudence */}
        {v.prudence.length ? (
          <Reveler comme="section" className="my-6 rounded-carte border border-yellow-500/50 bg-yellow-100 p-5">
            <h2 className="mb-3 flex items-center gap-2 text-[18px] text-ink">
              <ShieldAlert aria-hidden size={20} className="text-yellow-500" /> À savoir avant de partir
            </h2>
            <ul className="flex flex-col gap-2">
              {v.prudence.map((p) => (
                <li key={p} className="text-petit leading-relaxed text-ink">
                  {p}
                </li>
              ))}
            </ul>
          </Reveler>
        ) : null}

        {/* ---------------------------------------------------------------- Appel final */}
        <Reveler comme="section" className="carte-phare relative mt-10 flex flex-col items-center gap-4 overflow-hidden rounded-carte px-5 py-12 text-center">
          <Wallet aria-hidden size={28} className="text-green-700" />
          <h2 className="titre-lueur max-w-[22ch] text-[28px] sm:text-[36px]">Votre départ {vers} commence par un vrai budget.</h2>
          <p className="max-w-[52ch] text-[16px] text-ink-muted">Cinq questions, et {NOM} compare votre argent au budget officiel du pays, ligne par ligne. Puis votre feuille de route s&apos;ouvre, étape par étape.</p>
          <BoutonDepart destination={d.code} className={cx("bouton-vert inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-semibold", css.pouls)}>
            Commencer maintenant <ArrowRight aria-hidden size={18} />
          </BoutonDepart>
        </Reveler>

        {/* ---------------------------------------------------------------- Autres pays */}
        {autres.length ? (
          <section aria-labelledby="titre-autres" className="pt-14">
            <Reveler className="mb-4 flex items-end justify-between gap-3">
              <h2 id="titre-autres" className="text-[22px] text-ink">
                D&apos;autres destinations
              </h2>
              <Link href="/destinations" className="inline-flex items-center gap-1 text-petit font-semibold text-green-700 underline">
                Toutes les destinations <ArrowRight aria-hidden size={15} />
              </Link>
            </Reveler>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {autres.map((a, i) => (
                <Reveler key={a.code} comme="li" delai={i * 80}>
                  <CartePays d={a} />
                </Reveler>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="mt-10 flex flex-col gap-1">
          <CreditPhoto photo={photo} />
          <PiedPublic />
        </div>
      </main>
    </div>
  );
}
