import Link from "next/link";
import { ArrowRight, BadgeCheck, Briefcase, Camera, GraduationCap, Languages, ListChecks, MapPinned, ShieldAlert, Wallet } from "lucide-react";
import { NOM } from "@/components/travel/Coque";
import { Drapeau } from "@/components/travel/Drapeau";
import { Compteur, Reveler } from "@/components/travel/vitrine/Animations";
import { EnTetePublic } from "@/components/travel/vitrine/Coque";
import { CartePays, TitreAnime } from "@/components/travel/vitrine/Elements";
import css from "@/components/travel/vitrine/animations.module.css";
import { DESTINATIONS } from "@/lib/travel/pays";
import { lireDestinationsPubliques, totaux } from "@/lib/travel/vitrine";

// Page d'accueil publique : ce que fait Smart TRAVEL, les destinations et leurs offres d'emploi en direct, puis le questionnaire.
// Refaite au plus toutes les dix minutes (compteurs d'offres).
export const revalidate = 600;

const PROJETS = [
  { Icone: GraduationCap, nom: "Étudier", detail: "Admission, preuve de fonds, visa étudiant, bourses." },
  { Icone: Briefcase, nom: "Travailler", detail: "Emploi qualifié, alternance, reconnaissance des diplômes." },
  { Icone: Languages, nom: "Apprendre la langue", detail: "Séjour linguistique et préparation aux tests." },
  { Icone: Camera, nom: "Voyager", detail: "Tourisme, visite familiale, voyage d'affaires." },
];

const ATOUTS = [
  { Icone: Wallet, titre: "Les vrais montants", texte: "Preuve de fonds, frais de visa, billet : chaque chiffre vient d'une source officielle, avec sa date et son lien. En euros et dans votre monnaie." },
  { Icone: ListChecks, titre: "Une étape à la fois", texte: "Du passeport au dépôt du visa, puis à l'installation : votre feuille de route s'ouvre étape par étape, avec les pièces à réunir." },
  { Icone: MapPinned, titre: "Les adresses de votre ville", texte: "Ambassades, centres de visas, légalisations, tests de langue : où aller, à quelle heure, avec quoi." },
  { Icone: ShieldAlert, titre: "Les pièges, dits clairement", texte: "Motifs de refus fréquents, faux agents, fausses offres d'emploi : ce qu'il faut savoir avant de payer qui que ce soit." },
];

const ETAPES = [
  { n: 1, titre: "Décrivez votre projet", texte: "Cinq questions : projet, destination, diplôme, passeport, capital." },
  { n: 2, titre: "Voyez votre faisabilité", texte: "Votre capital comparé au budget réel du pays, ligne par ligne." },
  { n: 3, titre: "Suivez votre feuille de route", texte: "Validez chaque étape, de chez vous jusqu'à l'arrivée." },
];

const QUESTIONS = [
  { q: "Smart TRAVEL garantit-il le visa ?", r: "Non, et personne ne le peut. La décision appartient au consulat. Smart TRAVEL vous donne les règles officielles, les montants exacts et l'ordre des démarches, pour déposer un dossier complet et éviter les erreurs qui coûtent un refus." },
  { q: "D'où viennent les montants affichés ?", r: "Des portails officiels d'immigration, des ambassades et des centres de visas. Chaque montant porte le lien de sa source et sa date de vérification. Quand un chiffre n'est pas confirmé, nous l'écrivons au lieu de l'inventer." },
  { q: "Combien ça coûte ?", r: "Votre score et les premières étapes sont gratuits. La formule Essentiel (1 000 FCFA par mois) ouvre tout votre dossier de départ et le conseiller ; la formule Complet (1 500 FCFA par mois) ajoute l'emploi, le CV, les langues et le guide de chaque destination. Paiement par Mobile Money." },
  { q: "Êtes-vous une agence de voyage ou un agent d'immigration ?", r: "Non. Smart TRAVEL est un assistant d'information et d'organisation. Vous faites vos démarches vous-même, directement auprès des services officiels, sans intermédiaire à payer." },
];

