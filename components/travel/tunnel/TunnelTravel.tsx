// Page de vente du tunnel (demande de Frank, 16/11/2026) : là où arrivent les publicités payantes.
// Une vitrine de conversion : la promesse et le formulaire dès le premier écran, ce qui fait échouer les projets,
// ce que la personne obtient, les destinations et leurs vraies offres, le groupe WhatsApp, Frank Simo, les étapes,
// les questions qui lèvent les doutes, puis le formulaire à nouveau. Une barre « Finaliser mon inscription » reste
// visible. Règles : vrais chiffres seulement, jamais « gratuit 7 jours » avant l'entrée, pas de fausse urgence.

import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  CalendarX,
  FileWarning,
  Languages,
  ListChecks,
  MessageCircle,
  MessageSquare,
  ShieldAlert,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Logo, NOM } from "@/components/travel/Coque";
import { Drapeau } from "@/components/travel/Drapeau";
import { Compteur, Reveler } from "@/components/travel/vitrine/Animations";
import { CreditPhoto, FondPays, TitreAnime } from "@/components/travel/vitrine/Elements";
import { DESTINATIONS } from "@/lib/travel/pays";
import { totaux, versLePays, type ResumeDestination } from "@/lib/travel/vitrine";
import { BarreInscription, FormulaireTunnel } from "./FormulaireTunnel";
import { TrajetVisiteur, type Escale } from "./TrajetVisiteur";

const ECHECS: { Icone: LucideIcon; titre: string; texte: string }[] = [
  { Icone: Wallet, titre: "Un budget sous-estimé", texte: "Preuve de fonds, billet, logement : beaucoup découvrent les vrais montants trop tard, et le visa est refusé." },
  { Icone: ShieldAlert, titre: "Des intermédiaires qui coûtent cher", texte: "Faux agents, fausses offres d'emploi, frais cachés : des économies perdues, sans visa au bout." },
  { Icone: FileWarning, titre: "Un dossier incomplet", texte: "Une pièce manquante, une traduction oubliée, un document périmé, et tout est à refaire." },
  { Icone: CalendarX, titre: "Des démarches dans le désordre", texte: "Un rendez-vous pris trop tard, un test de langue passé après la date limite : des mois perdus." },
];

const GAINS: { Icone: LucideIcon; titre: string; texte: string }[] = [
  { Icone: Wallet, titre: "Votre faisabilité en 5 minutes", texte: "Votre argent comparé au budget officiel du pays, ligne par ligne, converti en FCFA." },
  { Icone: ListChecks, titre: "Une feuille de route claire", texte: "Chaque démarche dans l'ordre, du passeport à l'arrivée, avec les pièces à réunir." },
  { Icone: BadgeCheck, titre: "Des montants vérifiés", texte: "Chaque chiffre vient d'un site officiel, avec sa date et son lien. Rien n'est inventé." },
  { Icone: Briefcase, titre: "Des offres d'emploi réelles", texte: "Dans chaque pays, mises à jour, et votre CV au format attendu là-bas." },
  { Icone: Languages, titre: "Les langues pour réussir vos tests", texte: "TCF, TEF, allemand A1 à B2 : entraînement, examens blancs et correction de vos erreurs." },
  { Icone: MessageSquare, titre: "Un conseiller pour vos questions", texte: "Posez votre question à toute heure, recevez une réponse claire et sourcée." },
];

const QUESTIONS = [
  { q: "Le visa est-il garanti ?", r: "Non, et personne ne peut le garantir : la décision appartient au consulat. Smart TRAVEL vous donne les règles officielles, les montants exacts et l'ordre des démarches, pour déposer un dossier complet et éviter les erreurs qui coûtent un refus." },
  { q: "Êtes-vous une agence ou un agent d'immigration ?", r: "Non. Vous faites vos démarches vous-même, directement auprès des services officiels, sans intermédiaire à payer. Nous vous montrons le chemin." },
  { q: "Combien coûte l'inscription ?", r: "Rien. L'inscription ne demande ni paiement ni carte bancaire. Vous découvrez tout dans votre espace ; les formules, payables par Mobile Money, commencent à 1 000 FCFA par mois." },
  { q: "Je n'ai pas encore de passeport ou de diplôme. Est-ce pour moi ?", r: "Oui. Votre feuille de route commence par ce qu'il faut faire en premier, à partir de votre situation réelle." },
  { q: "À quoi sert le groupe WhatsApp ?", r: "À ne pas avancer seul. On y discute librement : vos questions, les expériences de ceux qui sont déjà partis, les nouvelles offres et les dates à ne pas manquer." },
];

