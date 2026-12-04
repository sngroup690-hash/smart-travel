import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, CheckCircle2, Download, ExternalLink, ShieldCheck } from "lucide-react";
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
    description: g.description,
    alternates: { canonical: `/guides/${slug}` },
    openGraph: {
      title: `${g.titre} | Smart TRAVEL Guide`,
      description: g.description,
      url: `/guides/${slug}`,
      images: [{ url: g.image, width: 600, height: 400 }],
    },
  };
}

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

const AVANTAGES = [
  "Sources officielles vérifiées et mises à jour",
  "Démarches expliquées pas à pas",
  "Les vrais montants (pas les estimations)",
  "Les pièges que font 90 % des candidats",
  "Liens directs vers les sites officiels",
  "Lisible sur téléphone et ordinateur",
];

export default async function PageGuide({ params }: Params) {
  const { slug } = await params;
  const g = trouverGuide(slug);
  if (!g) notFound();

  const autresGuides = GUIDES.filter((a) => a.slug !== slug).slice(0, 3);

  return (
    <div className="min-h-dvh">
      <header className="relative isolate overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: "radial-gradient(120% 90% at 30% 10%, var(--fond-haut), var(--bg) 70%)",
          }}
        />
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(4 10 7 / 0.4) 0%, var(--bg) 100%)" }} />
        <EnTetePublic surPhoto />
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-6">
        {/* Fil d'Ariane */}
        <Link href="/guides" className="mb-6 inline-flex items-center gap-1.5 text-petit font-medium text-ink-muted hover:text-green-700 transition-colors">
          <ArrowLeft aria-hidden size={16} />
          Tous les guides
        </Link>

        {/* Contenu principal */}
        <div className="mt-4 flex flex-col gap-8 lg:flex-row lg:gap-10">
          {/* Image */}
          <div className="shrink-0 lg:w-[380px]">
            <div className="carte-phare relative aspect-[3/4] w-full overflow-hidden rounded-carte">
              <Image src={g.image} alt={g.titre} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 380px" priority />
              {g.badge ? (
                <span className="absolute top-3 left-3 rounded-full bg-green-700 px-3 py-1 text-mention font-bold text-on-green">{g.badge}</span>
              ) : null}
            </div>
          </div>

          {/* Détails */}
          <div className="flex flex-1 flex-col gap-5">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {g.drapeaux.map((d) => (
                  <span key={d} className="text-[24px]">{d}</span>
                ))}
                <span className="text-petit font-semibold text-green-700 uppercase tracking-wide">{g.sousTitre}</span>
              </div>
              <h1 className="font-titre text-[28px] font-bold leading-tight text-ink sm:text-[36px]">{g.titre}</h1>
            </div>

            <p className="text-[16px] leading-relaxed text-ink-muted">{g.description}</p>

            {/* Pays couverts */}
            <div className="flex flex-wrap gap-2">
              {g.pays.map((p) => (
                <span key={p} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[var(--carte-haut)] px-3 py-1.5 text-petit font-medium text-ink">
                  {p}
                </span>
              ))}
            </div>

            {/* Ce que contient le guide */}
            <div className="carte rounded-carte p-5">
              <h2 className="mb-3 flex items-center gap-2 font-titre text-[16px] font-semibold text-ink">
                <ShieldCheck aria-hidden size={18} className="text-green-700" />
                Ce que contient ce guide
              </h2>
              <ul className="flex flex-col gap-2">
                {AVANTAGES.map((a) => (
                  <li key={a} className="flex items-start gap-2 text-petit text-ink-muted">
                    <CheckCircle2 aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>

            {/* Prix et bouton d'achat */}
            <div className="carte-phare flex flex-col items-center gap-4 rounded-carte p-6 text-center sm:flex-row sm:text-left">
              <div className="flex-1">
                <p className="text-mention text-ink-muted">Format PDF · Téléchargement immédiat</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-titre text-[32px] font-bold text-green-700">{prixFormate(g.prix)}</span>
                  {g.prixBarre ? (
                    <span className="text-[16px] text-ink-muted line-through">{prixFormate(g.prixBarre)}</span>
                  ) : null}
                </div>
                <p className="mt-1 flex items-center justify-center gap-1.5 text-mention text-ink-muted sm:justify-start">
                  <Download aria-hidden size={14} />
                  Paiement sécurisé par Mobile Money
                </p>
              </div>
              <a
                href={g.lienAchat}
                target="_blank"
                rel="noopener noreferrer"
                className="bouton-vert inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ px-6 text-[16px] font-bold"
              >
                Acheter le guide
                <ExternalLink aria-hidden size={16} />
              </a>
            </div>

            {/* Garantie */}
            <p className="flex items-start gap-2 text-petit text-ink-muted">
              <BookOpen aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              Après le paiement, vous recevez immédiatement le lien de téléchargement du PDF. Lisible sur n&apos;importe quel appareil.
            </p>
          </div>
        </div>

        {/* Autres guides */}
        {autresGuides.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-5 font-titre text-[22px] font-bold text-ink">D&apos;autres guides pour partir</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {autresGuides.map((a) => (
                <li key={a.slug}>
                  <Link
                    href={`/guides/${a.slug}`}
                    className="carte group flex h-full flex-col overflow-hidden rounded-carte transition-colors hover:border-green-600"
                  >
                    <div className="relative aspect-[16/10] w-full">
                      <Image src={a.image} alt={a.titre} fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 p-4">
                      <div className="flex items-center gap-1.5">
                        {a.drapeaux.map((d) => (
                          <span key={d} className="text-[18px]">{d}</span>
                        ))}
                        <span className="text-mention text-ink-muted">{a.sousTitre}</span>
                      </div>
                      <h3 className="font-titre text-[17px] font-semibold text-ink leading-snug">{a.titre}</h3>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <span className="font-titre text-[18px] font-bold text-green-700">{prixFormate(a.prix)}</span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Reveler className="mt-14">
          <PiedPublic />
        </Reveler>
      </main>
    </div>
  );
}
