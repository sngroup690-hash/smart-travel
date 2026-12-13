"use client";

// La « coque » de l'application : en-tête, barre d'onglets du téléphone, menu de l'ordinateur.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Briefcase, Bus, CreditCard, Crown, Hourglass, Languages, LayoutDashboard, ListChecks, MapPinned, Plane, ShieldCheck, UserRound } from "lucide-react";
import { cx } from "@/components/ui/base";
import { etatAcces } from "@/lib/travel/essai";
import { BoutonsAffichage } from "./BoutonsAffichage";
import { useSession } from "./Session";
import { useAdmin } from "@/lib/travel/useAdmin";

export const NOM = "Smart TRAVEL";

// Frank (18/11/2026) : « En attendant » doit être dans le menu (la procédure ne commence pas à l'instant T) et
// l'anglais doit être mis en avant : « Langues » devient « Anglais » (les autres langues restent dans la page).
export const ONGLETS = [
  { href: "/accueil", nom: "Accueil", Icone: LayoutDashboard, telephone: true },
  // Frank (19/11/2026) : « Sans visa » et le voyage entre villes doivent être dans les onglets.
  { href: "/sans-visa", nom: "Sans visa", nomOrdinateur: "Où aller sans visa", Icone: Plane, telephone: true },
  { href: "/transports", nom: "Transports", nomOrdinateur: "Transports entre villes", Icone: Bus, telephone: true },
  { href: "/parcours", nom: "Parcours", Icone: ListChecks, telephone: true },
  { href: "/en-attendant", nom: "En attendant", Icone: Hourglass, telephone: true },
  { href: "/langues", nom: "Anglais", nomOrdinateur: "Anglais et langues", Icone: Languages, telephone: true },
  { href: "/demarches", nom: "Démarches", Icone: MapPinned, telephone: true },
  { href: "/emploi", nom: "Emploi", Icone: Briefcase, telephone: true },
  // Frank (09/12/2026) : les guides PDF ont leur rubrique (avant, seulement par un lien)
  { href: "/guides-pratiques", nom: "Guides", nomOrdinateur: "Guides pratiques", Icone: BookOpen, telephone: true },
  { href: "/abonnement", nom: "Abonnement", Icone: CreditCard, telephone: false },
  { href: "/profil", nom: "Profil", Icone: UserRound, telephone: false },
] as const;

// Sur téléphone, six onglets au plus tiennent sur 360 points. « Abonnement » reste dans le menu de l'ordinateur, le
// bandeau de l'essai et les boutons « Voir les formules » ; « Profil » passe en haut à droite de l'en-tête.
const ONGLETS_TELEPHONE = ONGLETS.filter((o) => o.telephone);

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
        <Link href="/accueil" className="flex min-h-[44px] min-w-0 items-center gap-2">
          <Logo taille={32} />
          <span className="hidden truncate font-titre text-[16px] font-semibold text-ink min-[440px]:inline">{NOM}</span>
        </Link>
        <span className="ml-auto" />
        <BoutonsAffichage />
        <BoutonPremium />
        {admin ? (
          <Link href="/admin" aria-label="Tableau de bord" title="Tableau de bord" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-green-700 hover:text-ink">
            <ShieldCheck aria-hidden size={20} />
          </Link>
        ) : null}
        <Link href="/profil" aria-label="Mon profil" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted hover:text-ink">
          <UserRound aria-hidden size={20} />
        </Link>
      </div>
    </header>
  );
}

export function BarreOnglets() {
  const chemin = usePathname();
  // La grille suit le nombre d'onglets. Au-delà de cinq, les noms sont écrits un peu plus petit et ne sont
  // plus coupés : « Abonnement » tient en entier sur un téléphone de 360 points de large.
  const serre = ONGLETS_TELEPHONE.length > 5;
  // Plus de six onglets : la barre défile de côté (58 points par onglet) au lieu d'écraser les noms.
  const defile = ONGLETS_TELEPHONE.length > 6;
  // L'onglet de la page ouverte est toujours ramené en vue dans la barre qui défile.
  useEffect(() => {
    if (!defile) return;
    const lien = document.querySelector<HTMLElement>('nav[aria-label="Onglets"] a[aria-current="page"]');
    lien?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [chemin, defile]);
  return (
    <nav aria-label="Onglets" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] lg:hidden">
      <ul
        className={cx("verre mx-auto max-w-[560px] rounded-[26px] border border-line shadow-carte", defile ? "flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "grid")}
        style={defile ? undefined : { gridTemplateColumns: `repeat(${ONGLETS_TELEPHONE.length}, minmax(0, 1fr))` }}
      >
        {ONGLETS_TELEPHONE.map(({ href, nom, Icone }) => {
          const actif = estActif(chemin, href);
          return (
            <li key={href} className={defile ? "w-[58px] shrink-0 grow" : "min-w-0"}>
              <Link
                href={href}
                aria-current={actif ? "page" : undefined}
                className={cx("flex h-[62px] flex-col items-center justify-center gap-0.5 px-0.5 font-medium transition-colors", serre ? "text-[10px] leading-4 tracking-tight" : "text-mention", actif ? "text-green-700" : "text-ink-muted")}
              >
                <span className={cx("flex h-8 items-center justify-center rounded-full transition-colors", serre ? "w-11" : "w-12", actif && "bg-green-100")}>
                  <Icone aria-hidden size={20} strokeWidth={actif ? 2.4 : 2} />
                </span>
                <span className={serre ? "max-w-full text-center leading-[11px]" : "max-w-full truncate"}>{nom}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MenuOrdinateur() {
  const chemin = usePathname();
  const admin = useAdmin();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-1 border-r border-line px-4 py-6 lg:flex">
      <Link href="/accueil" className="mb-6 flex items-center gap-3 px-2">
        <Logo taille={40} />
        <span className="font-titre text-[18px] font-semibold text-ink">{NOM}</span>
      </Link>
      <nav aria-label="Menu" className="flex flex-col gap-1">
        {ONGLETS.map((o) => {
          const { href, nom, Icone } = o;
          const actif = estActif(chemin, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={actif ? "page" : undefined}
              className={cx("flex min-h-[46px] items-center gap-3 rounded-champ px-3 text-[15px] font-medium transition-colors", actif ? "bg-green-100 text-ink" : "text-ink-muted hover:bg-white hover:text-ink")}
            >
              <Icone aria-hidden size={20} className={actif ? "text-green-700" : undefined} />
              {"nomOrdinateur" in o ? o.nomOrdinateur : nom}
            </Link>
          );
        })}
        {admin ? (
          <>
            <p className="mt-4 px-3 text-mention font-semibold uppercase tracking-wide text-ink-muted">Administration</p>
            <Link href="/admin" className="flex min-h-[46px] items-center gap-3 rounded-champ px-3 text-[15px] font-medium text-ink-muted transition-colors hover:bg-white hover:text-ink">
              <ShieldCheck aria-hidden size={20} className="text-green-700" />
              Tableau de bord
            </Link>
          </>
        ) : null}
      </nav>
      <BoutonPremium large />
      <div className="mt-3 px-2">
        <BoutonsAffichage />
      </div>
    </aside>
  );
}
