"use client";

// La « coque » de l'application : en-tête, barre du bas du téléphone (5 destinations + « Plus »), menu de l'ordinateur.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Bot, Briefcase, Bus, CreditCard, Crown, Gift, Hourglass, Languages, LayoutDashboard, LayoutGrid, ListChecks, MapPinned, Plane, Search, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { cx } from "@/components/ui/base";
import { Feuille } from "@/components/ui/Feuille";
import { etatAcces } from "@/lib/travel/essai";
import { Avatar } from "./Avatar";
import { BoutonsAffichage } from "./BoutonsAffichage";
import { useSession } from "./Session";
import { useAdmin } from "@/lib/travel/useAdmin";

export const NOM = "Smart TRAVEL";

type Module = { href: string; nom: string; nomOrdinateur?: string; Icone: LucideIcon; desc: string };

// Toutes les rubriques, rangées par usage (menu de l'ordinateur et feuille « Plus » du téléphone).
// Frank (18/11) : « En attendant » dans le menu et l'anglais mis en avant ; (19/11) « Sans visa » et les transports dans
// les rubriques ; (09/12) les guides PDF ont leur rubrique. Rien n'est retiré : tout reste à un geste.
export const GROUPES: { titre: string; modules: Module[] }[] = [
  {
    titre: "Mon départ",
    modules: [
      { href: "/accueil", nom: "Accueil", Icone: LayoutDashboard, desc: "Votre projet, où il en est" },
      { href: "/parcours", nom: "Parcours", nomOrdinateur: "Ma feuille de route", Icone: ListChecks, desc: "Les étapes, une par une" },
      { href: "/demarches", nom: "Démarches", Icone: MapPinned, desc: "Passeport, légalisations, ambassades" },
      { href: "/en-attendant", nom: "En attendant", Icone: Hourglass, desc: "Ce que vous pouvez faire chez vous" },
      { href: "/guides-pratiques", nom: "Guides", nomOrdinateur: "Guides pratiques", Icone: BookOpen, desc: "Les guides PDF, pays par pays" },
      { href: "/conseiller", nom: "Conseiller", Icone: Bot, desc: "Posez vos questions" },
    ],
  },
  {
    titre: "Travailler et apprendre",
    modules: [
      { href: "/emploi", nom: "Emploi", nomOrdinateur: "Emploi et CV", Icone: Briefcase, desc: "Offres pour vous, CV, candidatures" },
      { href: "/langues", nom: "Anglais", nomOrdinateur: "Anglais et langues", Icone: Languages, desc: "Préparez votre test de langue" },
    ],
  },
  {
    titre: "Voyager",
    modules: [
      { href: "/sans-visa", nom: "Sans visa", nomOrdinateur: "Où aller sans visa", Icone: Plane, desc: "Les pays ouverts sans visa" },
      { href: "/transports", nom: "Transports", nomOrdinateur: "Transports entre villes", Icone: Bus, desc: "Bus et agences entre villes" },
    ],
  },
  {
    titre: "Moi",
    modules: [
      { href: "/profil", nom: "Profil", nomOrdinateur: "Mon profil", Icone: UserRound, desc: "Photo, métier, compétences" },
      { href: "/abonnement", nom: "Abonnement", Icone: CreditCard, desc: "Les formules et votre accès" },
      { href: "/parrainage", nom: "Parrainage", Icone: Gift, desc: "11 inscrits = Complet offert" },
    ],
  },
];

// Téléphone (13/12/2026, règles Material 3 / Google Stitch, comme Smart Foods) : UNE seule barre en bas, 5 destinations,
// l'onglet actif dans une pastille. Le reste est dans « Plus », rangé et cherchable.
const BARRE: { href: string; nom: string; Icone: LucideIcon }[] = [
  { href: "/accueil", nom: "Accueil", Icone: LayoutDashboard },
  { href: "/parcours", nom: "Parcours", Icone: ListChecks },
  { href: "/emploi", nom: "Emploi", Icone: Briefcase },
  { href: "/langues", nom: "Anglais", Icone: Languages },
];

/** Le logo : une trajectoire qui part d'un point jaune et monte vers la destination. */
export function Logo({ taille = 36 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 64 64" role="img" aria-label={NOM}>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="var(--green-600)" />
      <path d="M14 46C22 24 38 16 50 17" fill="none" stroke="var(--on-green)" strokeOpacity="0.5" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="1 7" />
      <circle cx="14" cy="46" r="5" fill="var(--yellow-500)" />
      <path d="M52 12 34 22l8 3 2 9z" fill="var(--on-green)" />
    </svg>
  );
}

