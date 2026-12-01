// Page de vente du tunnel Smart TRAVEL (demande de Frank, 16/11/2026) : là où arrivent les publicités payantes.
// Construite comme la page de l'atelier Smart Gain, qui convertit : UN grand titre en majuscules qui dit le résultat,
// UN gros bouton jaune qui clignote, tout de suite sous la promesse, qui revient après chaque section et ouvre le
// formulaire (nom + e-mail) par-dessus la page ; les freins levés tout de suite (✕ / ✓), les preuves chiffrées dès le
// haut, Frank Simo, ce qui fait échouer, ce que la personne obtient, les destinations, les 3 étapes, « pour vous si »,
// « soyons clairs », le dernier appel, les questions, et une barre fixe en bas avec le bouton, toujours visible.
// Règles : vrais chiffres seulement (base), jamais « gratuit 7 jours » avant l'entrée, aucune fausse urgence,
// aucune fausse notification, aucun faux témoignage.

import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  CalendarX,
  Check,
  FileWarning,
  Gift,
  Languages,
  ListChecks,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  PenLine,
  ShieldAlert,
  Sparkles,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Drapeau } from "@/components/travel/Drapeau";
import { VIDEO_PRETE, VideoExplication } from "@/components/travel/VideoExplication";
import { Compteur } from "@/components/travel/vitrine/Animations";
import { CreditPhoto, FondPays } from "@/components/travel/vitrine/Elements";
import { DESTINATIONS } from "@/lib/travel/pays";
import { totaux, versLePays, type OffreUne, type ResumeDestination } from "@/lib/travel/vitrine";
import { ModaleInscription } from "./ModaleInscription";
import { TrajetVisiteur, type Escale } from "./TrajetVisiteur";
import css from "./tunnel.module.css";

// Nom écrit ici : la constante de Coque vient d'un fichier client et ne se lit pas dans une phrase côté serveur.
const NOM = "Smart TRAVEL";
const JAUNE = "text-[#ffd43b]";

/** « 14 nov. » : la date d'une offre, sans l'année. */
function dateOffre(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
}

const SANS = ["Sans agent", "Sans frais cachés", "Sans fausses promesses"];

const ECHECS: { Icone: LucideIcon; titre: string; texte: string }[] = [
  { Icone: Wallet, titre: "Un budget sous-estimé", texte: "Preuve de fonds, billet, logement : beaucoup découvrent les vrais montants trop tard, et le visa est refusé." },
  { Icone: ShieldAlert, titre: "Des intermédiaires qui coûtent cher", texte: "Faux agents, fausses offres d'emploi, frais cachés : des économies perdues, sans visa au bout." },
  { Icone: FileWarning, titre: "Un dossier incomplet", texte: "Une pièce manquante, une traduction oubliée, un document périmé, et tout est à refaire." },
  { Icone: CalendarX, titre: "Des démarches dans le désordre", texte: "Un rendez-vous pris trop tard, un test de langue passé après la date limite : des mois perdus." },
];

const GAINS: { Icone: LucideIcon; titre: string; texte: string }[] = [
  { Icone: Wallet, titre: "Votre faisabilité en 5 minutes", texte: "Votre argent comparé au budget officiel du pays, ligne par ligne, converti en FCFA." },
  { Icone: ListChecks, titre: "Votre feuille de route", texte: "Chaque démarche dans l'ordre, du passeport à l'arrivée, avec les pièces à réunir." },
  { Icone: BadgeCheck, titre: "Les vrais montants", texte: "Chaque chiffre vient d'un site officiel, avec sa date et son lien. Rien n'est inventé." },
  { Icone: Briefcase, titre: "Des offres d'emploi réelles", texte: "Dans chaque pays, mises à jour, et votre CV au format attendu là-bas." },
  { Icone: Languages, titre: "Vos tests de langue", texte: "TCF, TEF, allemand A1 à B2 : entraînement, examens blancs, correction de vos erreurs." },
  { Icone: MessageSquare, titre: "Un conseiller à toute heure", texte: "Posez votre question, recevez une réponse claire et sourcée." },
];

