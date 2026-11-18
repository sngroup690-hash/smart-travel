"use client";

// Le guide pratique offert à chaque inscrit (Frank, 18/11/2026) : il aide à préparer son départ AUSSI en dehors de la
// plateforme, et chaque étape renvoie vers la page de Smart TRAVEL qui va plus loin (montants exacts du pays,
// démarches dans sa ville, offres réelles, entraînement aux tests…). C'est aussi le mode d'emploi de la plateforme.
// Règle de Frank : ne jamais promettre un visa, ne jamais inventer un chiffre → aucun montant ici, ils sont dans
// la plateforme, pays par pays, avec leur source officielle.

import Link from "next/link";
import { ArrowRight, BookOpen, Download, ShieldAlert } from "lucide-react";
import { NOM } from "./Coque";
import { VIDEO_PRETE, VideoExplication } from "./VideoExplication";

type Etape = { titre: string; texte: string[]; aFaire: string[]; lien: { href: string; libelle: string; pourquoi: string } };

const ETAPES: Etape[] = [
  {
    titre: "Choisir le bon projet et le bon pays",
    texte: [
      "Étudier, travailler, apprendre la langue ou voyager : chaque projet a son visa, ses délais et son budget. Partir « n'importe où, n'importe comment » est la première cause d'échec et d'argent perdu.",
      "Choisissez d'abord le projet, puis comparez deux ou trois pays sur trois questions : est-ce que mon profil est accepté ? combien cela coûte vraiment ? combien de temps faut-il ?",
    ],
    aFaire: ["Écrire en une phrase votre projet (exemple : « un master en informatique au Canada »)", "Noter deux pays de secours", "Faire le point sur votre diplôme, votre expérience et vos langues"],
    lien: { href: "/projet", libelle: "Faire mon dossier de faisabilité", pourquoi: "En 5 questions, Smart TRAVEL calcule si votre projet est faisable dans le pays choisi, avec les montants officiels." },
  },
  {
    titre: "Le passeport, avant tout le reste",
    texte: [
      "Sans passeport valide, aucune démarche n'avance. Beaucoup de pays demandent qu'il reste valable plusieurs mois après la date prévue de retour : vérifiez la règle du pays visé avant de payer quoi que ce soit.",
      "Demandez-le ou renouvelez-le dès maintenant : c'est souvent l'étape la plus longue au départ.",
    ],
    aFaire: ["Vérifier la date de fin de validité", "Préparer acte de naissance, carte d'identité et photos aux normes", "Garder une copie numérique de chaque pièce"],
    lien: { href: "/demarches", libelle: "Voir les démarches dans ma ville", pourquoi: "Les bureaux, les pièces demandées et l'ordre des démarches près de chez vous." },
  },
  {
    titre: "Le vrai budget, sans surprise",
    texte: [
      "Un départ coûte bien plus que le billet : frais de visa, frais de dossier, traductions, assurance, logement des premiers mois et, souvent, une preuve de ressources (argent sur un compte ou garant).",
      "Les montants changent d'un pays à l'autre et d'une année à l'autre. Ne vous fiez jamais à un chiffre entendu dans un groupe : prenez celui de la source officielle.",
    ],
    aFaire: ["Lister ce que vous pouvez réellement mobiliser : épargne, famille, garant", "Prévoir une marge pour les imprévus", "Ne rien payer avant d'avoir le total"],
    lien: { href: "/accueil", libelle: "Voir mon budget réel", pourquoi: "Le budget de votre projet pour le pays visé, en FCFA, à partir des montants officiels." },
  },
  {
    titre: "Les documents, propres et dans l'ordre",
    texte: [
      "Diplômes, relevés de notes, attestations de travail, casier judiciaire : la plupart des dossiers demandent des copies certifiées, parfois traduites par un traducteur agréé et légalisées.",
      "Un dossier incomplet est la cause la plus fréquente de refus. Classez tout dans un seul dossier, papier et numérique.",
    ],
    aFaire: ["Rassembler diplômes et relevés", "Demander les attestations de travail", "Vérifier quelles pièces doivent être traduites ou légalisées pour le pays visé"],
    lien: { href: "/parcours", libelle: "Suivre ma feuille de route", pourquoi: "Chaque étape de votre départ dans l'ordre, pour ne rien oublier." },
  },
  {
    titre: "La langue du pays",
    texte: [
      "Beaucoup d'admissions et de visas demandent un test officiel : TCF ou DELF pour le français, IELTS pour l'anglais, Goethe ou TestDaF pour l'allemand, selon le pays et le projet.",
      "Un bon score ouvre des portes ; un score trop bas fait perdre une année. Entraînez-vous avant de payer l'examen.",
    ],
    aFaire: ["Vérifier le test et le niveau demandés", "Faire un essai pour connaître votre niveau", "Réserver la date de l'examen assez tôt"],
    lien: { href: "/langues", libelle: "M'entraîner aux tests", pourquoi: "Des sujets d'entraînement corrigés, au format des vrais examens." },
  },
  {
    titre: "L'admission ou l'emploi",
    texte: [
      "Pour étudier : une admission dans un établissement reconnu. Pour travailler : un contrat ou une offre d'un employeur réel. C'est cette pièce qui ouvre le visa.",
      "Postulez avec un CV au format du pays visé : un CV camerounais envoyé tel quel en Allemagne ou au Canada est souvent écarté.",
    ],
    aFaire: ["Préparer un CV au format du pays", "Postuler à plusieurs offres ou établissements", "Garder les preuves de chaque candidature"],
    lien: { href: "/emploi", libelle: "Voir les offres réelles", pourquoi: "Des offres d'emploi en direct dans 14 pays, et un CV au bon format en quelques minutes." },
  },
  {
    titre: "Le visa, auprès des seuls bureaux officiels",
    texte: [
      "La demande se fait auprès de l'ambassade, du consulat ou du centre officiel désigné par le pays (selon les pays : VFS Global, TLScontact…). Prenez rendez-vous uniquement sur leur site officiel.",
      "Personne ne peut vous garantir un visa. Celui qui le promet contre de l'argent vous arnaque.",
    ],
    aFaire: ["Trouver le bureau officiel du pays visé", "Prendre rendez-vous sur le site officiel", "Arriver avec le dossier complet, dans l'ordre demandé"],
    lien: { href: "/guide", libelle: "Ouvrir le guide de mon pays", pourquoi: "Le visa exact, les étapes du pays et ce qu'on vous demandera au rendez-vous." },
  },
  {
    titre: "Le billet et l'arrivée",
    texte: [
      "Achetez le billet seulement quand le visa est accordé (ou si le bureau demande une réservation, une réservation remboursable suffit souvent).",
      "Préparez vos premières semaines : logement, transport depuis l'aéroport, démarches d'arrivée (inscription, titre de séjour, compte bancaire).",
    ],
    aFaire: ["Ne pas acheter de billet avant le visa", "Réserver un logement pour les premières semaines", "Noter les démarches à faire dès l'arrivée"],
    lien: { href: "/conseiller", libelle: "Poser ma question au conseiller", pourquoi: "Une réponse à votre situation, à partir des sources officielles du pays." },
  },
];