function estActif(chemin: string, href: string): boolean {
  return chemin === href || chemin.startsWith(`${href}/`);
}

/**
 * « Devenir Premium », toujours visible tant que la personne n'a pas pris de formule (Frank, 18/11/2026) :
 * pendant l'essai offert comme après. Il mène à la page des formules, qui montre d'abord tous les avantages.
 */
export function BoutonPremium({ large = false }: { large?: boolean }) {
  const s = useSession();
  const chemin = usePathname();
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  useEffect(() => setMaintenant(new Date()), []);
  if (!maintenant || !s.userId || chemin.startsWith("/abonnement")) return null;
  if (etatAcces(s.essaiFin, s.abonnementFin, maintenant).acces === "ACTIF") return null;
  return (
    <Link
      href="/abonnement"
      className={cx(
        "bouton-premium-travel inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[#ffd43b] font-titre text-[14px] font-bold text-[#0e1712]",
        large ? "mt-4 w-full justify-center px-4 py-2.5" : "px-3.5",
      )}
    >
      <Crown aria-hidden size={16} /> Devenir Premium
    </Link>
  );
}

export function EnTete() {
  const admin = useAdmin();
  return (
    <header className="verre sticky top-0 z-30 border-b border-line pt-safe lg:hidden">
      <div className="mx-auto flex h-14 max-w-[640px] items-center gap-1.5 px-3 min-[400px]:gap-2 min-[400px]:px-4">
        <Link href="/accueil" className="flex min-h-[48px] min-w-0 items-center gap-2">
          <Logo taille={32} />
          <span className="hidden truncate font-titre text-[16px] font-semibold text-ink min-[440px]:inline">{NOM}</span>
        </Link>
        <span className="ml-auto" />
        <BoutonsAffichage />
        <BoutonPremium />
        {admin ? (
          <Link href="/admin" aria-label="Tableau de bord" title="Tableau de bord" className="touche flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-green-700 hover:text-ink">
            <ShieldCheck aria-hidden size={20} />
          </Link>
        ) : null}
        {/* La photo du profil (ou les initiales) : le profil est à un geste, comme dans Smart Foods. */}
        <Link href="/profil" aria-label="Mon profil" className="touche flex h-12 w-12 shrink-0 items-center justify-center rounded-full">
          <Avatar taille={36} className="ring-1 ring-[color:var(--line)]" />
        </Link>
      </div>
    </header>
  );
}

