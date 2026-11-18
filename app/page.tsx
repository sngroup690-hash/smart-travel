import Link from "next/link";
import { ArrowRight, BadgeCheck, Briefcase, Camera, Check, FileText, GraduationCap, Languages, ListChecks, MapPin, Plane, ShieldAlert, Sparkles, Wallet, X } from "lucide-react";
import { NOM } from "@/components/travel/Coque";
import { Drapeau } from "@/components/travel/Drapeau";
import { Compteur, Reveler } from "@/components/travel/vitrine/Animations";
import { EnTetePublic } from "@/components/travel/vitrine/Coque";
import { CartePays, TitreAnime } from "@/components/travel/vitrine/Elements";
import { Embarquement } from "@/components/travel/vitrine/Embarquement";
import css from "@/components/travel/vitrine/animations.module.css";
import { DESTINATIONS } from "@/lib/travel/pays";
import { ecrireMontantPublic, lireDestinationsPubliques, lireOffresALaUne, totaux } from "@/lib/travel/vitrine";

// Page d'accueil publique (refaite le 16/11/2026, demande de Frank : « la personne doit vraiment voir l'avantage de rejoindre »).
// Dans l'ordre : la promesse et la simulation de départ animée, les chiffres en direct, de vraies offres d'emploi du jour,
// les opportunités pays par pays, ce que la personne gagne, avant / avec, les étapes, les questions, l'appel final.
// Tous les chiffres viennent de la base (offres collectées par le relais, vitrines sourcées) ; rien n'est arrondi ni inventé.
// Refaite au plus toutes les dix minutes.
export const revalidate = 600;

const PROJETS = [
  { Icone: GraduationCap, nom: "Étudier" },
  { Icone: Briefcase, nom: "Travailler" },
  { Icone: Languages, nom: "Apprendre la langue" },
  { Icone: Camera, nom: "Voyager" },
];

const GAINS = [
  { Icone: Briefcase, titre: "Les offres de votre métier, chaque jour", texte: "Dites votre métier : vous recevez sur votre téléphone les offres réelles qui y correspondent, y compris des emplois sans diplôme et des formations payées." },
  { Icone: FileText, titre: "Un CV au format du pays", texte: "Votre CV se construit avec vous, selon les usages du pays visé (photo ou non, longueur, langues), prêt à envoyer." },
  { Icone: Wallet, titre: "Votre budget exact", texte: "Preuve de fonds, frais de visa, billet : votre argent comparé au montant officiel, ligne par ligne, en FCFA." },
  { Icone: ListChecks, titre: "Votre feuille de route", texte: "Du passeport au visa puis à l'installation, une étape à la fois, avec les pièces à réunir et les adresses de votre ville." },
  { Icone: Languages, titre: "La langue en jouant", texte: "Allemand, anglais, français des examens : des missions du jour selon vos goûts, et des examens blancs à la durée réelle." },
  { Icone: ShieldAlert, titre: "Les pièges évités", texte: "Faux agents, fausses offres, motifs de refus : vous savez quoi éviter avant de payer qui que ce soit." },
];

const SEUL = [
  "Des heures à chercher sur des sites en langue étrangère",
  "Des montants qui changent selon la personne qui vous parle",
  "Le risque de payer un faux agent ou une fausse offre",
  "Un dossier refusé pour une pièce oubliée",
];

const AVEC = [
  "Les offres, les bourses et les règles réunies au même endroit, en français",
  "Les montants officiels, chacun avec sa source et sa date",
  "Vos démarches faites vous-même, sans intermédiaire à payer",
  "La liste des pièces, étape par étape, avant le dépôt",
];

const ETAPES = [
  { n: 1, titre: "Votre nom et votre e-mail", texte: "Votre espace s'ouvre tout de suite, sans mot de passe à retenir." },
  { n: 2, titre: "Votre projet en cinq questions", texte: "Projet, destination, diplôme, passeport, capital : votre faisabilité s'affiche, ligne par ligne." },
  { n: 3, titre: "Votre départ, étape par étape", texte: "Feuille de route, offres de votre métier, CV, langue : vous avancez à votre rythme jusqu'à l'arrivée." },
];

