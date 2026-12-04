import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Gift,
  Lock,
  MessageCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Users,
} from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { Reveler } from "@/components/travel/vitrine/Animations";
import { CouvertureLivre, DrapeauxGuide } from "@/components/travel/guides/CouvertureLivre";
import {
  BOUTIQUE_STATS,
  GUIDES,
  WHATSAPP_SUPPORT,
  prixFormate,
  trouverGuide,
  type AvisClient,
  type GuideEbook,
} from "@/lib/travel/guides-ebooks";
import { DESCRIPTIONS_CHARIOW } from "@/lib/travel/guides-descriptions";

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
      images: [{ url: g.image, width: 1280, height: 853 }],
    },
  };
}

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

const MOYENS_PAIEMENT = ["MTN MoMo", "Orange Money", "Moov Money", "Wave", "Carte bancaire"];

function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .map((m) => m[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function totalPages(g: GuideEbook) {
  return (g.fichiers ?? []).reduce((s, f) => s + f.pages, 0);
}

function CarteAvis({ a }: { a: AvisClient }) {
  return (
    <figure className="flex w-[300px] shrink-0 flex-col gap-3 rounded-carte border border-line bg-[var(--carte-haut)] p-5 sm:w-[340px]">
      <figcaption className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-green-700/15 text-mention font-bold text-green-700">
          {initiales(a.nom)}
        </span>
        <span className="flex-1">
          <span className="flex items-center gap-1 text-petit font-semibold text-ink">
            {a.nom}
            <BadgeCheck aria-label="Achat vérifié" size={15} className="text-green-700" />
          </span>
          <span className="text-mention text-ink-muted">{a.quand === "Chariow" ? "Achat vérifié" : a.quand}</span>
        </span>
        <ThumbsUp aria-hidden size={18} className="text-green-700" />
      </figcaption>
      <blockquote className="text-[15px] leading-relaxed text-ink">{a.texte}</blockquote>
    </figure>
  );
}

function CarteAchat({ g }: { g: GuideEbook }) {
  const partage = `https://wa.me/?text=${encodeURIComponent(`${g.titre} : https://travel.smartbookcm.com/guides/${g.slug}`)}`;
  const aide = `https://wa.me/${WHATSAPP_SUPPORT}?text=${encodeURIComponent(`Bonjour, j'ai une question sur le guide « ${g.titre} ».`)}`;
  return (
    <div className="overflow-hidden rounded-carte border border-line bg-[var(--carte-haut)] shadow-2xl shadow-black/25">
      <div
        className="relative px-10 pt-8 pb-4"
        style={{ background: "radial-gradient(90% 80% at 50% 20%, #0B3D2E 0%, #011A14 75%)" }}
      >
        <CouvertureLivre guide={g} priorite className="max-w-[230px]" />
      </div>
      <div className="flex flex-col gap-4 p-5">
        {g.fichiers ? (
          <p className="flex items-center gap-2 text-mention text-ink-muted">
            <FileText aria-hidden size={14} className="text-green-700" />
            {g.fichiers.length} fichiers PDF · {totalPages(g)} pages au total
          </p>
        ) : null}
        <p className="text-center font-titre text-[34px] leading-none font-bold text-ink">{prixFormate(g.prix)}</p>
        <a
          href={g.lienAchat}
          target="_blank"
          rel="noopener noreferrer"
          className="bouton-vert bouton-brille relative inline-flex min-h-[54px] items-center justify-center gap-2 overflow-hidden rounded-champ px-6 text-[17px] font-bold"
        >
          <Download aria-hidden size={18} />
          Télécharger maintenant
        </a>
        <p className="flex items-center justify-center gap-1.5 text-mention text-ink-muted">
          <Lock aria-hidden size={13} />
          Paiement sécurisé · fichiers reçus tout de suite par email
        </p>
        <div>
          <p className="mb-2 text-center text-mention text-ink-muted">Moyens de paiement</p>
          <ul className="flex flex-wrap justify-center gap-1.5">
            {MOYENS_PAIEMENT.map((m) => (
              <li key={m} className="rounded-full border border-line px-2.5 py-1 text-mention font-medium text-ink">
                {m}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-petit">
          <a href={partage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-ink-muted hover:text-green-700">
            <Share2 aria-hidden size={15} /> Partager
          </a>
          <a href={aide} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-ink-muted hover:text-green-700">
            <MessageCircle aria-hidden size={15} /> Une question ?
          </a>
        </div>
      </div>
    </div>
  );
}

export default async function PageGuide({ params }: Params) {
  const { slug } = await params;
  const g = trouverGuide(slug);
  if (!g) notFound();

  const autres = GUIDES.filter((a) => a.slug !== slug);
  const avis = g.avis ?? [];
  const noteVisible = g.stats && g.stats.note >= 80;
  const descChariow = DESCRIPTIONS_CHARIOW[g.slug];

  return (
    <div className="min-h-dvh pb-24 lg:pb-0">
      {/* ═══ Bandeau sombre (comme Chariow) ═══ */}
      <header className="relative isolate overflow-hidden bg-[#011A14] text-[#ffffff]">
        <div
          aria-hidden
          className="absolute inset-0 opacity-35"
          style={{ backgroundImage: `url(${g.image})`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(28px) saturate(1.2)", transform: "scale(1.2)" }}
        />
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(1 26 20 / 0.55), rgb(1 26 20 / 0.92))" }} />
        <EnTetePublic surPhoto />
        <div className="relative mx-auto w-full max-w-[1180px] px-4 pt-4 pb-10 lg:pb-14">
          <div className="lg:max-w-[calc(100%-400px)]">
            <Link href="/guides" className="entree-1 mb-5 inline-flex min-h-[44px] items-center gap-1.5 text-petit text-[rgba(255,255,255,0.75)] hover:text-[#ffffff]">
              <ArrowLeft aria-hidden size={16} /> Tous les guides
            </Link>
            <p className="entree-1 mb-3 flex flex-wrap items-center gap-2 text-petit font-semibold tracking-wide text-[#FFD400] uppercase">
              <DrapeauxGuide codes={g.drapeaux} taille={18} />
              {g.sousTitre}
              {g.badge ? <span className="rounded-full bg-[#FFD400] px-2.5 py-0.5 text-mention text-[#011A14] normal-case">{g.badge}</span> : null}
            </p>
            <h1 className="entree-2 font-titre text-[28px] leading-[1.12] font-bold sm:text-[40px]">{g.titre}</h1>
            <ul className="entree-3 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-petit text-[rgba(255,255,255,0.85)]">
              {noteVisible ? (
                <li className="flex items-center gap-1.5">
                  <ThumbsUp aria-hidden size={16} className="text-[#3fe08e]" />
                  {g.stats!.note} % ({g.stats!.avis}+ avis)
                </li>
              ) : null}
              {g.stats?.achats ? (
                <li className="flex items-center gap-1.5">
                  <Users aria-hidden size={16} className="text-[#3fe08e]" />
                  {g.stats.achats}+ achats
                </li>
              ) : null}
              <li className="flex items-center gap-1.5">
                <FileText aria-hidden size={16} className="text-[#3fe08e]" />
                {g.fichiers ? `${g.fichiers.length} fichiers PDF` : "Guide PDF"}
              </li>
              <li className="flex items-center gap-1.5">
                <Download aria-hidden size={16} className="text-[#3fe08e]" />
                Téléchargement immédiat
              </li>
            </ul>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1180px] px-4">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-10">
          {/* ═══ Colonne principale ═══ */}
          <main className="min-w-0 flex-1 pt-8 lg:pt-10">
            {/* Carte d'achat sur téléphone */}
            <div className="entree-4 mx-auto mb-10 max-w-[420px] lg:hidden">
              <CarteAchat g={g} />
            </div>

            {/* Avis qui défilent */}
            {avis.length > 0 ? (
              <section aria-label="Avis des acheteurs" className="defile relative -mx-4 mb-12 overflow-hidden px-4 lg:mx-0 lg:px-0">
                <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[var(--bg)] to-transparent" />
                <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[var(--bg)] to-transparent" />
                <div className="defile-piste py-1">
                  {[...avis, ...avis].map((a, i) => (
                    <CarteAvis key={i} a={a} />
                  ))}
                </div>
              </section>
            ) : null}

            {/* Fichiers */}
            {g.fichiers ? (
              <Reveler className="mb-12">
                <section>
                  <h2 className="mb-3 font-titre text-[24px] font-bold text-ink">Fichiers ({g.fichiers.length})</h2>
                  <p className="mb-4 flex items-center gap-2 rounded-champ border border-[#FFD400]/40 bg-[#FFD400]/10 px-4 py-2.5 text-mention text-ink">
                    <Gift aria-hidden size={15} className="text-[#b38f00]" />
                    Tous ces fichiers sont inclus dans votre achat, sans supplément.
                  </p>
                  <ul className="flex flex-col gap-2.5">
                    {g.fichiers.map((f, i) => (
                      <li
                        key={f.nom}
                        className="carte flex items-center gap-4 rounded-carte p-4 transition-transform duration-300 hover:-translate-y-0.5 hover:border-green-700/40"
                      >
                        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#e5484d]/12 text-mention font-extrabold text-[#e5484d]">PDF</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink">{f.nom}</span>
                          <span className="text-mention text-ink-muted">
                            {f.taille} · {f.pages} pages
                          </span>
                        </span>
                        <span className="hidden items-center gap-1 rounded-full bg-green-700/10 px-3 py-1 text-mention font-semibold text-green-700 sm:inline-flex">
                          <CheckCircle2 aria-hidden size={13} /> Fichier {i + 1}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </Reveler>
            ) : null}

            {descChariow ? (
              <Reveler className="mb-12">
                <article className="description-chariow carte rounded-carte p-5 sm:p-8" dangerouslySetInnerHTML={{ __html: descChariow }} />
              </Reveler>
            ) : (
            <>
            {/* Présentation de vente */}
            <Reveler className="mb-12">
              <article className="flex flex-col gap-4">
                <h2 className="font-titre text-[26px] leading-tight font-bold text-ink sm:text-[30px]">{g.accroche[0]}</h2>
                {g.accroche.slice(1).map((p) => (
                  <p key={p} className="text-[16.5px] leading-[1.75] text-ink-muted">
                    {p}
                  </p>
                ))}
              </article>
            </Reveler>

            <Reveler className="mb-12">
              <section className="carte-phare rounded-carte p-6 sm:p-8">
                <h2 className="mb-5 flex items-center gap-2.5 font-titre text-[22px] font-bold text-ink">
                  <Sparkles aria-hidden size={22} className="text-[#d4a800]" />
                  Pourquoi ce guide va vous faire gagner du temps et de l&apos;argent
                </h2>
                <ul className="flex flex-col gap-3">
                  {g.pourquoi.map((p) => (
                    <li key={p} className="flex items-start gap-3 text-[16px] leading-relaxed text-ink">
                      <CheckCircle2 aria-hidden size={20} className="mt-0.5 shrink-0 text-green-700" />
                      {p}
                    </li>
                  ))}
                </ul>
              </section>
            </Reveler>

            {g.imaginez ? (
              <Reveler className="mb-12">
                <section className="relative overflow-hidden rounded-carte bg-[#011A14] p-7 text-[#ffffff] sm:p-9">
                  <div
                    aria-hidden
                    className="absolute inset-0 opacity-30"
                    style={{ backgroundImage: `url(${g.image})`, backgroundSize: "cover", backgroundPosition: "center" }}
                  />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#011A14] via-[#011A14]/90 to-[#011A14]/50" />
                  <div className="relative flex flex-col gap-3">
                    <h2 className="font-titre text-[24px] font-bold text-[#FFD400]">Imaginez un instant…</h2>
                    {g.imaginez.map((p) => (
                      <p key={p} className="text-[17px] leading-relaxed text-[rgba(255,255,255,0.9)]">
                        {p}
                      </p>
                    ))}
                  </div>
                </section>
              </Reveler>
            ) : null}

            {/* Sommaire */}
            <Reveler className="mb-12">
              <section>
                <h2 className="mb-5 font-titre text-[24px] font-bold text-ink">{g.sommaireTitre}</h2>
                <ol className="grid gap-2.5 sm:grid-cols-2">
                  {g.sommaire.map((s, i) => (
                    <li key={s} className="carte flex items-start gap-3 rounded-carte p-4 transition-colors hover:border-green-700/40">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-green-700 font-titre text-mention font-bold text-on-green">
                        {i + 1}
                      </span>
                      <span className="pt-1 text-[15px] leading-snug text-ink">{s}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </Reveler>

            </>
            )}

            {/* Garantie */}
            {descChariow?.includes("Garantie") ? null : (
            <Reveler className="mb-12">
              <section className="flex flex-col items-start gap-4 rounded-carte border-2 border-dashed border-green-700/40 p-6 sm:flex-row sm:items-center">
                <span className="grid size-14 shrink-0 place-items-center rounded-full bg-green-700/12">
                  <ShieldCheck aria-hidden size={28} className="text-green-700" />
                </span>
                <div>
                  <h2 className="font-titre text-[20px] font-bold text-ink">Garantie satisfait ou remboursé</h2>
                  <p className="mt-1 text-petit leading-relaxed text-ink-muted">
                    Vous n&apos;avez rien à perdre : si ce guide ne vous apporte pas de valeur, vous pouvez demander un remboursement sous 7 jours.
                  </p>
                </div>
              </section>
            </Reveler>
            )}

            {/* Questions */}
            <Reveler className="mb-12">
              <section>
                <h2 className="mb-5 font-titre text-[24px] font-bold text-ink">Questions fréquentes</h2>
                <div className="flex flex-col gap-2.5">
                  {g.faq.map((f) => (
                    <details key={f.q} className="group rounded-carte border border-line bg-[var(--carte-haut)] open:border-green-700/40">
                      <summary className="flex min-h-[52px] cursor-pointer items-center gap-3 px-5 py-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                        <span className="flex-1">{f.q}</span>
                        <ChevronRight aria-hidden size={18} className="shrink-0 text-ink-muted transition-transform duration-300 group-open:rotate-90" />
                      </summary>
                      <p className="px-5 pb-5 text-petit leading-relaxed text-ink-muted">{f.r}</p>
                    </details>
                  ))}
                </div>
              </section>
            </Reveler>

            {/* À propos */}
            <Reveler className="mb-12">
              <section className="carte rounded-carte p-6">
                <h2 className="mb-1 font-titre text-[20px] font-bold text-ink">À propos de Smart Life</h2>
                <p className="mb-4 text-petit text-ink-muted">La boutique de guides pratiques de Frank Simo, qui vend aussi ce guide.</p>
                <ul className="grid grid-cols-3 gap-3 text-center">
                  {[
                    [`${BOUTIQUE_STATS.clients.toLocaleString("fr-FR")}+`, "clients"],
                    [`${BOUTIQUE_STATS.avisPositifs} %`, "avis positifs"],
                    [`${BOUTIQUE_STATS.avis}+`, "avis au total"],
                  ].map(([v, l]) => (
                    <li key={l} className="rounded-champ bg-green-700/8 p-3">
                      <span className="block font-titre text-[20px] font-bold text-green-700 sm:text-[24px]">{v}</span>
                      <span className="text-mention text-ink-muted">{l}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-mention text-ink-muted">{g.credit}</p>
              </section>
            </Reveler>
          </main>

          {/* ═══ Carte d'achat collante (ordinateur), posée sur le bandeau ═══ */}
          <aside className="entree-4 hidden w-[360px] shrink-0 lg:sticky lg:top-4 lg:-mt-[230px] lg:block">
            <CarteAchat g={g} />
          </aside>
        </div>

        {/* Autres guides */}
        <Reveler className="mt-4">
          <section>
            <h2 className="mb-6 font-titre text-[24px] font-bold text-ink">Autres guides</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {autres.map((a) => (
                <li key={a.slug}>
                  <Link href={`/guides/${a.slug}`} className="group flex h-full flex-col gap-3 rounded-carte p-2 transition-colors hover:bg-[var(--carte-haut)]">
                    <div className="rounded-carte px-4 pt-4 pb-1" style={{ background: "radial-gradient(90% 80% at 50% 20%, #0B3D2E, #011A14 80%)" }}>
                      <CouvertureLivre guide={a} anime={false} />
                    </div>
                    <span className="line-clamp-2 text-petit leading-snug font-semibold text-ink group-hover:text-green-700">{a.titre}</span>
                    <span className="mt-auto font-titre text-[16px] font-bold text-green-700">{prixFormate(a.prix)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </Reveler>

        <Reveler className="mt-14 pb-10">
          <PiedPublic />
        </Reveler>
      </div>

      {/* Barre d'achat fixe sur téléphone */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--bg)]/95 px-4 py-3 pb-safe backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-[640px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-mention text-ink-muted">{g.sousTitre}</p>
            <p className="font-titre text-[20px] leading-tight font-bold text-ink">{prixFormate(g.prix)}</p>
          </div>
          <a
            href={g.lienAchat}
            target="_blank"
            rel="noopener noreferrer"
            className="bouton-vert inline-flex min-h-[50px] items-center gap-2 rounded-champ px-5 font-bold"
          >
            <Download aria-hidden size={17} /> Télécharger
          </a>
        </div>
      </div>
    </div>
  );
}