const sansAccents = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function BarreOnglets() {
  const chemin = usePathname();
  const admin = useAdmin();
  const [plus, setPlus] = useState(false);
  const [cherche, setCherche] = useState("");
  useEffect(() => setPlus(false), [chemin]);
  useEffect(() => {
    if (!plus) setCherche("");
  }, [plus]);

  const dansBarre = BARRE.some((o) => estActif(chemin, o.href));
  const q = sansAccents(cherche.trim());
  const groupes = (admin ? [...GROUPES, { titre: "Administration", modules: [{ href: "/admin", nom: "Tableau de bord", Icone: ShieldCheck, desc: "Comptes, paiements et chiffres" }] }] : GROUPES)
    .map((g) => ({ ...g, modules: g.modules.filter((m) => !BARRE.some((o) => o.href === m.href) && (!q || sansAccents(`${m.nom} ${m.nomOrdinateur ?? ""} ${m.desc}`).includes(q))) }))
    .filter((g) => g.modules.length);

  return (
    <>
      <nav aria-label="Navigation principale" className="verre fixed inset-x-0 bottom-0 z-30 border-t border-line pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
        <ul className="mx-auto flex h-[72px] max-w-[560px] items-stretch px-1">
          {BARRE.map(({ href, nom, Icone }) => {
            const actif = estActif(chemin, href) && !plus;
            return (
              <li key={href} className="min-w-0 flex-1">
                <Link href={href} aria-current={actif ? "page" : undefined} className="flex h-full flex-col items-center justify-center gap-1 [-webkit-tap-highlight-color:transparent]">
                  <span className={cx("onglet-pastille touche flex h-8 w-14 items-center justify-center rounded-full", actif ? "bg-green-100 text-green-700" : "text-ink-muted")}>
                    <Icone aria-hidden size={21} strokeWidth={actif ? 2.4 : 2} />
                  </span>
                  <span className={cx("block max-w-full truncate text-[12px] leading-4", actif ? "font-bold text-ink" : "font-medium text-ink-muted")}>{nom}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1">
            <button type="button" onClick={() => setPlus(true)} aria-haspopup="dialog" aria-expanded={plus} className="flex h-full w-full flex-col items-center justify-center gap-1 [-webkit-tap-highlight-color:transparent]">
              <span className={cx("onglet-pastille touche flex h-8 w-14 items-center justify-center rounded-full", plus || !dansBarre ? "bg-green-100 text-green-700" : "text-ink-muted")}>
                <LayoutGrid aria-hidden size={21} strokeWidth={plus || !dansBarre ? 2.4 : 2} />
              </span>
              <span className={cx("block text-[12px] leading-4", plus || !dansBarre ? "font-bold text-ink" : "font-medium text-ink-muted")}>Plus</span>
            </button>
          </li>
        </ul>
      </nav>

      <Feuille ouverte={plus} surFermeture={() => setPlus(false)} titre={`Tout ${NOM}`}>
        <label className="relative block">
          <span className="sr-only">Chercher une rubrique</span>
          <Search aria-hidden size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            value={cherche}
            onChange={(e) => setCherche(e.target.value)}
            placeholder="Chercher : visa, CV, transports…"
            enterKeyHint="search"
            className="h-12 w-full rounded-full border border-line bg-bg pl-11 pr-4 text-[16px] text-ink outline-none focus:border-green-600"
          />
        </label>
        {groupes.map((g) => (
          <section key={g.titre} className="mt-5">
            <h2 className="px-1 text-mention font-bold uppercase tracking-[0.14em] text-green-700">{g.titre}</h2>
            <ul className="mt-2 grid grid-cols-3 gap-2">
              {g.modules.map(({ href, nom, Icone }) => {
                const actif = estActif(chemin, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={actif ? "page" : undefined}
                      onClick={() => setPlus(false)}
                      className={cx("touche flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-[18px] border px-1.5 py-2.5 text-center", actif ? "border-green-600 bg-green-100" : "border-line bg-white")}
                    >
                      <span className={cx("flex h-10 w-10 items-center justify-center rounded-[14px]", actif ? "bg-green-600 text-on-green" : "bg-green-100 text-green-700")}>
                        <Icone aria-hidden size={19} />
                      </span>
                      <span className="text-[12.5px] font-semibold leading-tight text-ink">{nom}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {!groupes.length ? <p className="mt-6 text-center text-petit text-ink-muted">Rien ne correspond à « {cherche} ».</p> : null}
        <div className="mt-5">
          <BoutonPremium large />
        </div>
      </Feuille>
    </>
  );
}

export function MenuOrdinateur() {
  const chemin = usePathname();
  const admin = useAdmin();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col border-r border-line px-4 py-6 lg:flex">
      <Link href="/accueil" className="mb-4 flex items-center gap-3 px-2">
        <Logo taille={40} />
        <span className="font-titre text-[18px] font-semibold text-ink">{NOM}</span>
      </Link>
      <nav aria-label="Menu" className="-mx-1 flex-1 overflow-y-auto px-1">
        {GROUPES.map((g) => (
          <section key={g.titre} className="mt-4 first:mt-0">
            <h2 className="px-3 pb-1 text-mention font-semibold uppercase tracking-[0.14em] text-ink-muted">{g.titre}</h2>
            <ul className="flex flex-col gap-0.5">
              {g.modules.map(({ href, nom, nomOrdinateur, Icone }) => {
                const actif = estActif(chemin, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={actif ? "page" : undefined}
                      className={cx("touche flex min-h-[48px] items-center gap-3 rounded-full px-3 text-[15px] font-medium transition-colors", actif ? "bg-green-100 font-semibold text-ink" : "text-ink-muted hover:text-ink")}
                    >
                      <Icone aria-hidden size={20} className={actif ? "text-green-700" : undefined} />
                      {nomOrdinateur ?? nom}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {admin ? (
          <section className="mt-4">
            <h2 className="px-3 pb-1 text-mention font-semibold uppercase tracking-[0.14em] text-ink-muted">Administration</h2>
            <Link href="/admin" className="touche flex min-h-[48px] items-center gap-3 rounded-full px-3 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink">
              <ShieldCheck aria-hidden size={20} className="text-green-700" />
              Tableau de bord
            </Link>
          </section>
        ) : null}
      </nav>
      <BoutonPremium large />
      <div className="mt-3 flex items-center gap-2 px-2">
        <Link href="/profil" aria-label="Mon profil" className="touche rounded-full">
          <Avatar taille={40} />
        </Link>
        <BoutonsAffichage />
      </div>
    </aside>
  );
}
