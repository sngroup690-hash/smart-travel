import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  ShieldCheck,
  Star,
  Zap,
} from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { Reveler } from "@/components/travel/vitrine/Animations";
import { GUIDES, prixFormate, trouverGuide } from "@/lib/travel/guides-ebooks";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const g = trouverGuide(slug);
  if (!g) return {};
  return {
    title: `${g.titre} | Smart TRAVEL Guide`,
    description: g.descriptionLongue.slice(0, 160),
    alternates: { canonical: `/guides/${slug}` },
    openGraph: {
      title: `${g.titre} | Smart TRAVEL Guide`,
      description: g.description,
      url: `/guides/${slug}`,
      images: [{ url: g.image, width: 800, height: 1000 }],
    },
  };
}

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

function BoutonAchat({ lien, prix, prixBarre }: { lien: string; prix: number; prixBarre?: number }) {
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-end sm:gap-5">
      <div>
        <p className="text-mention text-ink-muted">Format PDF · Téléchargement immédiat</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-titre text-[36px] font-bold text-green-700">{prixFormate(prix)}</span>
          {prixBarre ? (
            <span className="text-[16px] text-ink-muted line-through">{prixFormate(prixBarre)}</span>
          ) : null}
        </div>
      </div>
      <a
        href={lien}
        target="_blank"
        rel="noopener noreferrer"
        className="bouton-vert inline-flex min-h-[56px] items-center justify-center gap-2 rounded-champ px-8 text-[17px] font-bold shadow-lg shadow-green-900/20 transition-transform active:scale-[0.97]"
      >
        Acheter le guide
        <ExternalLink aria-hidden size={16} />
      </a>
    </div>
  );
}

function FaqItem({ q, r }: { q: string; r: string }) {
  return (
    <details className="group rounded-carte border border-line bg-[var(--carte-haut)] transition-colors open:border-green-700/40">
      <summary className="flex cursor-pointer items-center gap-3 px-5 py-4 text-[16px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <HelpCircle aria-hidden size={18} className="shrink-0 text-green-700" />
        <span className="flex-1">{q}</span>
        <ChevronRight
          aria-hidden
          size={18}
          className="shrink-0 text-ink-muted transition-transform duration-300 group-open:rotate-90"
        />
      </summary>
      <div className="px-5 pb-5 pt-0 text-petit leading-relaxed text-ink-muted">{r}</div>
    </details>
  );
}