const POUR_VOUS = [
  ["Vous voulez étudier à l'étranger", "admission, preuve de fonds, visa étudiant, bourses"],
  ["Vous voulez travailler à l'étranger", "offres réelles, CV au bon format, reconnaissance des diplômes"],
  ["Vous préparez un test de langue", "TCF, TEF, allemand A1 à B2"],
  ["Vous avez déjà eu un refus", "comprendre ce qui a manqué avant de redéposer"],
  ["Vous ne voulez plus payer d'intermédiaire", "vous faites vos démarches vous-même, guidé pas à pas"],
];

const CLAIRS = [
  "Personne ne peut garantir un visa, nous non plus : la décision appartient au consulat.",
  "Nous ne sommes ni une agence ni un cabinet : vous faites vos démarches vous-même, directement auprès des services officiels.",
  "Chaque montant vient d'un site officiel, avec sa date et son lien. Quand un chiffre n'est pas confirmé, nous le disons.",
  "L'inscription ne vous demande ni paiement ni carte bancaire.",
];

const QUESTIONS = [
  { q: "Le visa est-il garanti ?", r: "Non, et personne ne peut le garantir : la décision appartient au consulat. Smart TRAVEL vous donne les règles officielles, les montants exacts et l'ordre des démarches, pour déposer un dossier complet et éviter les erreurs qui coûtent un refus." },
  { q: "Êtes-vous une agence ou un agent d'immigration ?", r: "Non. Vous faites vos démarches vous-même, directement auprès des services officiels, sans intermédiaire à payer. Nous vous montrons le chemin." },
  { q: "Combien coûte l'inscription ?", r: "Rien. L'inscription ne demande ni paiement ni carte bancaire. Vous découvrez tout dans votre espace ; les formules, payables par Mobile Money, commencent à 1 000 FCFA par mois." },
  { q: "Je n'ai pas encore de passeport ou de diplôme. Est-ce pour moi ?", r: "Oui. Votre feuille de route commence par ce qu'il faut faire en premier, à partir de votre situation réelle." },
  { q: "À quoi sert le groupe WhatsApp ?", r: "À ne pas avancer seul. On y discute librement : vos questions, l'expérience de ceux qui sont déjà partis, les nouvelles offres et les dates à ne pas manquer. Votre accès complet vous y attend." },
];

function entier(n: number): string {
  return n.toLocaleString("fr-FR").replace(/[  ]/g, " ");
}

/** Mot souligné d'un trait tracé à la main. */
function Trait({ children }: { children: React.ReactNode }) {
  return (
    <span className={`${css.trait} ${JAUNE}`}>
      <span className="relative z-10">{children}</span>
      <svg aria-hidden viewBox="0 0 300 20" preserveAspectRatio="none">
        <path d="M4 15 C 70 7, 190 3, 296 8" pathLength={1} />
      </svg>
    </span>
  );
}

