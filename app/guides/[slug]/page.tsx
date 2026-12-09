import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Gift,
  Lock,
  MessageCircle,
  Share2,
  ShieldCheck,
  ThumbsUp,
  Users,
} from "lucide-react";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { Reveler } from "@/components/travel/vitrine/Animations";
import { CouvertureLivre, DrapeauxGuide } from "@/components/travel/guides/CouvertureLivre";
import { BarreAchat, BoutonAchat, CommandeGuide, VueGuide, type InfosGuide } from "@/components/travel/guides/Achat";
import { PHOTOS_DESCRIPTION, couperHtml, partiesEcrites } from "@/components/travel/guides/Description";
import { GUIDES, WHATSAPP_SUPPORT, prixFormate, type AvisClient } from "@/lib/travel/guides-ebooks";
import { BARRE_DEFAUT, BOUTONS_DEFAUT, guidesDuSite, type GuideAffiche } from "@/lib/travel/guides-reglages";
import { DESCRIPTIONS_CHARIOW } from "@/lib/travel/guides-descriptions";

type Params = { params: Promise<{ slug: string }> };

// Les prix, liens et textes des boutons viennent de l'admin : la page se refait au plus toutes les minutes.
export const revalidate = 60;

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;
  const { slug } = await params;
  const { guides } = await guidesDuSite();
  const g = guides.find((x) => x.slug === slug);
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
const ID_CARTE = "carte-achat-bureau";