const QUESTIONS = [
  { q: "Smart TRAVEL garantit-il le visa ?", r: "Non, et personne ne le peut. La décision appartient au consulat. Smart TRAVEL vous donne les règles officielles, les montants exacts et l'ordre des démarches, pour déposer un dossier complet et éviter les erreurs qui coûtent un refus." },
  { q: "D'où viennent les offres d'emploi ?", r: "Des sites publics officiels de chaque pays (agence fédérale pour l'emploi en Allemagne, portail européen EURES, Guichet-Emplois au Canada, Workforce Australia…), relus plusieurs fois par jour. Vérifiez toujours l'employeur et ne payez jamais pour être embauché." },
  { q: "D'où viennent les montants affichés ?", r: "Des portails officiels d'immigration, des ambassades et des centres de visas. Chaque montant porte le lien de sa source et sa date de vérification. Quand un chiffre n'est pas confirmé, nous l'écrivons au lieu de l'inventer." },
  { q: "Combien ça coûte ?", r: "Votre score et les premières étapes sont gratuits. La formule Essentiel (1 000 FCFA par mois) ouvre tout votre dossier de départ et le conseiller ; la formule Complet (1 500 FCFA par mois) ajoute l'emploi, le CV, les langues et le guide de chaque destination. Paiement par Mobile Money." },
  { q: "Êtes-vous une agence de voyage ou un agent d'immigration ?", r: "Non. Smart TRAVEL est un assistant d'information et d'organisation. Vous faites vos démarches vous-même, directement auprès des services officiels, sans intermédiaire à payer." },
];