export default async function PageAccueil() {
  const destinations = await lireDestinationsPubliques();
  const t = totaux(destinations);
  // La bande défile sans fin : la liste est écrite deux fois (la seconde est cachée aux lecteurs d'écran).
  const bande = destinations.length ? destinations : [];
  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16">
      <div className="-mx-4">
        <EnTetePublic />
      </div>

      <section className="grid items-center gap-8 py-8 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
        <div className="flex flex-col gap-5">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-line px-3 py-1 text-mention text-ink-muted">
            <BadgeCheck aria-hidden size={14} className="text-green-700" /> Montants officiels, vérifiés et datés
          </p>
          <TitreAnime texte="Votre projet à l'étranger, étape par étape." className="font-titre text-[34px] font-bold leading-[1.08] text-ink lg:text-[52px]" />
          <p className="max-w-[52ch] text-[17px] leading-relaxed text-ink-muted">
            Études, travail, séjour linguistique ou voyage : {NOM} vous dit ce qu&apos;il faut réunir, combien cela coûte vraiment et où aller dans votre ville. Sans intermédiaire.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/inscription" className="bouton-vert inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-semibold">
              Accéder à la plateforme <ArrowRight aria-hidden size={18} />
            </Link>
            <Link href="/bienvenue" className="inline-flex min-h-[44px] items-center text-petit font-semibold text-green-700 underline">
              Tester ma faisabilité en 5 questions
            </Link>
          </div>
          {t.offres > 0 ? (
            <Link href="/destinations" className="inline-flex w-fit flex-wrap items-center gap-2 rounded-full border border-line px-4 py-2 text-petit text-ink-muted hover:border-green-600">
              <span className={`inline-block h-2 w-2 rounded-full bg-green-600 ${css.direct}`} aria-hidden />
              <span className="font-titre text-[16px] font-bold text-ink">
                <Compteur valeur={t.offres} />
              </span>
              offres d&apos;emploi réelles en ce moment, dans {t.pays} pays
            </Link>
          ) : null}
        </div>

        <div className="billet overflow-hidden rounded-carte" aria-hidden>
          <div className="flex items-center gap-3 px-5 pb-5 pt-5">
            <div className="min-w-0 flex-1">
              <p className="text-mention uppercase tracking-wider text-ink-muted">Départ</p>
              <p className="truncate font-titre text-[20px] font-bold text-ink sm:text-[24px]">Douala</p>
              <p className="truncate text-petit text-ink-muted">
                <Drapeau code="CM" /> Cameroun
              </p>
            </div>
            <svg viewBox="0 0 120 44" className="h-[32px] w-[86px] shrink-0 text-green-700 sm:h-[44px] sm:w-[120px]">
              <path d="M6 38 Q60 -18 114 38" fill="none" stroke="currentColor" strokeWidth="2.5" className="trajet" />
              <path d="M66 4 54 12l6 2 1 6z" fill="currentColor" />
            </svg>
            <div className="min-w-0 flex-1 text-right">
              <p className="text-mention uppercase tracking-wider text-ink-muted">Arrivée</p>
              <p className="truncate font-titre text-[20px] font-bold text-ink sm:text-[24px]">Montréal</p>
              <p className="truncate text-petit text-ink-muted">
                Canada <Drapeau code="CA" />
              </p>
            </div>
          </div>
          <div className="billet-decoupe grid grid-cols-3 gap-2 px-5 py-4 text-center">
            {[
              ["Budget", "ligne par ligne"],
              ["Étapes", "dans l'ordre"],
              ["Adresses", "dans votre ville"],
            ].map(([a, b]) => (
              <div key={a}>
                <p className="font-titre text-[15px] font-semibold text-ink">{a}</p>
                <p className="text-mention text-ink-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Reveler comme="section" aria-labelledby="titre-projets" className="py-8">
        <h2 id="titre-projets" className="mb-4 text-[22px] text-ink">
          Quel que soit votre projet
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PROJETS.map(({ Icone, nom, detail }) => (
            <li key={nom} className="carte flex flex-col gap-2 rounded-carte p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 text-green-700">
                <Icone aria-hidden size={20} />
              </span>
              <h3 className="text-[16px] text-ink">{nom}</h3>
              <p className="text-petit text-ink-muted">{detail}</p>
            </li>
          ))}
        </ul>
      </Reveler>

      <section aria-labelledby="titre-destinations" className="py-8">
        <Reveler className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titre-destinations" className="text-[22px] text-ink">
              {t.pays || DESTINATIONS.length} destinations, des opportunités réelles
            </h2>
            <p className="mt-1 text-petit text-ink-muted">Bourses officielles, métiers qui recrutent, offres d&apos;emploi en direct : touchez un pays pour tout voir.</p>
          </div>
          <Link href="/destinations" className="inline-flex min-h-[44px] items-center gap-1 text-petit font-semibold text-green-700 underline">
            Toutes les destinations <ArrowRight aria-hidden size={15} />
          </Link>
        </Reveler>
        {bande.length ? (
          <div className="relative -mx-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
            <ul className={`${css.bande} gap-3 px-4 py-1`} style={{ ["--duree" as string]: `${Math.max(40, bande.length * 6)}s` }}>
              {[...bande, ...bande].map((d, i) => (
                <li key={`${d.code}-${i}`} aria-hidden={i >= bande.length} className="w-[240px] shrink-0 sm:w-[270px]">
                  <CartePays d={d} priorite={i < 4} />
                </li>
              ))}
            </ul>
          </div>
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

      <Reveler comme="section" aria-labelledby="titre-atouts" className="py-8">
        <h2 id="titre-atouts" className="mb-4 text-[22px] text-ink">
          Ce que vous trouvez à l&apos;intérieur
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {ATOUTS.map(({ Icone, titre, texte }) => (
            <li key={titre} className="carte flex items-start gap-3 rounded-carte p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                <Icone aria-hidden size={20} />
              </span>
              <div>
                <h3 className="text-[16px] text-ink">{titre}</h3>
                <p className="mt-1 text-petit leading-relaxed text-ink-muted">{texte}</p>
              </div>
            </li>
          ))}
        </ul>
      </Reveler>

      <Reveler comme="section" aria-labelledby="titre-etapes" className="py-8">
        <h2 id="titre-etapes" className="mb-4 text-[22px] text-ink">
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

      <Reveler comme="section" aria-labelledby="titre-questions" className="py-8">
        <h2 id="titre-questions" className="mb-4 text-[22px] text-ink">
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

      <Reveler comme="section" className="carte-phare mt-6 flex flex-col items-center gap-4 rounded-carte px-5 py-10 text-center">
        <h2 className="titre-lueur max-w-[22ch] text-[28px]">Savoir où vous en êtes prend cinq minutes.</h2>
        <Link href="/inscription" className="bouton-vert inline-flex min-h-[54px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-semibold">
          Commencer maintenant <ArrowRight aria-hidden size={18} />
        </Link>
        <p className="text-petit text-ink-muted">Votre nom et votre e-mail suffisent. Votre compte sert aussi sur Smart Book.</p>
      </Reveler>

      <footer className="mt-10 flex flex-col gap-1 border-t border-line pt-6 text-mention text-ink-muted">
        <p>{NOM} informe et accompagne. Il ne remplace ni un consulat, ni un avocat, et ne vend aucun visa.</p>
        <p>Un service de Frank Simo.</p>
      </footer>
    </div>
  );
}
