// En-tête et pied des pages publiques (accueil, destinations).

import Link from "next/link";
import { BoutonsAffichage } from "@/components/travel/BoutonsAffichage";
import { Logo, NOM } from "@/components/travel/Coque";
import { cx } from "@/components/ui/base";
import { BarreMembre } from "./BarreMembre";

const LIENS_PIED = [
  ["/guides", "Guides pratiques d'immigration"],
  ["/billet", "Acheter un billet d'avion"],
  ["/sans-visa", "Où aller sans visa ?"],
  ["/transports", "Voyager dans le pays"],
  ["/recruteurs", "Entreprises : publiez une offre d'emploi"],
  ["/agences", "Agences de voyage : devenez partenaire"],
  ["/transporteurs", "Compagnies de car, train, bateau : devenez partenaire"],
] as const;

/** `ferme` : page de vente d'un guide (campagne) : le logo seul, sans lien vers le reste du site (09/12/2026). */
export function EnTetePublic({ surPhoto = false, ferme = false }: { surPhoto?: boolean; ferme?: boolean }) {
  const marque = (
    <>
      <Logo taille={34} />
      <span className={cx("hidden font-titre text-[17px] font-semibold min-[400px]:inline", surPhoto ? "text-[#ffffff]" : "text-ink")}>{NOM}</span>
    </>
  );
  if (ferme) {
    return (
      <div className={cx("relative z-10 mx-auto flex w-full max-w-[1080px] items-center justify-between gap-3 px-4 py-4 pt-safe", surPhoto && "text-[#ffffff]")}>
        <span className="flex min-h-[44px] items-center gap-2">{marque}</span>
        <BoutonsAffichage surPhoto={surPhoto} />
      </div>
    );
  }
  return (
    <div className={cx("relative z-10 mx-auto flex w-full max-w-[1080px] items-center justify-between gap-3 px-4 py-4 pt-safe", surPhoto && "text-[#ffffff]")}>
      <Link href="/" className="flex min-h-[44px] items-center gap-2">
        {marque}
      </Link>
      <nav aria-label="Pages" className="flex items-center gap-1.5 sm:gap-2">
        <BoutonsAffichage surPhoto={surPhoto} />
        <Link
          href="/destinations"
          className={cx("inline-flex min-h-[44px] items-center rounded-champ px-2 text-petit font-semibold sm:px-3", surPhoto ? "text-[rgba(255,255,255,0.90)] hover:text-[#ffffff]" : "text-ink-muted hover:text-ink")}
        >
          Destinations
        </Link>
        <Link
          href="/guides"
          className={cx("hidden min-h-[44px] items-center rounded-champ px-2 text-petit font-semibold sm:inline-flex sm:px-3", surPhoto ? "text-[rgba(255,255,255,0.90)] hover:text-[#ffffff]" : "text-ink-muted hover:text-ink")}
        >
          Guides
        </Link>
        <Link
          href="/accueil"
          className={cx("inline-flex min-h-[44px] items-center whitespace-nowrap rounded-champ border px-3 text-petit font-semibold sm:px-4", surPhoto ? "border-[rgba(255,255,255,0.35)] bg-[rgba(0,0,0,0.30)] text-[#ffffff] backdrop-blur hover:border-[rgba(255,255,255,0.70)]" : "border-line text-ink hover:border-green-600")}
        >
          Mon espace
        </Link>
      </nav>
    </div>
  );
}

export function PiedPublic({ ferme = false }: { ferme?: boolean }) {
  return (
    <footer className="mt-6 flex flex-col gap-1 border-t border-line pt-6 text-mention text-ink-muted">
      <p>{NOM} informe et accompagne. Il ne remplace ni un consulat, ni un avocat, et ne vend aucun visa.</p>
      <p>
        Les offres d&apos;emploi viennent de sites publics : vérifiez toujours l&apos;employeur, et ne payez jamais pour être embauché. Un service de Frank Simo.
      </p>
      {ferme ? null : (
        <>
      {/* Agences partenaires (session « agences », 16/11/2026). Liens hauts de 44 points : faciles à toucher au doigt. */}
      <ul className="flex flex-wrap gap-x-4">
        {LIENS_PIED.map(([href, nom]) => (
          <li key={href}>
            <Link href={href} className="inline-flex min-h-[44px] items-center underline">
              {nom}
            </Link>
          </li>
        ))}
      </ul>
      <BarreMembre />
        </>
      )}
    </footer>
  );
}
