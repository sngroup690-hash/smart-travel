"use client";

// Porte du tableau de bord : seuls les comptes administrateurs entrent.
// L'écran ne fait qu'orienter : chaque chiffre et chaque action sont revérifiés par la base (fonctions tv_admin_*).
//   * personne non connectée : formulaire de connexion (aucune donnée n'est demandée à la base) ;
//   * compte connecté mais pas administrateur : renvoi à l'accueil ;
//   * administrateur : le tableau de bord, avec son menu.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Banknote, BookOpen, Briefcase, Bus, Eye, EyeOff, Globe2, LayoutDashboard, Library, LogOut, Plane, ShieldCheck, SlidersHorizontal, Users } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { messageAdmin } from "@/lib/travel/admin";
import { Logo, NOM } from "../Coque";
import { useSession } from "../Session";
import { Refus } from "./briques";

const MENU = [
  { href: "/admin", nom: "Vue d'ensemble", court: "Vue", Icone: LayoutDashboard },
  { href: "/admin/clients", nom: "Clients", court: "Clients", Icone: Users },
  // Réussis, échoués, abandonnés, avec relance WhatsApp (20/11/2026).
  { href: "/admin/paiements", nom: "Paiements", court: "Paiements", Icone: Banknote },
  { href: "/admin/reglages", nom: "Réglages", court: "Réglages", Icone: SlidersHorizontal },
  { href: "/admin/contenu", nom: "Contenu", court: "Contenu", Icone: Library },
  // Guides PDF : prix, liens, boutons d'achat, pixel (04/12/2026).
  { href: "/admin/guides", nom: "Guides PDF", court: "Guides", Icone: BookOpen },
  // Agences partenaires (session « agences », 16/11/2026).
  { href: "/admin/agences", nom: "Agences", court: "Agences", Icone: Plane },
  // Sans visa et transports (18/11/2026).
  { href: "/admin/voyage", nom: "Voyage", court: "Voyage", Icone: Globe2 },
  // Compagnies de transport partenaires (19/11/2026).
  { href: "/admin/prospection", nom: "Prospection", court: "Prospects", Icone: Bus },
  // Entreprises qui recrutent, à inviter à publier sur Smart Travel (19/11/2026).
  { href: "/admin/prospection-emploi", nom: "Prospection emploi", court: "Recruteurs", Icone: Briefcase },
  // Offres d’emploi déposées et payées par les entreprises (1 000 F l’offre), à relire puis publier (19/11/2026).
  { href: "/admin/recruteurs", nom: "Offres déposées", court: "Offres", Icone: Briefcase },
] as const;

function estActif(chemin: string, href: string): boolean {
  return href === "/admin" ? chemin === "/admin" : chemin === href || chemin.startsWith(`${href}/`);
}

function Connexion() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const { seConnecter } = await import("@/lib/travel/admin-base");
      await seConnecter(email.trim(), motDePasse);
    } catch (err) {
      setErreur(messageAdmin(err));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-5 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo taille={56} />
        <h1 className="titre-lueur text-[24px]">Administration {NOM}</h1>
        <p className="text-petit text-ink-muted">Cet espace est réservé aux administrateurs. Connectez-vous avec votre compte administrateur, le même que sur Smart Book.</p>
      </div>
      <Carte>
        <form onSubmit={envoyer} className="flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1 text-petit text-ink-muted">
            E-mail
            <input type="email" autoComplete="email" inputMode="email" required className="champ" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-petit text-ink-muted">
            Mot de passe
            <span className="relative block">
              <input type={visible ? "text" : "password"} autoComplete="current-password" required className="champ pr-12" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                aria-pressed={visible}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:text-ink"
              >
                {visible ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
              </button>
            </span>
          </label>
          {erreur && (
            <p role="alert" className="rounded-champ border border-danger px-3 py-2 text-petit text-ink">
              {erreur}
            </p>
          )}
          <Bouton type="submit" disabled={enCours || !email.trim() || !motDePasse} className="w-full">
            <ShieldCheck aria-hidden size={18} /> {enCours ? "Un instant" : "Entrer"}
          </Bouton>
        </form>
      </Carte>
      <Link href="/" className="inline-flex min-h-[44px] items-center justify-center gap-2 text-petit font-medium text-green-700 underline">
        <ArrowLeft aria-hidden size={16} /> Retour à l&apos;accueil de {NOM}
      </Link>
    </main>
  );
}