const ARNAQUES = [
  "On vous promet un visa « garanti » contre de l'argent.",
  "On vous demande de payer par transfert à un particulier pour « accélérer » le dossier.",
  "Une offre d'emploi demande de l'argent pour un contrat ou un billet.",
  "Un « agent » refuse de vous montrer le site officiel du bureau des visas.",
];

export function GuideOffert() {
  return (
    <article className="guide-offert flex flex-col gap-6">
      <header className="rounded-carte bg-[#04140d] p-5 text-white ring-1 ring-[rgba(255,212,59,0.35)]">
        <p className="flex items-center gap-2 text-mention font-bold uppercase tracking-[0.2em] text-[#ffd43b]">
          <BookOpen aria-hidden size={16} /> Votre cadeau
        </p>
        <h1 className="mt-2 font-titre text-[26px] font-bold leading-tight sm:text-[32px]">Partir à l&apos;étranger, étape par étape</h1>
        <p className="mt-2 text-petit leading-relaxed text-[rgba(255,255,255,0.80)]">
          Le guide pratique complet pour préparer votre départ, même en dehors de la plateforme. À la fin de chaque étape, le bouton vous emmène dans {NOM}, là où l&apos;étape est faite pour votre pays, avec les vrais montants.
        </p>
        <button type="button" onClick={() => window.print()} className="imprimer-cache mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ffd43b] px-5 font-titre text-petit font-bold text-[#0e1712]">
          <Download aria-hidden size={17} /> Télécharger en PDF
        </button>
      </header>

      {VIDEO_PRETE ? (
        <section className="rounded-carte bg-[#04140d] px-4 py-6">
          <VideoExplication titre={`Toute la plateforme ${NOM}, étape par étape`} />
        </section>
      ) : null}

      {ETAPES.map((e, i) => (
        <section key={e.titre} className="carte rounded-carte p-5">
          <p className="text-mention font-bold uppercase tracking-[0.18em] text-green-700">Étape {i + 1} sur {ETAPES.length}</p>
          <h2 className="mt-1 font-titre text-[20px] font-bold leading-snug text-ink">{e.titre}</h2>
          {e.texte.map((t) => (
            <p key={t} className="mt-2 text-petit leading-relaxed text-ink-muted">{t}</p>
          ))}
          <p className="mt-4 text-petit font-semibold text-ink">À faire</p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {e.aFaire.map((a) => (
              <li key={a} className="flex gap-2 text-petit text-ink">
                <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-green-600" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
          <Link href={e.lien.href} className="mt-4 flex items-center gap-3 rounded-carte bg-green-100 p-3.5 text-ink ring-1 ring-green-600/30 transition hover:ring-green-600">
            <span className="min-w-0 flex-1">
              <span className="block font-titre text-[15px] font-bold">Dans {NOM} : {e.lien.libelle}</span>
              <span className="mt-0.5 block text-mention leading-snug text-ink-muted">{e.lien.pourquoi}</span>
            </span>
            <ArrowRight aria-hidden size={20} className="shrink-0 text-green-700" />
          </Link>
        </section>
      ))}

      <section className="carte rounded-carte p-5">
        <h2 className="flex items-center gap-2 font-titre text-[20px] font-bold text-ink">
          <ShieldAlert aria-hidden size={20} className="text-danger" /> Les arnaques à reconnaître
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {ARNAQUES.map((a) => (
            <li key={a} className="flex gap-2 text-petit text-ink">
              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-petit text-ink-muted">Dans le doute, ne payez rien et vérifiez dans {NOM} : chaque démarche y renvoie au site officiel.</p>
      </section>

      <Link href="/accueil" className="imprimer-cache flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-green-600 px-5 font-titre text-[17px] font-bold text-on-green">
        Continuer mon dossier dans {NOM} <ArrowRight aria-hidden size={20} />
      </Link>
      <p className="text-center text-mention text-ink-muted">travel.smartbookcm.com · Les montants et les étapes exactes de votre pays sont dans votre espace.</p>
    </article>
  );
}

/** La carte « Obtenir mon guide » de l'espace personnel. */
export function CarteGuideOffert() {
  return (
    <Link href="/guide-offert" className="flex items-center gap-3 rounded-carte bg-[#04140d] p-4 text-white ring-1 ring-[rgba(255,212,59,0.45)] transition hover:ring-[#ffd43b]">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#ffd43b] text-[#0e1712]">
        <BookOpen aria-hidden size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-mention font-bold uppercase tracking-[0.18em] text-[#ffd43b]">Votre cadeau</span>
        <span className="block font-titre text-[16px] font-bold leading-snug">Obtenir mon guide pratique complet</span>
        <span className="block text-mention text-[rgba(255,255,255,0.72)]">Partir à l&apos;étranger, étape par étape</span>
      </span>
      <ArrowRight aria-hidden size={20} className="shrink-0 text-[#ffd43b]" />
    </Link>
  );
}