/** Le bouton du tunnel : un lien vers #inscription, intercepté par ModaleInscription (le formulaire s'ouvre par-dessus). */
// Frank (18/11/2026) : dire tout de suite qu'un guide pratique complet est offert dès l'inscription.
function CadeauGuide() {
  return (
    <a href="#inscription" className={`${css.verre} mx-auto mt-5 flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 ring-[rgba(255,212,59,0.45)]`}>
      <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-[#ffd43b] text-[#0e1712]">
        <Gift aria-hidden size={22} />
      </span>
      <span className="min-w-0">
        <span className={`block text-mention font-bold uppercase tracking-widest ${JAUNE}`}>Offert dès l&apos;inscription</span>
        <span className="block font-titre text-[16px] font-bold leading-snug">Le guide pratique complet « Partir à l&apos;étranger, étape par étape »</span>
        <span className="block text-mention text-[rgba(255,255,255,0.72)]">Pour faire vos démarches pas à pas, même en dehors de la plateforme.</span>
      </span>
    </a>
  );
}

function Bouton({ texte = "ACCÉDER À LA PLATEFORME", grand = false }: { texte?: string; grand?: boolean }) {
  return (
    <div className="flex flex-col items-center px-4">
      <a
        href="#inscription"
        className={`${css.clignote} inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-[#ffd43b] text-center font-titre font-bold tracking-wide text-[#0b1f17] ${
          grand ? "max-w-xl whitespace-nowrap px-3 py-6 text-[17px] shadow-[0_8px_0_#a16207] min-[400px]:text-[19px] sm:px-5 sm:text-[24px]" : "max-w-md whitespace-nowrap px-3 py-5 text-[16px] sm:px-4 sm:text-[18px]"
        }`}
      >
        {texte} <ArrowRight aria-hidden size={grand ? 24 : 20} className="flex-none" />
      </a>
      <p className="mt-3 flex items-center gap-1.5 text-mention text-[rgba(255,255,255,0.72)]">
        <Lock aria-hidden size={13} /> Aucune carte bancaire · Inscription en 30 secondes
      </p>
    </div>
  );
}

const sur = (x: string) => <p className={`text-center text-mention font-bold uppercase tracking-[0.25em] ${JAUNE}`}>{x}</p>;
const classeTitre = "mx-auto mt-3 max-w-3xl px-1 text-center font-titre text-[27px] font-bold leading-tight text-[#ffffff] sm:text-[36px]";
const carte = "rounded-2xl bg-[rgba(255,255,255,0.06)] ring-1 ring-[rgba(255,255,255,0.10)]";

export function TunnelTravel({ destinations, offres: toutesOffres = [], pays = null }: { destinations: ResumeDestination[]; offres?: OffreUne[]; pays?: string | null }) {
  const choisi = pays ? DESTINATIONS.find((d) => d.code === pays) ?? null : null;
  const resume = choisi ? destinations.find((d) => d.code === choisi.code) ?? null : null;
  const t = totaux(destinations);
  const ou = choisi ? versLePays(choisi.code, choisi.nom) : "à l'étranger";
  const offres = choisi ? resume?.offres ?? 0 : t.offres;
  const vedette = resume ?? [...destinations].filter((d) => d.photo).sort((a, b) => b.offres - a.offres)[0] ?? null;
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
  const avecPhoto = destinations.filter((d) => d.photo).sort((a, b) => b.offres - a.offres);
  // Les offres d'emploi en direct (demande de Frank : les mettre en avant) : celles du pays de la page d'abord,
  // jamais celles d'un pays avec une alerte (porte fermée) ; on postule depuis son espace, donc après l'inscription.
  const alerte = new Set(destinations.filter((d) => d.alerte).map((d) => d.code));
  const vues = new Set<string>();
  const sures = toutesOffres.filter((o) => {
    const cle = `${o.destination}|${o.titre}|${o.employeur}`.toLowerCase();
    if (alerte.has(o.destination) || vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
  const duPays = choisi ? sures.filter((o) => o.destination === choisi.code) : [];
  const offresVues = (duPays.length >= 3 ? duPays : [...duPays, ...sures.filter((o) => !duPays.includes(o))]).slice(0, 6);
  const nomPays = (code: string) => DESTINATIONS.find((d) => d.code === code)?.nom ?? code;

  return (
    <main className="min-h-dvh bg-[#011a14] pb-32 text-[#ffffff]">
      {/* bandeau du haut */}
      <a href="#inscription" className="block bg-[#ffd43b] px-4 py-2 text-center text-mention font-bold text-[#0b1f17] sm:text-petit">
        {NOM} · Études · Travail · Langues · Voyage · Inscription en 30 secondes
      </a>

      {/* ===== HAUT DE PAGE : tout est dit ici ===== */}
      <section className={`${css.futur} px-4 pb-14 pt-8 text-center sm:pt-14`}>
        <div className="relative mx-auto max-w-4xl">
          <p className={`${css.verre} inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-mention font-bold sm:text-petit`}>
            <span className={`h-2 w-2 rounded-full bg-[#ef4444] ${css.pulse}`} />
            {offres > 0 ? `${entier(offres)} offres d'emploi réelles en ce moment${choisi ? ` ${ou}` : ""}` : "Montants officiels, vérifiés et datés"}
          </p>
          <h1 className="mt-6 font-titre text-[29px] font-bold uppercase leading-[1.08] tracking-tight sm:text-[46px] md:text-[56px]">
            {choisi ? (
              <>
                Partez <span className={JAUNE}>{ou}</span> avec un vrai plan, sans vous faire <Trait>arnaquer</Trait>
              </>
            ) : (
              <>
                Partez étudier ou travailler à l&apos;étranger <span className={JAUNE}>sans vous faire</span> <Trait>arnaquer</Trait>
              </>
            )}
          </h1>
          <div className="mt-7">
            <Bouton grand />
          </div>
          <CadeauGuide />
          <ul className="mx-auto mt-6 flex max-w-2xl flex-wrap justify-center gap-2 text-petit font-semibold">
            {SANS.map((x) => (
              <li key={x} className={`${css.verre} flex items-center gap-1.5 rounded-full px-3.5 py-1.5`}>
                <X aria-hidden size={14} className="text-[#fda4af]" /> {x}
              </li>
            ))}
            <li className={`${css.verre} flex items-center gap-1.5 rounded-full px-3.5 py-1.5`}>
              <Check aria-hidden size={14} className={JAUNE} /> Les vrais montants en FCFA
            </li>
            <li className={`${css.verre} flex items-center gap-1.5 rounded-full px-3.5 py-1.5`}>
              <Check aria-hidden size={14} className={JAUNE} /> De vraies offres d&apos;emploi
            </li>
          </ul>
          <p className="mx-auto mt-6 max-w-2xl text-[16px] leading-relaxed text-[rgba(255,255,255,0.80)] sm:text-[18px]">
            {NOM} vous montre ce qui est possible pour vous, combien cela coûte vraiment et chaque démarche dans l&apos;ordre, jusqu&apos;à l&apos;arrivée.
          </p>

          {/* le trajet de la personne : depuis son pays */}
          <div className={`${css.verre} mx-auto mt-8 flex max-w-xl justify-center rounded-2xl px-4 py-4`}>
            <TrajetVisiteur arrivees={arrivees} />
          </div>
        </div>

        {/* les chiffres, tout de suite (base, jamais inventés) */}
        <div className="relative mx-auto mt-8 grid max-w-3xl grid-cols-3 divide-x divide-[rgba(255,255,255,0.10)] rounded-2xl bg-[rgba(255,255,255,0.06)] ring-1 ring-[rgba(255,255,255,0.10)]">
          {[
            [offres, "offres d'emploi réelles"],
            [t.pays, "pays détaillés"],
            [100, "% de sources officielles"],
          ].map(([v, l]) => (
            <div key={String(l)} className="px-2 py-5">
              <p className={`font-titre text-[22px] font-bold sm:text-[32px] ${JAUNE}`}>{Number(v) > 0 ? <Compteur valeur={Number(v)} /> : "—"}</p>
              <p className="mt-1 text-mention text-[rgba(255,255,255,0.70)] sm:text-petit">{l}</p>
            </div>
          ))}
        </div>

        {/* Frank Simo, tout de suite : une photo et une ligne vraie */}
        <div className="relative mx-auto mt-8 flex max-w-xl items-center gap-4 rounded-2xl bg-[rgba(255,255,255,0.06)] p-4 text-left ring-1 ring-[rgba(255,255,255,0.10)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/frank-simo.webp" alt="Frank Simo" width={80} height={80} className="h-20 w-20 flex-none rounded-2xl object-cover ring-2 ring-[rgba(255,212,59,0.6)]" />
          <div>
            <p className="text-mention font-bold uppercase tracking-widest text-[#6ee7b7]">Une plateforme de</p>
            <p className="mt-0.5 font-titre text-[19px] font-bold">Frank Simo</p>
            <p className="mt-1 text-petit leading-snug text-[#fde68a]">Sa règle : ne jamais promettre un visa, ne jamais inventer un chiffre.</p>
          </div>
        </div>
      </section>

      {/* ===== LA VIDÉO : toute la plateforme, étape par étape (Frank, 18/11/2026) ===== */}
      {VIDEO_PRETE ? (
        <section className="px-4 pb-6 pt-2">
          <VideoExplication titre={`Voyez tout ${NOM} en vidéo`} />
          <div className="mt-6 flex justify-center">
            <Bouton />
          </div>
        </section>
      ) : null}

      {/* ===== LES OFFRES D'EMPLOI EN DIRECT (base, jamais inventées) ===== */}
      {offresVues.length > 0 ? (
        <section className="px-4 py-14">
          <p className={`flex items-center justify-center gap-2 text-center text-mention font-bold uppercase tracking-[0.25em] ${JAUNE}`}>
            <span className={`h-2 w-2 rounded-full bg-[#ef4444] ${css.pulse}`} /> En direct
          </p>
          <h2 className={classeTitre}>
            De <Trait>vraies offres d&apos;emploi</Trait> en ce moment{choisi && duPays.length >= 3 ? ` ${ou}` : ""}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[15px] leading-relaxed text-[rgba(255,255,255,0.75)]">
            {offres > 0 ? `${entier(offres)} offres réelles${choisi ? ` ${ou}` : ` dans ${t.pays} pays`}. ` : ""}Dans votre espace, vous recevez celles qui correspondent à votre métier, avec le lien pour postuler et votre CV au format du pays.
          </p>
          <ul className="mx-auto mt-10 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {offresVues.map((o, i) => (
              <li key={`${o.destination}-${o.titre}-${i}`} className={`flex flex-col gap-2 p-4 text-left ${carte}`}>
                <p className="flex items-center justify-between gap-2 text-mention text-[rgba(255,255,255,0.70)]">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#ffffff]">
                    <Drapeau code={o.destination} taille={16} /> <span className="truncate">{nomPays(o.destination)}</span>
                  </span>
                  {o.publieeLe ? <span className="shrink-0">publiée le {dateOffre(o.publieeLe)}</span> : null}
                </p>
                <h3 className="line-clamp-3 font-titre text-[16px] font-bold leading-snug">{o.titre}</h3>
                {o.employeur || o.lieu ? (
                  <p className="line-clamp-2 text-petit text-[rgba(255,255,255,0.72)]">
                    {o.employeur}
                    {o.employeur && o.lieu ? " · " : ""}
                    {o.lieu ? (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin aria-hidden size={12} /> {o.lieu}
                      </span>
                    ) : null}
                  </p>
                ) : null}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                  {o.visa ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(63,224,142,0.15)] px-2.5 py-1 text-mention font-semibold text-[#6ee7b7]">
                      <Sparkles aria-hidden size={12} /> Recrute aussi à l&apos;étranger
                    </span>
                  ) : (
                    <span />
                  )}
                  <a href="#inscription" className={`inline-flex items-center gap-1 text-petit font-bold ${JAUNE}`}>
                    <Lock aria-hidden size={13} /> Voir l&apos;offre
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-5 max-w-2xl text-center text-mention text-[rgba(255,255,255,0.60)]">
            Vérifiez toujours l&apos;employeur, et ne payez jamais pour être embauché.
          </p>
          <div className="mt-8">
            <Bouton texte="VOIR TOUTES LES OFFRES" />
          </div>
        </section>
      ) : null}

      {/* ===== CE QUI FAIT ÉCHOUER ===== */}
      <section className="px-4 py-14">
        {sur("Avant de dépenser le moindre franc")}
        <h2 className={classeTitre}>
          Ce qui fait <Trait>échouer</Trait> tant de projets de départ
        </h2>
        <ul className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2">
          {ECHECS.map(({ Icone, titre, texte }) => (
            <li key={titre} className={`flex items-start gap-3 p-4 text-left ${carte}`}>
              <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-[rgba(239,68,68,0.15)] text-[#fca5a5]">
                <Icone aria-hidden size={20} />
              </span>
              <span>
                <span className="block font-bold leading-snug">{titre}</span>
                <span className="mt-1 block text-petit leading-relaxed text-[rgba(255,255,255,0.72)]">{texte}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-8 max-w-2xl text-center text-[18px] font-bold">{NOM} a été conçu pour que cela ne vous arrive pas.</p>
        <div className="mt-8">
          <Bouton />
        </div>
      </section>

      {/* ===== CE QUE VOUS OBTENEZ ===== */}
      <section className={`${css.futur} px-4 py-14`}>
        <div className="relative">
          {sur("Dès votre inscription")}
          <h2 className={classeTitre}>
            Tout ce qu&apos;il faut pour partir {ou}, <Trait>au même endroit</Trait>
          </h2>
          <ul className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2">
            {GAINS.map(({ Icone, titre, texte }) => (
              <li key={titre} className={`${css.verre} flex items-start gap-3 rounded-2xl p-4 text-left`}>
                <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-[#ffd43b] text-[#0b1f17]">
                  <Icone aria-hidden size={20} />
                </span>
                <span>
                  <span className="block font-bold leading-snug">{titre}</span>
                  <span className="mt-1 block text-petit leading-relaxed text-[rgba(255,255,255,0.75)]">{texte}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-10">
            <Bouton />
          </div>
        </div>
      </section>

      {/* ===== LES DESTINATIONS (vraies photos, vraies offres) ===== */}
      {avecPhoto.length > 0 ? (
        <section className="py-14">
          {sur(choisi ? `${choisi.nom} et ${t.pays - 1} autres pays` : `${t.pays} destinations`)}
          <h2 className={`${classeTitre} px-4`}>
            Les pays, avec leurs <Trait>vraies offres</Trait>
          </h2>
          <ul className="mt-10 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:justify-center">
            {(resume?.photo ? [resume, ...avecPhoto.filter((d) => d.code !== resume.code)] : avecPhoto).slice(0, 12).map((d) => (
              <li key={d.code} className="relative flex h-[230px] w-[170px] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-2xl ring-1 ring-[rgba(255,255,255,0.12)]">
                <FondPays code={d.code} photo={d.photo} />
                <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 35%, rgb(1 11 8 / 0.94) 100%)" }} />
                <div className="relative p-3 text-left">
                  <p className="flex items-center gap-1.5 font-titre text-[17px] font-bold">
                    <Drapeau code={d.code} taille={16} /> {d.nom}
                  </p>
                  {d.offres > 0 ? <p className={`text-mention font-semibold ${JAUNE}`}>{entier(d.offres)} offres d&apos;emploi</p> : null}
                  {d.bourses > 0 ? <p className="text-mention text-[rgba(255,255,255,0.80)]">{d.bourses} bourse{d.bourses > 1 ? "s" : ""}</p> : null}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-10">
            <Bouton />
          </div>
        </section>
      ) : null}

      {/* ===== COMMENT ÇA SE PASSE ===== */}
      <section className={`${css.futur} px-4 py-14`}>
        <div className="relative">
          {sur("Comment ça se passe")}
          <h2 className={classeTitre}>
            Trois étapes, <Trait>c&apos;est tout</Trait>
          </h2>
          <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-3 md:gap-8">
            {[
              { Icone: PenLine, titre: "Vous vous inscrivez ici", texte: "Touchez le bouton, entrez votre nom et votre numéro WhatsApp. 30 secondes." },
              { Icone: MessageCircle, titre: `Vous rejoignez le groupe WhatsApp`, texte: `Juste après : on y discute, on s'entraide, et votre accès complet vous y attend${choisi ? ` (groupe ${choisi.nom})` : ""}.` },
              { Icone: BookOpen, titre: "Vous préparez votre départ", texte: "Cinq questions sur votre projet, et votre feuille de route est prête." },
            ].map(({ Icone, titre, texte }, i) => (
              <div key={titre} className={`relative p-6 text-left ${carte}`}>
                {i < 2 ? (
                  <span aria-hidden className="absolute -bottom-5 left-1/2 z-10 grid h-9 w-9 -translate-x-1/2 rotate-90 place-items-center rounded-full bg-[#ffd43b] text-[#0b1f17] md:-right-7 md:bottom-auto md:left-auto md:top-1/2 md:-translate-y-1/2 md:translate-x-0 md:rotate-0">
                    <ArrowRight size={16} />
                  </span>
                ) : null}
                <span className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#ffd43b] text-[#0b1f17]">
                    <Icone aria-hidden size={22} />
                  </span>
                  <span className={`text-mention font-bold uppercase tracking-widest ${JAUNE}`}>Étape {i + 1}</span>
                </span>
                <h3 className="mt-4 font-titre text-[19px] font-bold">{titre}</h3>
                <p className="mt-2 leading-relaxed text-[rgba(255,255,255,0.72)]">{texte}</p>
              </div>
            ))}
          </div>
          <div className="mt-12">
            <Bouton />
          </div>
        </div>
      </section>

      {/* ===== POUR VOUS SI ===== */}
      <section className="px-4 py-14">
        {sur(`${NOM} est pour vous si…`)}
        <h2 className={classeTitre}>
          Peu importe votre point de départ : ce qui compte, c&apos;est <Trait>d&apos;avancer dans l&apos;ordre</Trait>
        </h2>
        <ul className="mx-auto mt-10 max-w-2xl space-y-3">
          {POUR_VOUS.map(([a, b]) => (
            <li key={a} className={`flex gap-3 p-4 text-left ${carte}`}>
              <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full bg-[#ffd43b] text-[#0b1f17]">
                <Check aria-hidden size={14} />
              </span>
              <span>
                <b>{a}</b>
                <span className="text-[rgba(255,255,255,0.70)]"> — {b}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <Bouton />
        </div>
      </section>

      {/* ===== SOYONS CLAIRS ===== */}
      <section className="px-4 py-6">
        <div className="mx-auto max-w-3xl rounded-3xl border border-[rgba(255,212,59,0.4)] bg-[rgba(255,212,59,0.07)] p-6 sm:p-8">
          <h2 className="font-titre text-[23px] font-bold">Soyons clairs avant que vous vous inscriviez</h2>
          <ul className="mt-5 space-y-3">
            {CLAIRS.map((x) => (
              <li key={x} className="flex gap-3 leading-relaxed text-[rgba(255,255,255,0.86)]">
                <span className={JAUNE}>●</span>
                <span>{x}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ===== FRANK SIMO ===== */}
      <section className={`${css.futur} mt-8 px-4 py-14`}>
        <div className="relative mx-auto grid max-w-4xl items-center gap-8 md:grid-cols-[240px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/frank-simo.webp" alt="Frank Simo" width={224} height={256} loading="lazy" className="mx-auto h-64 w-56 rounded-3xl object-cover ring-2 ring-[rgba(255,212,59,0.5)]" />
          <div>
            <p className={`text-mention font-bold uppercase tracking-[0.25em] ${JAUNE}`}>Derrière {NOM}</p>
            <h2 className="mt-2 font-titre text-[30px] font-bold">Qui est Frank Simo ?</h2>
            <ul className="mt-4 space-y-2.5 leading-relaxed text-[rgba(255,255,255,0.86)]">
              <li>Entrepreneur basé à Douala, il crée des outils simples pour aider l&apos;Afrique francophone à avancer.</li>
              <li>Il a créé {NOM} pour que chacun prépare son départ avec les vraies informations, sans payer d&apos;intermédiaire.</li>
              <li>Sa règle : ne jamais promettre un visa, et ne jamais inventer un chiffre.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ===== DERNIER APPEL ===== */}
      <section id="inscription" className="scroll-mt-4 px-4 pb-14 pt-14 text-center">
        <div className={`${css.futur} mx-auto max-w-3xl rounded-[2rem] px-2 py-12 ring-1 ring-[rgba(255,212,59,0.3)]`}>
          <div className="relative">
            <h2 className="px-3 font-titre text-[28px] font-bold leading-tight md:text-[38px]">Votre départ {choisi ? ou : ""} commence aujourd&apos;hui</h2>
            <p className="mx-auto mt-3 max-w-xl px-3 text-[rgba(255,255,255,0.80)]">
              Créez votre espace en 30 secondes : votre plan{choisi ? ` pour ${choisi.nom}` : ""} vous attend, et votre guide pratique complet vous est offert tout de suite.
            </p>
            <div className="mt-8">
              <Bouton grand />
            </div>
            <CadeauGuide />
            <p className="mt-3 text-mention text-[rgba(255,255,255,0.60)]">Vos informations restent privées · Zéro spam</p>
          </div>
        </div>
      </section>

      {/* ===== QUESTIONS ===== */}
      <section className="bg-[#010b08] px-4 py-14">
        {sur("Vos questions avant de vous inscrire")}
        <div className="mx-auto mt-8 max-w-3xl space-y-2.5">
          {QUESTIONS.map(({ q, r }) => (
            <details key={q} className={`group p-5 ${carte}`}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-bold">
                {q}
                <span className={`text-[24px] transition group-open:rotate-45 ${JAUNE}`}>+</span>
              </summary>
              <p className="mt-3 text-left leading-relaxed text-[rgba(255,255,255,0.75)]">{r}</p>
            </details>
          ))}
        </div>
        <div className="mt-10">
          <Bouton texte="OUI, J'ACCÈDE À LA PLATEFORME" />
        </div>
      </section>

      <footer className="border-t border-[rgba(255,255,255,0.10)] px-4 py-8 text-center text-mention leading-relaxed text-[rgba(255,255,255,0.55)]">
        <p>{NOM} informe et accompagne. Il ne remplace ni un consulat, ni un avocat, et ne vend aucun visa.</p>
        {vedette?.photo ? (
          <div className="mt-2 [&_*]:!text-[rgba(255,255,255,0.55)]">
            <CreditPhoto photo={vedette.photo} />
          </div>
        ) : null}
      </footer>

      {/* barre fixe : le bouton reste toujours à portée de doigt */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[rgba(255,255,255,0.10)] bg-[rgba(1,26,20,0.92)] px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 backdrop-blur">
        {offres > 0 ? (
          <p className="mb-2 text-center text-mention font-bold text-[rgba(255,255,255,0.80)]">
            <span className={`mr-1.5 inline-block h-2 w-2 rounded-full bg-[#ef4444] ${css.pulse}`} />
            {entier(offres)} offres d&apos;emploi réelles en ce moment{choisi ? ` ${ou}` : ""}
          </p>
        ) : null}
        <a href="#inscription" className={`${css.clignote} mx-auto block max-w-xl rounded-2xl bg-[#ffd43b] py-4 text-center font-titre text-[17px] font-bold text-[#0b1f17]`}>
          ACCÉDER À LA PLATEFORME
        </a>
      </div>

      <ModaleInscription pays={choisi?.code ?? null} titre={`Accédez à ${NOM}`} />
    </main>
  );
}
