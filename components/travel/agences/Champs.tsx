// Petites briques de formulaire des écrans « agences » (mêmes styles que le reste du site).

import Link from "next/link";
import { Plane } from "lucide-react";
import { cx } from "@/components/ui/base";

export const CHAMP =
  "min-h-[48px] w-full rounded-champ border border-line bg-white px-3.5 text-[16px] text-ink placeholder:text-ink-muted focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100";

export function Champ({ id, libelle, aide, obligatoire, children, className }: { id: string; libelle: string; aide?: string; obligatoire?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-petit font-semibold text-ink">
        {libelle}
        {obligatoire ? <span className="text-green-700"> *</span> : <span className="font-normal text-ink-muted"> (facultatif)</span>}
      </label>
      {children}
      {aide ? <p className="text-mention text-ink-muted">{aide}</p> : null}
    </div>
  );
}

export function Avis({ ton, children }: { ton: "bon" | "refus" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={ton === "refus" ? "alert" : "status"}
      className={cx(
        "rounded-champ px-3.5 py-3 text-petit",
        ton === "refus" ? "bg-danger text-on-danger" : ton === "bon" ? "bg-green-100 text-ink" : "border border-line text-ink-muted",
      )}
    >
      {children}
    </p>
  );
}

/** Le lien posé partout où le site parle de vols : il mène à la demande de billet auprès d'une agence partenaire. */
export function LienBillet({ destination, className, texte = "Acheter mon billet auprès d'une agence partenaire" }: { destination?: string | null; className?: string; texte?: string }) {
  const href = destination ? `/billet?destination=${encodeURIComponent(destination.toUpperCase())}` : "/billet";
  return (
    <Link href={href} className={cx("inline-flex min-h-[44px] items-center gap-2 font-semibold text-green-700 underline-offset-4 hover:underline", className)}>
      <Plane aria-hidden size={16} className="shrink-0" />
      <span>{texte}</span>
    </Link>
  );
}