export default async function PageGuide({ params }: Params) {
  const { slug } = await params;
  const g = trouverGuide(slug);
  if (!g) notFound();

  const autresGuides = GUIDES.filter((a) => a.slug !== slug).slice(0, 3);

  return (
    <div className="min-h-dvh">
      {/* En-tête */}
      <header className="relative isolate overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: "radial-gradient(120% 90% at 30% 10%, var(--fond-haut), var(--bg) 70%)" }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgb(4 10 7 / 0.4) 0%, var(--bg) 100%)" }}
        />
        <EnTetePublic surPhoto />
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-4 pb-20 pt-6">
        {/* Fil d'Ariane */}
        <Link
          href="/guides"
          className="mb-6 inline-flex items-center gap-1.5 text-petit font-medium text-ink-muted transition-colors hover:text-green-700"
        >
          <ArrowLeft aria-hidden size={16} />
          Tous les guides
        </Link>

        {/* ═══ SECTION HÉRO ═══ */}
        <section className="mt-4 flex flex-col gap-8 lg:flex-row lg:gap-12">
          {/* Image avec effet */}
          <div className="shrink-0 lg:w-[380px]">
            <div className="carte-phare group relative aspect-[3/4] w-full overflow-hidden rounded-carte shadow-2xl shadow-black/30">
              <Image
                src={g.image}
                alt={g.titre}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="(max-width: 1024px) 100vw, 380px"
                priority
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
              />
              {g.badge ? (
                <span className="absolute top-4 left-4 rounded-full bg-green-700 px-4 py-1.5 text-petit font-bold text-on-green shadow-lg">
                  {g.badge}
                </span>
              ) : null}
              <div className="absolute bottom-4 left-4 right-4">
                <div className="flex items-center gap-2">
                  {g.drapeaux.map((d) => (
                    <span key={d} className="text-[28px]">{d}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Détails */}
          <div className="flex flex-1 flex-col gap-6">
            <div>
              <p className="mb-2 text-petit font-semibold tracking-wide text-green-700 uppercase">
                {g.sousTitre}
              </p>
              <h1 className="font-titre text-[30px] font-bold leading-tight text-ink sm:text-[40px]">
                {g.titre}
              </h1>
            </div>

            {/* Note et format */}
            <div className="flex flex-wrap items-center gap-4 text-petit">
              <span className="inline-flex items-center gap-1 text-yellow-500">
                <Star aria-hidden size={14} fill="currentColor" />
                <Star aria-hidden size={14} fill="currentColor" />
                <Star aria-hidden size={14} fill="currentColor" />
                <Star aria-hidden size={14} fill="currentColor" />
                <Star aria-hidden size={14} fill="currentColor" />
              </span>
              <span className="flex items-center gap-1.5 text-ink-muted">
                <FileText aria-hidden size={14} />
                PDF
              </span>
              <span className="flex items-center gap-1.5 text-ink-muted">
                <Zap aria-hidden size={14} />
                Téléchargement immédiat
              </span>
              <span className="flex items-center gap-1.5 text-ink-muted">
                <Globe aria-hidden size={14} />
                {g.pays.join(", ")}
              </span>
            </div>

            {/* Description longue */}
            <p className="text-[16px] leading-[1.75] text-ink-muted">{g.descriptionLongue}</p>

            {/* Pays couverts */}
            <div className="flex flex-wrap gap-2">
              {g.pays.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[var(--carte-haut)] px-3.5 py-2 text-petit font-medium text-ink"
                >
                  {p}
                </span>
              ))}
            </div>

            {/* Bouton d'achat principal */}
            <Reveler>
              <div className="carte-phare rounded-carte p-6">
                <BoutonAchat lien={g.lienAchat} prix={g.prix} prixBarre={g.prixBarre} />
                <p className="mt-3 flex items-center gap-1.5 text-mention text-ink-muted">
                  <Download aria-hidden size={14} />
                  Paiement sécurisé par Mobile Money · Reçu par email
                </p>
              </div>
            </Reveler>
          </div>
        </section>

        {/* ═══ CE QUE CONTIENT LE GUIDE ═══ */}
        <Reveler className="mt-14">
          <section>
            <h2 className="mb-6 flex items-center gap-3 font-titre text-[24px] font-bold text-ink">
              <ShieldCheck aria-hidden size={22} className="text-green-700" />
              Ce que contient ce guide
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {g.contenu.map((item, i) => (
                <li
                  key={i}
                  className="carte flex items-start gap-3 rounded-carte p-4 transition-colors hover:border-green-700/40"
                >
                  <CheckCircle2 aria-hidden size={18} className="mt-0.5 shrink-0 text-green-700" />
                  <span className="text-[15px] leading-relaxed text-ink">{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </Reveler>

        {/* ═══ POURQUOI CE GUIDE ═══ */}
        <Reveler className="mt-14">
          <section className="carte-phare rounded-carte p-6 sm:p-8">
            <h2 className="mb-5 font-titre text-[22px] font-bold text-ink">
              Pourquoi ce guide et pas une agence ?
            </h2>
            <div className="grid gap-6 sm:grid-cols-3">
              {[
                {
                  icone: ShieldCheck,
                  titre: "Sources officielles",
                  texte: "Chaque information vient directement des sites officiels des gouvernements et ambassades. Pas de rumeurs, pas d'approximations.",
                },
                {
                  icone: Download,
                  titre: "Économisez des centaines de milliers",
                  texte: "Une agence d'immigration facture entre 500 000 et 2 000 000 FCFA. Ce guide vous donne les mêmes informations, pour une fraction du prix.",
                },
                {
                  icone: BookOpen,
                  titre: "À votre rythme",
                  texte: "Lisible sur téléphone ou ordinateur. Revenez-y autant de fois que vous le souhaitez, à n'importe quelle étape de votre parcours.",
                },
              ].map(({ icone: Icone, titre, texte }) => (
                <div key={titre} className="flex flex-col gap-2">
                  <Icone aria-hidden size={24} className="text-green-700" />
                  <h3 className="font-titre text-[17px] font-semibold text-ink">{titre}</h3>
                  <p className="text-petit leading-relaxed text-ink-muted">{texte}</p>
                </div>
              ))}
            </div>
          </section>
        </Reveler>

        {/* ═══ FAQ ═══ */}
        {g.faq.length > 0 && (
          <Reveler className="mt-14">
            <section>
              <h2 className="mb-6 flex items-center gap-3 font-titre text-[24px] font-bold text-ink">
                <HelpCircle aria-hidden size={22} className="text-green-700" />
                Questions fréquentes
              </h2>
              <div className="flex flex-col gap-3">
                {g.faq.map((item) => (
                  <FaqItem key={item.q} q={item.q} r={item.r} />
                ))}
              </div>
            </section>
          </Reveler>
        )}

        {/* ═══ DEUXIÈME BOUTON D'ACHAT ═══ */}
        <Reveler className="mt-14">
          <div className="carte-phare flex flex-col items-center gap-5 rounded-carte p-8 text-center">
            <h2 className="font-titre text-[24px] font-bold text-ink">
              Prêt à partir ?
            </h2>
            <p className="max-w-[50ch] text-[16px] leading-relaxed text-ink-muted">
              Téléchargez votre guide maintenant et commencez vos démarches dès aujourd&apos;hui. Tout est dedans.
            </p>
            <BoutonAchat lien={g.lienAchat} prix={g.prix} prixBarre={g.prixBarre} />
          </div>
        </Reveler>

        {/* ═══ GARANTIE ═══ */}
        <Reveler className="mt-10">
          <div className="flex items-start gap-3 rounded-carte border border-line bg-[var(--carte-haut)] p-5">
            <BookOpen aria-hidden size={20} className="mt-0.5 shrink-0 text-green-700" />
            <div>
              <p className="font-semibold text-ink">Téléchargement immédiat après le paiement</p>
              <p className="mt-1 text-petit text-ink-muted">
                Vous recevez le lien de téléchargement du PDF tout de suite après le paiement par Mobile Money.
                Le guide est lisible sur n&apos;importe quel appareil (téléphone, tablette, ordinateur).
              </p>
            </div>
          </div>
        </Reveler>

        {/* ═══ AUTRES GUIDES ═══ */}
        {autresGuides.length > 0 && (
          <Reveler className="mt-14">
            <section>
              <h2 className="mb-5 font-titre text-[22px] font-bold text-ink">
                D&apos;autres guides pour partir
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {autresGuides.map((a) => (
                  <li key={a.slug}>
                    <Link
                      href={`/guides/${a.slug}`}
                      className="carte group flex h-full flex-col overflow-hidden rounded-carte transition-colors hover:border-green-600"
                    >
                      <div className="relative aspect-[16/10] w-full">
                        <Image
                          src={a.image}
                          alt={a.titre}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                      </div>
                      <div className="flex flex-1 flex-col gap-1.5 p-4">
                        <div className="flex items-center gap-1.5">
                          {a.drapeaux.map((d) => (
                            <span key={d} className="text-[18px]">{d}</span>
                          ))}
                          <span className="text-mention text-ink-muted">{a.sousTitre}</span>
                        </div>
                        <h3 className="font-titre text-[17px] font-semibold leading-snug text-ink">
                          {a.titre}
                        </h3>
                        <div className="mt-auto flex items-center justify-between pt-3">
                          <span className="font-titre text-[18px] font-bold text-green-700">
                            {prixFormate(a.prix)}
                          </span>
                          <ChevronRight
                            aria-hidden
                            size={18}
                            className="text-ink-muted transition-colors group-hover:text-green-700"
                          />
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </Reveler>
        )}

        {/* Pied de page */}
        <Reveler className="mt-14">
          <PiedPublic />
        </Reveler>
      </main>
    </div>
  );
}