function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .map((m) => m[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function totalPages(g: GuideAffiche) {
  return (g.fichiers ?? []).reduce((s, f) => s + f.pages, 0);
}

function remise(g: GuideAffiche) {
  return g.prixBarre && g.prixBarre > g.prix ? Math.round((1 - g.prix / g.prixBarre) * 100) : 0;
}

function CarteAvis({ a }: { a: AvisClient }) {
  return (
    <figure className="flex w-[280px] shrink-0 flex-col gap-3 rounded-carte border border-line bg-[var(--carte-haut)] p-5 sm:w-[340px]">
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

function Prix({ g, grand = false }: { g: GuideAffiche; grand?: boolean }) {
  const r = remise(g);
  return (
    <div className="flex flex-col items-center gap-1.5">
      {g.promo ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD400] px-3 py-1 text-mention font-bold text-[#011A14]">
          <Clock aria-hidden size={13} /> {g.promo}
        </span>
      ) : null}
      <p className="flex flex-wrap items-baseline justify-center gap-x-3">
        <span className={grand ? "font-titre text-[34px] leading-none font-bold text-ink" : "font-titre text-[28px] leading-none font-bold text-ink"}>
          {prixFormate(g.prix)}
        </span>
        {r > 0 ? (
          <>
            <s className="text-petit text-ink-muted">{prixFormate(g.prixBarre!)}</s>
            <span className="rounded-full bg-[#e5484d]/12 px-2 py-0.5 text-mention font-bold text-[#e5484d]">-{r} %</span>
          </>
        ) : null}
      </p>
    </div>
  );
}

/**
 * Frank (09/12/2026) : sous le bouton « Acheter », ce que l'achat donne. La page du guide est une page de vente fermée
 * (campagne Meta) : ni les autres guides, ni l'application ; tout s'ouvre après l'achat.
 */
const AVANTAGES = [
  { Icone: Download, titre: "Le guide complet en PDF", texte: "reçu tout de suite par e-mail, à garder à vie" },
  { Icone: Gift, titre: "1 mois de Smart TRAVEL offert", texte: "votre dossier pas à pas, les démarches de votre ville, les offres d'emploi et un conseiller" },
  { Icone: Users, titre: "Le groupe WhatsApp des lecteurs", texte: "questions, entraide et nouveautés, avec d'autres personnes qui préparent le même projet" },
];

function Avantages({ sombre = false }: { sombre?: boolean }) {
  return (
    <div className={sombre ? "w-full max-w-[420px] text-left" : "rounded-champ border border-[#FFD400]/45 bg-[#FFD400]/8 p-4"}>
      <p className={`mb-2.5 text-mention font-bold tracking-wide uppercase ${sombre ? "text-[#FFD400]" : "text-ink"}`}>Avec votre achat</p>
      <ul className="flex flex-col gap-2.5">
        {AVANTAGES.map(({ Icone, titre, texte }) => (
          <li key={titre} className="flex items-start gap-2.5">
            <Icone aria-hidden size={18} className={`mt-0.5 shrink-0 ${sombre ? "text-[#FFD400]" : "text-green-700"}`} />
            <span className={`text-petit leading-snug ${sombre ? "text-[rgba(255,255,255,0.85)]" : "text-ink-muted"}`}>
              <strong className={sombre ? "text-[#ffffff]" : "text-ink"}>{titre}</strong> : {texte}
            </span>
          </li>
        ))}
      </ul>
      <p className={`mt-3 text-mention ${sombre ? "text-[rgba(255,255,255,0.6)]" : "text-ink-muted"}`}>
        L&apos;application et le groupe sont réservés aux acheteurs du guide : ils s&apos;ouvrent juste après le paiement.
      </p>
    </div>
  );
}

function CarteAchat({ g, bouton }: { g: GuideAffiche; bouton: string }) {
  const partage = `https://wa.me/?text=${encodeURIComponent(`${g.titre} : https://travel.smartbookcm.com/guides/${g.slug}`)}`;
  const aide = `https://wa.me/${WHATSAPP_SUPPORT}?text=${encodeURIComponent(`Bonjour, j'ai une question sur le guide « ${g.titre} ».`)}`;
  return (
    <div className="overflow-hidden rounded-carte border border-line bg-[var(--carte-haut)] shadow-2xl shadow-black/25">
      <div
        className="relative px-10 pt-8 pb-4"
        style={{ background: "radial-gradient(90% 80% at 50% 20%, #0B3D2E 0%, #011A14 75%)" }}
      >
        <CouvertureLivre guide={g} priorite className="max-w-[230px]" />
        {g.badge ? (
          <span className="absolute top-3 left-3 rounded-full bg-[#FFD400] px-3 py-1 text-mention font-bold text-[#011A14]">{g.badge}</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-4 p-5">
        {g.fichiers ? (
          <p className="flex items-center justify-center gap-2 text-mention text-ink-muted">
            <FileText aria-hidden size={14} className="text-green-700" />
            {g.fichiers.length} fichiers PDF · {totalPages(g)} pages au total
          </p>
        ) : null}
        <Prix g={g} grand />
        <BoutonAchat texte={bouton} />
        <p className="flex items-center justify-center gap-1.5 text-center text-mention text-ink-muted">
          <Lock aria-hidden size={13} />
          Paiement sécurisé · guide reçu tout de suite par email
        </p>
        <Avantages />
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

/** Bouton d'achat glissé entre deux parties de la description. */
function AppelAchat({ g, texte, phrase }: { g: GuideAffiche; texte: string; phrase: string }) {
  return (
    <div className="appel-achat not-prose flex flex-col items-center gap-3 rounded-carte border border-[#FFD400]/45 bg-[#FFD400]/8 px-4 py-5 text-center sm:px-6">
      <p className="text-petit font-semibold text-ink">{phrase}</p>
      <Prix g={g} />
      <BoutonAchat texte={texte} className="w-full max-w-[360px]" />
      <p className="flex items-center gap-1.5 text-mention text-ink-muted">
        <Download aria-hidden size={13} /> Téléchargement immédiat · Mobile Money ou carte
      </p>
      <p className="flex items-center gap-1.5 text-mention font-semibold text-ink">
        <Gift aria-hidden size={13} className="text-green-700" /> + 1 mois de Smart TRAVEL offert et le groupe WhatsApp des lecteurs
      </p>
    </div>
  );
}

const PHRASES_APPEL = [
  "Prêt à faire vos démarches vous-même, sans agence ?",
  "Tout est expliqué pas à pas, il ne reste qu'à commencer.",
  "Le prix d'un guide, au lieu des frais d'une agence.",
  "Recevez le guide maintenant et avancez dès ce soir.",
];

export default async function PageGuide(props: Params) {
  const params = await props.params;
  const { slug } = await params;
  const { guides, communs } = await guidesDuSite();
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();

  const boutons = g.boutons ?? communs.boutons ?? BOUTONS_DEFAUT;
  const bouton = (i: number) => boutons[i % boutons.length];
  const infos: InfosGuide = { pixel: communs.pixel, slug: g.slug, titre: g.titre, prix: g.prix };

  const avis = g.avis ?? [];
  const noteVisible = g.stats && g.stats.note >= 80;
  const descChariow = DESCRIPTIONS_CHARIOW[g.slug];
  const parties: { html?: string; noeud?: ReactNode }[] = descChariow
    ? couperHtml(descChariow, 3).map((html) => ({ html }))
    : partiesEcrites(g).map((noeud) => ({ noeud }));
  const creditPhotos = PHOTOS_DESCRIPTION[g.slug]?.credit;

  return (
    <div className="min-h-dvh pb-28">
      <VueGuide {...infos} />
      <CommandeGuide guide={infos} />

      {/* ═══ Bandeau sombre (comme Chariow) ═══ */}
      <header className="relative isolate overflow-hidden bg-[#011A14] text-[#ffffff]">
        <div
          aria-hidden
          className="absolute inset-0 opacity-35"
          style={{ backgroundImage: `url(${g.image})`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(28px) saturate(1.2)", transform: "scale(1.2)" }}
        />
        <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(1 26 20 / 0.55), rgb(1 26 20 / 0.92))" }} />
        <EnTetePublic surPhoto ferme />
        <div className="relative mx-auto w-full max-w-[1180px] px-4 pt-4 pb-8 lg:pb-14">
          <div className="lg:max-w-[calc(100%-400px)]">
            <p className="entree-1 mb-3 flex flex-wrap items-center gap-2 text-petit font-semibold tracking-wide text-[#FFD400] uppercase">
              <DrapeauxGuide codes={g.drapeaux} taille={18} />
              {g.sousTitre}
              {g.badge ? <span className="rounded-full bg-[#FFD400] px-2.5 py-0.5 text-mention text-[#011A14] normal-case">{g.badge}</span> : null}
            </p>
            <h1 className="entree-2 font-titre text-[26px] leading-[1.15] font-bold sm:text-[40px]">{g.titre}</h1>
            <p className="entree-3 mt-3 max-w-[60ch] text-[15.5px] leading-relaxed text-[rgba(255,255,255,0.8)]">{g.description}</p>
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
          <main className="min-w-0 flex-1 pt-6 lg:pt-10">
            {/* Carte d'achat sur téléphone */}
            <div className="entree-4 mx-auto mb-10 max-w-[420px] lg:hidden">
              <CarteAchat g={g} bouton={bouton(0)} />
            </div>

            {/* Avis qui défilent */}
            {avis.length > 0 ? (
              <section aria-label="Avis des acheteurs" className="defile relative -mx-4 mb-12 overflow-hidden px-4 lg:mx-0 lg:px-0">
                <h2 className="mb-4 flex items-center gap-2 font-titre text-[22px] font-bold text-ink">
                  Avis ({avis.length})
                  {noteVisible ? <span className="text-petit font-semibold text-green-700">· {g.stats!.note} % satisfaits</span> : null}
                </h2>
                <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 top-12 z-10 w-10 bg-gradient-to-r from-[var(--bg)] to-transparent" />
                <div aria-hidden className="pointer-events-none absolute right-0 bottom-0 top-12 z-10 w-10 bg-gradient-to-l from-[var(--bg)] to-transparent" />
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
                    <Gift aria-hidden size={15} className="shrink-0 text-[#b38f00]" />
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
                          <span className="block font-semibold leading-snug text-ink sm:truncate">{f.nom}</span>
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

            {/* Description (façon Chariow) avec des boutons d'achat entre les parties */}
            <Reveler className="mb-12">
              <article className="description-chariow carte rounded-carte p-5 sm:p-8">
                <h2 className="!mt-0 mb-4 !border-0 !p-0 text-[13px] font-semibold tracking-widest text-ink-muted uppercase">Description</h2>
                {parties.map((p, i) => (
                  <div key={i}>
                    {p.html ? <div className="partie" dangerouslySetInnerHTML={{ __html: p.html }} /> : <div className="partie">{p.noeud}</div>}
                    {i < parties.length - 1 ? (
                      <AppelAchat g={g} texte={bouton(i + 1)} phrase={PHRASES_APPEL[i % PHRASES_APPEL.length]} />
                    ) : null}
                  </div>
                ))}
              </article>
            </Reveler>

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

            {/* Dernier appel */}
            <Reveler className="mb-12">
              <section className="relative overflow-hidden rounded-carte bg-[#011A14] p-6 text-center text-[#ffffff] sm:p-9">
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-25"
                  style={{ backgroundImage: `url(${g.image})`, backgroundSize: "cover", backgroundPosition: "center" }}
                />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#011A14]/70 to-[#011A14]" />
                <div className="relative flex flex-col items-center gap-4">
                  <h2 className="max-w-[24ch] font-titre text-[24px] leading-tight font-bold sm:text-[30px]">
                    Votre projet commence <span className="text-[#FFD400]">aujourd&apos;hui</span>
                  </h2>
                  <p className="max-w-[48ch] text-[15.5px] text-[rgba(255,255,255,0.8)]">
                    Le guide arrive tout de suite par email. Lisez-le ce soir, faites le premier pas demain.
                  </p>
                  <p className="font-titre text-[30px] font-bold">{prixFormate(g.prix)}</p>
                  <BoutonAchat texte={bouton(boutons.length - 1)} className="w-full max-w-[380px]" />
                  <Avantages sombre />
                </div>
              </section>
            </Reveler>

            {/* À propos */}
            <Reveler className="mb-12">
              <section className="carte rounded-carte p-6">
                <h2 className="mb-2 font-titre text-[20px] font-bold text-ink">À propos de Smart Travel</h2>
                <p className="mb-4 text-petit leading-relaxed text-ink-muted">
                  Smart Travel aide les Africains francophones à partir étudier, travailler ou s&apos;installer à l&apos;étranger, sans
                  agence : parcours pas à pas, offres d&apos;emploi avec visa, bourses et guides pratiques, avec les sources officielles.
                </p>
                <ul className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { Icone: Gift, v: "1 mois", l: "d'application offert" },
                    { Icone: ShieldCheck, v: "100 %", l: "sources officielles" },
                    { Icone: MessageCircle, v: "WhatsApp", l: "aide en français" },
                  ].map(({ Icone, v, l }) => (
                    <li key={l} className="flex flex-col items-center gap-1 rounded-champ bg-green-700/8 p-3">
                      <Icone aria-hidden size={18} className="text-green-700" />
                      <span className="font-titre text-[18px] font-bold text-green-700 sm:text-[22px]">{v}</span>
                      <span className="text-mention text-ink-muted">{l}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-mention text-ink-muted">
                  {g.credit}
                  {creditPhotos ? ` · ${creditPhotos}` : ""}
                </p>
              </section>
            </Reveler>
          </main>

          {/* ═══ Carte d'achat collante (ordinateur), posée sur le bandeau ═══ */}
          <aside id={ID_CARTE} className="entree-4 hidden w-[360px] shrink-0 lg:sticky lg:top-4 lg:-mt-[230px] lg:block">
            <CarteAchat g={g} bouton={bouton(0)} />
          </aside>
        </div>

        <Reveler className="mt-14 pb-10">
          <PiedPublic ferme />
        </Reveler>
      </div>

      {/* Barre d'achat toujours visible (téléphone : tout le temps ; ordinateur : quand la carte de droite n'est plus à l'écran) */}
      <BarreAchat
        texte={communs.barre ?? BARRE_DEFAUT}
        sousTitre={g.sousTitre}
        prix={prixFormate(g.prix)}
        prixBarre={remise(g) > 0 ? prixFormate(g.prixBarre!) : undefined}
        idCarte={ID_CARTE}
      />
    </div>
  );
}