function Menu({ email, sortir }: { email: string | null; sortir: () => void }) {
  const chemin = usePathname();
  return (
    <>
      {/* Ordinateur : menu à gauche */}
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-1 border-r border-line px-4 py-6 lg:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-3 px-2">
          <Logo taille={40} />
          <span className="min-w-0">
            <span className="block truncate font-titre text-[17px] font-semibold text-ink">{NOM}</span>
            <span className="block text-mention text-green-700">Administration</span>
          </span>
        </Link>
        <nav aria-label="Menu de l'administration" className="flex flex-col gap-1">
          {MENU.map(({ href, nom, Icone }) => {
            const actif = estActif(chemin, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={actif ? "page" : undefined}
                className={cx("flex min-h-[46px] items-center gap-3 rounded-champ px-3 text-[15px] font-medium transition-colors", actif ? "bg-green-100 text-ink" : "text-ink-muted hover:bg-white hover:text-ink")}
              >
                <Icone aria-hidden size={20} className={actif ? "text-green-700" : undefined} />
                {nom}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4">
          <p className="truncate px-3 text-mention text-ink-muted" title={email ?? undefined}>
            {email}
          </p>
          <Link href="/accueil" className="flex min-h-[44px] items-center gap-3 rounded-champ px-3 text-petit font-medium text-ink-muted hover:bg-white hover:text-ink">
            <ArrowLeft aria-hidden size={18} /> Retour au site
          </Link>
          <button type="button" onClick={sortir} className="flex min-h-[44px] items-center gap-3 rounded-champ px-3 text-left text-petit font-medium text-ink-muted hover:bg-white hover:text-ink">
            <LogOut aria-hidden size={18} /> Me déconnecter
          </button>
        </div>
      </aside>

      {/* Téléphone et tablette : en-tête + onglets */}
      <header className="verre sticky top-0 z-30 border-b border-line pt-safe lg:hidden">
        <div className="mx-auto flex h-14 max-w-[900px] items-center gap-2 px-4">
          <Link href="/admin" className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2">
            <Logo taille={32} />
            <span className="min-w-0 truncate font-titre text-[16px] font-semibold text-ink">Administration</span>
          </Link>
          <Link href="/accueil" aria-label="Retour au site" className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
            <ArrowLeft aria-hidden size={20} />
          </Link>
          <button type="button" onClick={sortir} aria-label="Me déconnecter" className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
            <LogOut aria-hidden size={20} />
          </button>
        </div>
        <nav aria-label="Menu de l'administration" className="mx-auto max-w-[900px] px-2 pb-2">
          {/* Plus de 5 rubriques : la barre défile de côté sur téléphone au lieu de passer sur deux lignes. */}
          <ul className="flex gap-1 overflow-x-auto">
            {MENU.map(({ href, nom, court, Icone }) => {
              const actif = estActif(chemin, href);
              return (
                <li key={href} className="min-w-[84px] flex-1">
                  <Link
                    href={href}
                    aria-current={actif ? "page" : undefined}
                    aria-label={nom}
                    className={cx("flex min-h-[44px] items-center justify-center gap-1.5 rounded-champ px-1 text-mention font-semibold transition-colors sm:text-petit", actif ? "bg-green-100 text-ink" : "text-ink-muted")}
                  >
                    <Icone aria-hidden size={16} className={cx("shrink-0", actif && "text-green-700")} />
                    <span className="truncate sm:hidden">{court}</span>
                    <span className="hidden truncate sm:inline">{nom}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
    </>
  );
}

export function GardeAdmin({ children }: { children: React.ReactNode }) {
  const s = useSession();
  const routeur = useRouter();
  const [droit, setDroit] = useState<"inconnu" | "oui" | "non">("inconnu");
  const [erreur, setErreur] = useState<string | null>(null);
  const [tour, setTour] = useState(0);
  const userId = s.userId;

  useEffect(() => {
    if (!userId) {
      setDroit("inconnu");
      setErreur(null);
      return;
    }
    let vivant = true;
    setErreur(null);
    import("@/lib/travel/admin-base")
      .then(({ estAdmin }) => estAdmin())
      .then((oui) => {
        if (!vivant) return;
        setDroit(oui ? "oui" : "non");
        // Compte connecté mais pas administrateur : rien à voir ici.
        if (!oui) routeur.replace("/accueil");
      })
      .catch((e) => {
        if (vivant) setErreur(messageAdmin(e));
      });
    return () => {
      vivant = false;
    };
  }, [userId, routeur, tour]);

  async function sortir() {
    await s.seDeconnecter();
    routeur.replace("/");
  }

  // On ne sait pas encore si quelqu'un est connecté.
  if (!s.pret || (!userId && !s.compteVerifie)) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy>
        <Logo taille={56} />
      </div>
    );
  }

  if (!userId) return <Connexion />;

  if (erreur) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-4 px-4">
        <Refus message={erreur} reessayer={() => setTour((t) => t + 1)} />
      </main>
    );
  }

  if (droit !== "oui") {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy>
        <Logo taille={56} />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Menu email={s.email} sortir={sortir} />
      <main className="mx-auto w-full min-w-0 max-w-[1180px] flex-1 px-4 pb-16 pt-5 lg:px-8 lg:pt-8">{children}</main>
    </div>
  );
}