function entier(n: number): string {
  return n.toLocaleString("fr-FR").replace(/[  ]/g, " ");
}

export function TunnelTravel({ destinations, pays = null }: { destinations: ResumeDestination[]; pays?: string | null }) {
  const choisi = pays ? DESTINATIONS.find((d) => d.code === pays) ?? null : null;
  const resume = choisi ? destinations.find((d) => d.code === choisi.code) ?? null : null;
  // Photo du haut : celle du pays choisi, sinon la destination qui a le plus d'offres et une photo.
  const vedette = resume ?? [...destinations].filter((d) => d.photo).sort((a, b) => b.offres - a.offres)[0] ?? null;
  const t = totaux(destinations);
  const ou = choisi ? versLePays(choisi.code, choisi.nom) : "à l'étranger";
  const offresPays = resume?.offres ?? 0;
  // Arrivée du trajet : le pays de la page, sinon les destinations qui ont le plus d'offres, l'une après l'autre.
  const escale = (code: string): Escale | null => {
    const d = DESTINATIONS.find((x) => x.code === code);
    return d ? { ville: d.ville, pays: d.nom } : null;
  };
  const arrivees: Escale[] = choisi
    ? [{ ville: choisi.ville, pays: choisi.nom }]
    : [...destinations]
        .sort((a, b) => b.offres - a.offres)
        .slice(0, 8)
        .map((d) => escale(d.code))
        .filter((e): e is Escale => e !== null);

  return (
    <div className="min-h-dvh bg-bg pb-24">
      {/* ------------------------------------------------------------ Premier écran : promesse + formulaire */}
      <section className="relative isolate overflow-hidden">
        {vedette ? <FondPays code={vedette.code} photo={vedette.photo} camera priorite /> : null}
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(4 10 7 / 0.62) 0%, rgb(4 10 7 / 0.78) 45%, var(--bg) 100%)" }} />
        <div className="relative mx-auto grid w-full max-w-[1080px] gap-6 px-4 pb-10 pt-safe lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10 lg:pb-16">
          <div className="flex flex-col gap-4 pt-4 text-[#ffffff] lg:pt-0">
            <div className="flex items-center gap-2">
              <Logo taille={34} />
              <span className="font-titre text-[17px] font-semibold">{NOM}</span>
            </div>
            <p className="inline-flex w-fit flex-wrap items-center gap-2 rounded-full border border-[rgba(255,255,255,0.25)] bg-[rgba(0,0,0,0.35)] px-3 py-1 text-mention text-[rgba(255,255,255,0.88)] backdrop-blur">
              {choisi ? <Drapeau code={choisi.code} taille={14} /> : <BadgeCheck aria-hidden size={14} className="text-[#3fe08e]" />}
              Études · Travail · Langues · Voyage
            </p>
            <TitreAnime texte={`Partir ${ou} avec un vrai plan, pas avec des promesses.`} className="font-titre text-[31px] font-bold leading-[1.08] sm:text-[42px] lg:text-[52px]" />
            <p className="max-w-[54ch] text-[16px] leading-relaxed text-[rgba(255,255,255,0.82)] sm:text-[17px]">
              {NOM} vous montre ce qui est possible pour vous, combien cela coûte vraiment en FCFA et chaque démarche dans l&apos;ordre. Sans agent, sans intermédiaire.
            </p>
            <TrajetVisiteur arrivees={arrivees} />
          </div>

          <div id="inscription" className="scroll-mt-4 rounded-carte border border-line bg-bg p-5 shadow-carte sm:p-6">
            <h2 className="font-titre text-[22px] font-bold leading-tight text-ink">Créez votre espace en 30 secondes</h2>
            <p className="mb-4 mt-1 text-petit text-ink-muted">Votre nom et votre e-mail suffisent. Pas de mot de passe à retenir.</p>
            <FormulaireTunnel pays={choisi?.code ?? null} />
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1080px] px-4">
        {/* ------------------------------------------------------------ Preuves chiffrées (base, jamais inventées) */}
        {t.offres > 0 || t.pays > 0 ? (
          <Reveler comme="section" className="grid grid-cols-2 gap-3 py-6 sm:grid-cols-3">
            {(choisi ? offresPays : t.offres) > 0 ? (
              <div className="rounded-carte border border-line p-4">
                <p className="font-titre text-[28px] font-bold text-green-700">
                  <Compteur valeur={choisi ? offresPays : t.offres} />
                </p>
                <p className="text-petit text-ink-muted">offres d&apos;emploi réelles {choisi ? ou : "en ce moment"}</p>
              </div>
            ) : null}
            {t.pays > 0 ? (
              <div className="rounded-carte border border-line p-4">
                <p className="font-titre text-[28px] font-bold text-green-700">
                  <Compteur valeur={t.pays} />
                </p>
                <p className="text-petit text-ink-muted">destinations détaillées</p>
              </div>
            ) : null}
            <div className="col-span-2 rounded-carte border border-line p-4 sm:col-span-1">
              <p className="flex items-center gap-2 font-titre text-[18px] font-bold text-ink">
                <BadgeCheck aria-hidden size={20} className="text-green-700" /> Sources officielles
              </p>
              <p className="text-petit text-ink-muted">chaque montant avec sa date et son lien</p>
            </div>
          </Reveler>
        ) : null}

        {/* ------------------------------------------------------------ Ce qui fait échouer */}
        <Reveler comme="section" className="py-10">
          <p className="text-mention font-semibold uppercase tracking-wider text-yellow-500">Avant de dépenser le moindre franc</p>
          <h2 className="mt-2 max-w-[24ch] font-titre text-[26px] font-bold leading-tight text-ink sm:text-[34px]">Ce qui fait échouer tant de projets de départ</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {ECHECS.map(({ Icone, titre, texte }) => (
              <li key={titre} className="flex gap-3 rounded-carte border border-line p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-yellow-100 text-yellow-500">
                  <Icone aria-hidden size={20} />
                </span>
                <span>
                  <span className="block font-semibold text-ink">{titre}</span>
                  <span className="mt-1 block text-petit leading-relaxed text-ink-muted">{texte}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[17px] font-semibold text-ink">{NOM} a été conçu pour que cela ne vous arrive pas.</p>
        </Reveler>

        {/* ------------------------------------------------------------ Ce que la personne obtient */}
        <Reveler comme="section" className="py-10">
          <p className="text-mention font-semibold uppercase tracking-wider text-green-700">Dès votre inscription</p>
          <h2 className="mt-2 font-titre text-[26px] font-bold leading-tight text-ink sm:text-[34px]">Tout ce qu&apos;il faut pour partir {ou}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GAINS.map(({ Icone, titre, texte }) => (
              <li key={titre} className="carte-phare flex gap-3 rounded-carte p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                  <Icone aria-hidden size={20} />
                </span>
                <span>
                  <span className="block font-semibold text-ink">{titre}</span>
                  <span className="mt-1 block text-petit leading-relaxed text-ink-muted">{texte}</span>
                </span>
              </li>
            ))}
          </ul>
        </Reveler>

        {/* ------------------------------------------------------------ Les destinations (photos, vraies offres) */}
        {!choisi && destinations.some((d) => d.photo) ? (
          <Reveler comme="section" className="py-8">
            <h2 className="font-titre text-[24px] font-bold text-ink sm:text-[30px]">{t.pays} destinations, avec leurs vraies offres</h2>
            <ul className="-mx-4 mt-5 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
              {destinations
                .filter((d) => d.photo)
                .slice(0, 12)
                .map((d) => (
                  <li key={d.code} className="relative flex h-[210px] w-[160px] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-carte border border-line">
                    <FondPays code={d.code} photo={d.photo} />
                    <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 35%, rgb(4 10 7 / 0.92) 100%)" }} />
                    <div className="relative p-3 text-[#ffffff]">
                      <p className="flex items-center gap-1.5 font-titre text-[16px] font-semibold">
                        <Drapeau code={d.code} taille={16} /> {d.nom}
                      </p>
                      {d.offres > 0 ? <p className="text-mention text-[rgba(255,255,255,0.80)]">{entier(d.offres)} offres d&apos;emploi</p> : null}
                    </div>
                  </li>
                ))}
            </ul>
          </Reveler>
        ) : null}

        {/* ------------------------------------------------------------ Le groupe WhatsApp */}
        <Reveler comme="section" className="py-10">
          <div className="carte-phare flex flex-col gap-4 rounded-carte p-6 sm:flex-row sm:items-center sm:gap-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
              <MessageCircle aria-hidden size={28} />
            </span>
            <div>
              <h2 className="font-titre text-[22px] font-bold leading-tight text-ink sm:text-[26px]">Vous n&apos;avancez plus seul</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                Juste après votre inscription, vous rejoignez le groupe WhatsApp {NOM}
                {choisi ? ` ${choisi.nom}` : ""}. On y discute librement : vos questions, l&apos;expérience de ceux qui sont déjà partis, les nouvelles offres et les dates à ne pas manquer.
              </p>
            </div>
          </div>
        </Reveler>

        {/* ------------------------------------------------------------ Frank Simo */}
        <Reveler comme="section" className="py-6">
          <div className="flex items-center gap-4 rounded-carte border border-line p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/frank-simo.webp" alt="Frank Simo" width={88} height={88} loading="lazy" className="h-[88px] w-[88px] shrink-0 rounded-full object-cover" />
            <div>
              <p className="font-titre text-[18px] font-bold text-ink">Une plateforme de Frank Simo</p>
              <p className="mt-1 text-petit leading-relaxed text-ink-muted">
                Notre règle : ne jamais promettre un visa et ne jamais inventer un chiffre. Ce que vous lisez dans {NOM} vient des services officiels.
              </p>
            </div>
          </div>
        </Reveler>

        {/* ------------------------------------------------------------ Les étapes */}
        <Reveler comme="section" className="py-10">
          <h2 className="font-titre text-[24px] font-bold text-ink sm:text-[30px]">Comment ça se passe</h2>
          <ol className="mt-5 grid gap-3 lg:grid-cols-3">
            {[
              { Icone: UserRound, titre: "Votre nom et votre e-mail", texte: "30 secondes. Votre espace se crée tout de suite." },
              { Icone: MessageCircle, titre: "Le groupe WhatsApp", texte: "Vous le rejoignez juste après : votre accès complet vous y attend." },
              { Icone: BookOpen, titre: "Votre plan de départ", texte: "Cinq questions sur votre projet, et votre feuille de route est prête." },
            ].map(({ Icone, titre, texte }, i) => (
              <li key={titre} className="flex gap-3 rounded-carte border border-line p-4">
                <span className="montant flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-700 font-titre text-[17px] font-bold text-on-green">{i + 1}</span>
                <span>
                  <span className="flex items-center gap-2 font-semibold text-ink">
                    <Icone aria-hidden size={17} className="text-green-700" /> {titre}
                  </span>
                  <span className="mt-1 block text-petit leading-relaxed text-ink-muted">{texte}</span>
                </span>
              </li>
            ))}
          </ol>
        </Reveler>

        {/* ------------------------------------------------------------ Questions */}
        <Reveler comme="section" className="py-8">
          <h2 className="font-titre text-[24px] font-bold text-ink sm:text-[30px]">Vos questions</h2>
          <div className="mt-4 flex flex-col divide-y divide-line rounded-carte border border-line px-4">
            {QUESTIONS.map(({ q, r }) => (
              <details key={q} className="group py-1">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink">
                  {q} <span aria-hidden className="text-green-700 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pb-4 text-petit leading-relaxed text-ink-muted">{r}</p>
              </details>
            ))}
          </div>
        </Reveler>

        {/* ------------------------------------------------------------ Dernier appel */}
        <section className="py-10">
          <div className="carte-phare mx-auto flex max-w-[520px] flex-col gap-4 rounded-carte p-5 sm:p-6">
            <h2 className="font-titre text-[24px] font-bold leading-tight text-ink">Votre départ {choisi ? ou : ""} commence par une bonne décision</h2>
            <p className="text-petit text-ink-muted">Créez votre espace maintenant : votre plan vous attend.</p>
            <FormulaireTunnel pays={choisi?.code ?? null} bouton="Créer mon espace" />
          </div>
        </section>

        <footer className="flex flex-col gap-2 border-t border-line py-6 text-mention text-ink-muted">
          <p>{NOM} informe et accompagne. Il ne remplace ni un consulat, ni un avocat, et ne vend aucun visa.</p>
          {vedette?.photo ? <CreditPhoto photo={vedette.photo} /> : null}
        </footer>
      </main>

      <BarreInscription />
    </div>
  );
}