function ecrireNombre(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function ecrireDate(iso: string | null): string {
  if (!iso) return "";
  const [a, m, j] = iso.split("-");
  return `${j}/${m}/${a}`;
}

export default async function PageAccueil() {
  const [destinations, toutesOffres] = await Promise.all([lireDestinationsPubliques(), lireOffresALaUne(24)]);
  const t = totaux(destinations);
  const parCode = new Map(destinations.map((d) => [d.code, d]));
  const nomDe = (code: string) => parCode.get(code)?.nom ?? DESTINATIONS.find((d) => d.code === code)?.nom ?? code;
  // Pas d'offre « à la une » d'un pays dont une porte est fermée en ce moment (ex. visas longs fermés).
  const offres = toutesOffres.filter((o) => !parCode.get(o.destination)?.alerte).slice(0, 8);
  const paysAvecOffres = destinations.filter((d) => d.offres > 0).length;
  // La bande défile sans fin : la liste est écrite deux fois (la seconde est cachée aux lecteurs d'écran).
  const bande = destinations;

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16">
      <div className="-mx-4">
        <EnTetePublic />
      </div>

      {/* ---------------------------------------------------------------- La promesse + la simulation de départ */}
      <section className="grid items-center gap-8 py-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-14">
        <div className="flex flex-col gap-5">
          {t.offres > 0 ? (
            <Link href="#offres" className="inline-flex w-fit flex-wrap items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-petit text-ink-muted hover:border-green-600">
              <span className={`inline-block h-2 w-2 rounded-full bg-green-600 ${css.direct}`} aria-hidden />
              <span className="font-titre text-[15px] font-bold text-ink">
                <Compteur valeur={t.offres} />
              </span>
              offres d&apos;emploi réelles en ce moment
            </Link>
          ) : (
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-line px-3 py-1 text-mention text-ink-muted">
              <BadgeCheck aria-hidden size={14} className="text-green-700" /> Montants officiels, vérifiés et datés
            </p>
          )}
          <TitreAnime texte="Partez à l'étranger avec les vraies opportunités en main." className="font-titre text-[34px] font-bold leading-[1.08] text-ink lg:text-[52px]" />
          <p className="max-w-[54ch] text-[17px] leading-relaxed text-ink-muted">
            Offres d&apos;emploi en direct{paysAvecOffres ? ` dans ${paysAvecOffres} pays` : ""}, bourses officielles, budget exact et démarches dans votre ville : {NOM} vous montre ce qui est vraiment possible pour vous, et vous guide jusqu&apos;au départ. Sans intermédiaire.
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Projets possibles">
            {PROJETS.map(({ Icone, nom }) => (
              <li key={nom} className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1.5 text-petit font-medium text-green-700">
                <Icone aria-hidden size={15} /> {nom}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/inscription" className={`bouton-vert inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-semibold ${css.pouls}`}>
              Accéder à la plateforme <ArrowRight aria-hidden size={18} />
            </Link>
            <Link href="/bienvenue" className="inline-flex min-h-[44px] items-center text-petit font-semibold text-green-700 underline">
              Tester ma faisabilité en 5 questions
            </Link>
          </div>
        </div>

        <Embarquement destinations={destinations} />
      </section>

      {/* ---------------------------------------------------------------- Les chiffres en direct */}
      {t.offres > 0 ? (
        <Reveler comme="section" aria-label="Les chiffres en direct" className="py-4">
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              // Chaque libellé dit ce qu'on compte (demande de Frank, 16/11 : « tout doit être explicite, c'est 690 quoi ? »).
              { valeur: t.offres, libelle: "offres d'emploi réelles, publiées en ce moment dans nos pays de destination", Icone: Briefcase },
              { valeur: t.visa, libelle: `offres d'emploi (sur les ${ecrireNombre(t.offres)}) dont l'employeur dit recruter aussi des personnes qui vivent à l'étranger`, Icone: Sparkles },
              { valeur: t.formations, libelle: "formations en alternance en Allemagne : vous apprenez un métier en étant payé", Icone: GraduationCap },
              { valeur: t.bourses, libelle: "bourses d'études officielles ouvertes aux étudiants africains", Icone: BadgeCheck },
            ]
              .filter((c) => c.valeur > 0)
              .map(({ valeur, libelle, Icone }) => (
                <li key={libelle} className="carte flex flex-col gap-1 rounded-carte p-4">
                  <Icone aria-hidden size={20} className="text-green-700" />
                  <span className="font-titre text-[30px] font-bold leading-none text-ink sm:text-[36px]">
                    <Compteur valeur={valeur} />
                  </span>
                  <span className="text-petit text-ink-muted">{libelle}</span>
                </li>
              ))}
          </ul>
          <p className="mt-2 text-mention text-ink-muted">Offres collectées plusieurs fois par jour sur les sites publics officiels de chaque pays.</p>
        </Reveler>
      ) : null}

      {/* ---------------------------------------------------------------- De vraies offres du jour */}
      {offres.length ? (
        <section id="offres" aria-labelledby="titre-offres" className="scroll-mt-4 py-8">
          <Reveler className="mb-4">
            <p className="text-mention font-semibold uppercase tracking-wider text-green-700">En direct</p>
            <h2 id="titre-offres" className="mt-1 text-[24px] text-ink sm:text-[28px]">
              De vraies offres d&apos;emploi, en ce moment
            </h2>
            <p className="mt-1 max-w-[62ch] text-petit text-ink-muted">
              Quelques offres parmi celles du jour, dans la langue du pays. Dans votre espace, vous recevez celles qui correspondent à votre métier, avec le lien pour postuler.
            </p>
          </Reveler>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {offres.map((o, i) => (
              <Reveler key={`${o.destination}-${o.titre}-${i}`} comme="li" delai={(i % 4) * 90} className="carte flex h-full flex-col gap-2 rounded-carte p-4">
                <p className="flex items-center justify-between gap-2 text-mention text-ink-muted">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-ink">
                    <Drapeau code={o.destination} /> <span className="truncate">{nomDe(o.destination)}</span>
                  </span>
                  {o.publieeLe ? <span className="shrink-0">{ecrireDate(o.publieeLe)}</span> : null}
                </p>
                <h3 className="line-clamp-3 text-[15px] leading-snug text-ink">{o.titre}</h3>
                {o.employeur || o.lieu ? (
                  <p className="line-clamp-2 text-petit text-ink-muted">
                    {o.employeur}
                    {o.employeur && o.lieu ? " · " : ""}
                    {o.lieu ? (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin aria-hidden size={12} /> {o.lieu}
                      </span>
                    ) : null}
                  </p>
                ) : null}
                {o.visa ? (
                  <p className="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-mention font-semibold text-green-700">
                    <Sparkles aria-hidden size={12} /> Recrute aussi à l&apos;étranger
                  </p>
                ) : null}
              </Reveler>
            ))}
          </ul>
          <Reveler className="mt-4 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-petit text-ink-muted">Vérifiez toujours l&apos;employeur, et ne payez jamais pour être embauché.</p>
            <Link href="/inscription" className="bouton-vert inline-flex min-h-[50px] items-center justify-center gap-2 rounded-champ px-5 text-[15px] font-semibold">
              Recevoir les offres de mon métier <ArrowRight aria-hidden size={17} />
            </Link>
          </Reveler>
        </section>
      ) : null}

      {/* ---------------------------------------------------------------- Sans visa et transports (18/11/2026) */}
      <section aria-label="Voyager facilement" className="py-6">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { href: "/sans-visa", emoji: "🌍", sur: "Avec votre passeport", titre: "Où aller sans visa ?", texte: "Les pays ouverts sans visa, avec visa à l'arrivée ou en ligne : durée, frais, contacts sur place." },
            { href: "/transports", emoji: "🚌", sur: "Car · train · avion · bateau", titre: "Voyager dans le pays", texte: "D'une ville à l'autre : compagnies, gares, numéros pour réserver, tarifs publiés." },
          ].map((c, i) => (
            <Reveler key={c.href} comme="li" delai={i * 90}>
              <Link href={c.href} className="carte-phare group flex h-full items-start gap-4 rounded-carte p-4 transition-transform hover:-translate-y-0.5">
                <span aria-hidden className="text-[34px] leading-none transition-transform group-hover:scale-110">
                  {c.emoji}
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-mention font-semibold uppercase tracking-wider text-[#FFD400]">{c.sur}</span>
                  <span className="font-titre text-[20px] font-semibold text-ink">{c.titre}</span>
                  <span className="text-petit text-ink-muted">{c.texte}</span>
                </span>
                <ArrowRight aria-hidden size={18} className="ml-auto mt-1 shrink-0 text-green-700" />
              </Link>
            </Reveler>
          ))}
        </ul>
      </section>

      {/* ---------------------------------------------------------------- Les opportunités, pays par pays */}
      <section aria-labelledby="titre-destinations" className="py-8">
        <Reveler className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-mention font-semibold uppercase tracking-wider text-green-700">Pays par pays</p>
            <h2 id="titre-destinations" className="mt-1 text-[24px] text-ink sm:text-[28px]">
              {t.pays || DESTINATIONS.length} destinations, des opportunités réelles
            </h2>
            <p className="mt-1 text-petit text-ink-muted">Bourses officielles, métiers qui recrutent, offres d&apos;emploi en direct, prix du billet : touchez un pays pour tout voir.</p>
          </div>
          <Link href="/destinations" className="inline-flex min-h-[44px] items-center gap-1 text-petit font-semibold text-green-700 underline">
            Toutes les destinations <ArrowRight aria-hidden size={15} />
          </Link>
        </Reveler>
        {bande.length ? (
          <>
            <div className="relative -mx-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
              <ul className={`${css.bande} gap-3 px-4 py-1`} style={{ ["--duree" as string]: `${Math.max(40, bande.length * 6)}s` }}>
                {[...bande, ...bande].map((d, i) => (
                  <li key={`${d.code}-${i}`} aria-hidden={i >= bande.length} className="w-[240px] shrink-0 sm:w-[270px]">
                    <CartePays d={d} priorite={i < 4} />
                  </li>
                ))}
              </ul>
            </div>
            {/* Le tableau des opportunités : chaque pays en un coup d'œil. */}
            <ul className="mt-5 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-4">
              {destinations.map((d, i) => (
                <Reveler key={d.code} comme="li" delai={(i % 4) * 60}>
                  <Link href={`/destinations/${d.code.toLowerCase()}`} className="carte flex h-full flex-col gap-1.5 rounded-carte p-3.5 transition-colors hover:border-green-600">
                    <span className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-ink">
                        <Drapeau code={d.code} taille={18} /> <span className="truncate">{d.nom}</span>
                      </span>
                      <ArrowRight aria-hidden size={15} className="shrink-0 text-green-700" />
                    </span>
                    <span className="flex flex-wrap gap-x-3 gap-y-1 text-mention text-ink-muted">
                      {d.offres > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <Briefcase aria-hidden size={12} className="text-green-700" /> <span className="montant font-semibold text-ink">{ecrireNombre(d.offres)}</span> offres
                        </span>
                      ) : null}
                      {d.bourses > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <GraduationCap aria-hidden size={12} className="text-green-700" /> <span className="montant font-semibold text-ink">{d.bourses}</span> {d.bourses > 1 ? "bourses" : "bourse"}
                        </span>
                      ) : null}
                      {d.vol ? (
                        <span className="inline-flex items-center gap-1">
                          <Plane aria-hidden size={12} className="text-green-700" /> billet dès <span className="montant font-semibold text-ink">{ecrireMontantPublic({ montant: d.vol.min, devise: d.vol.devise })}</span>
                        </span>
                      ) : null}
                    </span>
                    {d.alerte ? <span className="w-fit rounded-full bg-yellow-100 px-2 py-0.5 text-mention font-semibold text-ink">À lire avant de partir</span> : null}
                  </Link>
                </Reveler>
              ))}
            </ul>
            <p className="mt-2 text-mention text-ink-muted">
              Prix du billet : aller simple depuis Douala, estimation relevée sur un comparateur, à vérifier au moment de réserver.{" "}
              {/* Agences partenaires (session « agences », 16/11/2026). */}
              <Link href="/billet" className="font-semibold text-green-700 underline">
                Acheter mon billet auprès d&apos;une agence partenaire
              </Link>
            </p>
          </>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {DESTINATIONS.map((d) => (
              <li key={d.code}>
                <Link href={`/destinations/${d.code.toLowerCase()}`} className="carte inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-petit font-medium text-ink hover:border-green-600">
                  <Drapeau code={d.code} /> {d.nom}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-petit text-ink-muted">Au départ du Cameroun, de la Côte d&apos;Ivoire, du Sénégal, de la RD Congo, du Bénin, du Togo, du Mali, du Burkina Faso, de la Guinée, du Gabon, du Congo et d&apos;autres pays.</p>
      </section>

      {/* ---------------------------------------------------------------- Ce que la personne gagne */}
      <section aria-labelledby="titre-gains" className="py-8">
        <Reveler className="mb-4">
          <p className="text-mention font-semibold uppercase tracking-wider text-green-700">Pour vous</p>
          <h2 id="titre-gains" className="mt-1 text-[24px] text-ink sm:text-[28px]">
            Ce que vous gagnez en rejoignant {NOM}
          </h2>
        </Reveler>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GAINS.map(({ Icone, titre, texte }, i) => (
            <Reveler key={titre} comme="li" delai={(i % 3) * 90} className="carte flex items-start gap-3 rounded-carte p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                <Icone aria-hidden size={20} />
              </span>
              <div>
                <h3 className="text-[16px] text-ink">{titre}</h3>
                <p className="mt-1 text-petit leading-relaxed text-ink-muted">{texte}</p>
              </div>
            </Reveler>
          ))}
        </ul>
      </section>

      {/* ---------------------------------------------------------------- Seul / avec Smart TRAVEL */}
      <Reveler comme="section" aria-labelledby="titre-difference" className="py-8">
        <h2 id="titre-difference" className="mb-4 text-[24px] text-ink sm:text-[28px]">
          La différence
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="carte rounded-carte p-5">
            <h3 className="text-[16px] text-ink-muted">Seul, sans repères</h3>
            <ul className="mt-3 flex flex-col gap-2.5">
              {SEUL.map((s) => (
                <li key={s} className="flex items-start gap-2 text-petit text-ink-muted">
                  <X aria-hidden size={17} className="mt-0.5 shrink-0 text-ink-muted" /> {s}
                </li>
              ))}
            </ul>
          </div>
          <div className="carte-phare rounded-carte p-5">
            <h3 className="text-[16px] text-ink">Avec {NOM}</h3>
            <ul className="mt-3 flex flex-col gap-2.5">
              {AVEC.map((s) => (
                <li key={s} className="flex items-start gap-2 text-petit text-ink">
                  <Check aria-hidden size={17} className="mt-0.5 shrink-0 text-green-700" /> {s}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Reveler>

      {/* ---------------------------------------------------------------- Comment ça marche */}
      <Reveler comme="section" aria-labelledby="titre-etapes" className="py-8">
        <h2 id="titre-etapes" className="mb-4 text-[24px] text-ink sm:text-[28px]">
          Comment ça marche
        </h2>
        <ol className="grid gap-3 lg:grid-cols-3">
          {ETAPES.map((e) => (
            <li key={e.n} className="carte flex items-start gap-3 rounded-carte p-4">
              <span className="montant flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-green-600 font-titre text-[16px] font-bold text-green-700">{e.n}</span>
              <div>
                <h3 className="text-[16px] text-ink">{e.titre}</h3>
                <p className="mt-1 text-petit text-ink-muted">{e.texte}</p>
              </div>
            </li>
          ))}
        </ol>
      </Reveler>

      {/* ---------------------------------------------------------------- Questions */}
      <Reveler comme="section" aria-labelledby="titre-questions" className="py-8">
        <h2 id="titre-questions" className="mb-4 text-[24px] text-ink sm:text-[28px]">
          Questions fréquentes
        </h2>
        <div className="flex flex-col gap-2">
          {QUESTIONS.map(({ q, r }) => (
            <details key={q} className="carte group rounded-carte px-4">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold text-ink">
                {q}
                <span aria-hidden className="text-[20px] text-green-700 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-4 text-petit leading-relaxed text-ink-muted">{r}</p>
            </details>
          ))}
        </div>
      </Reveler>

      {/* ---------------------------------------------------------------- Appel final */}
      <Reveler comme="section" className="carte-phare mt-6 flex flex-col items-center gap-4 rounded-carte px-5 py-10 text-center">
        <h2 className="titre-lueur max-w-[24ch] text-[28px]">Vos opportunités vous attendent. Votre espace s&apos;ouvre en une minute.</h2>
        <Link href="/inscription" className={`bouton-vert inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-semibold ${css.pouls}`}>
          Accéder à la plateforme <ArrowRight aria-hidden size={18} />
        </Link>
        <p className="text-petit text-ink-muted">Votre nom, votre e-mail et votre numéro WhatsApp suffisent. Votre compte sert aussi sur Smart Book.</p>
      </Reveler>

      <footer className="mt-10 flex flex-col gap-1 border-t border-line pt-6 text-mention text-ink-muted">
        <p>{NOM} informe et accompagne. Il ne remplace ni un consulat, ni un avocat, et ne vend aucun visa.</p>
        <p>Les offres d&apos;emploi viennent de sites publics : vérifiez toujours l&apos;employeur, et ne payez jamais pour être embauché. Un service de Frank Simo.</p>
      </footer>
    </div>
  );
}
