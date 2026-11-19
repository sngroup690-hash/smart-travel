// Briques communes de « Où aller sans visa ? » et « Voyager dans le pays » : boutons d'appel, WhatsApp, source datée.

import { ExternalLink, MessageCircle, Phone, ShieldCheck, TriangleAlert } from "lucide-react";
import { cx } from "@/components/ui/base";
import { dateFr, lienAppel, lienWhatsApp, premierNumero } from "@/lib/travel/voyage";

const bouton = "inline-flex min-h-[44px] items-center gap-2 rounded-champ px-3 text-petit font-semibold transition";

export function BoutonsContact({ telephone, whatsapp, site, message, nomSite = "Site" }: { telephone?: string | null; whatsapp?: string | null; site?: string | null; message?: string; nomSite?: string }) {
  const tel = premierNumero(telephone ?? null);
  const wa = premierNumero(whatsapp ?? null);
  const lienWa = wa ? lienWhatsApp(wa, message) : null;
  if (!tel && !lienWa && !site) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {tel ? (
        <a href={lienAppel(tel)} className={cx(bouton, "bouton-vert")}>
          <Phone size={16} aria-hidden /> Appeler <span className="font-normal opacity-80">{tel}</span>
        </a>
      ) : null}
      {lienWa ? (
        <a href={lienWa} target="_blank" rel="noopener noreferrer" className={cx(bouton, "border border-line text-ink hover:border-green-600")}>
          <MessageCircle size={16} aria-hidden /> WhatsApp
        </a>
      ) : null}
      {site ? (
        <a href={site} target="_blank" rel="noopener noreferrer" className={cx(bouton, "border border-line text-ink hover:border-green-600")}>
          <ExternalLink size={16} aria-hidden /> {nomSite}
        </a>
      ) : null}
    </div>
  );
}

/** « Source : … consultée le … », toujours cliquable. */
export function Source({ url, nom, date, className = "" }: { url: string; nom?: string; date?: string | null; className?: string }) {
  let hote = nom ?? "";
  if (!hote) {
    try {
      hote = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      hote = "la source";
    }
  }
  return (
    <p className={cx("text-mention text-ink-muted", className)}>
      Source :{" "}
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline decoration-line underline-offset-2 hover:text-ink">
        {hote}
      </a>
      {date ? `, vérifiée le ${dateFr(date)}` : ""}
    </p>
  );
}

export function EtatRegle({ officiel, aReverifier }: { officiel: boolean; aReverifier?: boolean }) {
  if (officiel && !aReverifier)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-mention font-semibold text-green-700">
        <ShieldCheck size={13} aria-hidden /> Source officielle
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-mention font-semibold text-ink">
      <TriangleAlert size={13} aria-hidden /> À confirmer
    </span>
  );
}

export function Prudence({ children }: { children: React.ReactNode }) {
  return <p className="rounded-carte border border-line p-3 text-mention text-ink-muted">{children}</p>;
}
