// Petites briques d'interface communes : carte, bouton, puce, barre de progression, badge.

import type { ButtonHTMLAttributes, HTMLAttributes } from "react";

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function Carte({ className, phare, ...props }: HTMLAttributes<HTMLDivElement> & { phare?: boolean }) {
  return <div className={cx("rounded-carte p-4", phare ? "carte-phare" : "carte", className)} {...props} />;
}

export function TitreCarte({ children, droite }: { children: React.ReactNode; droite?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="min-w-0 truncate text-[16px] text-ink">{children}</h2>
      {droite}
    </div>
  );
}

type Variante = "principal" | "secondaire" | "danger" | "discret" | "or";

const VARIANTES: Record<Variante, string> = {
  principal: "bouton-vert",
  secondaire: "border border-line bg-white text-ink hover:border-green-600",
  danger: "bg-danger text-on-danger hover:opacity-90",
  discret: "text-green-700 hover:bg-green-100",
  or: "bouton-or",
};

export function Bouton({
  variante = "principal",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45",
        VARIANTES[variante],
        className,
      )}
      {...props}
    />
  );
}

export function Puce({
  active,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cx(
        "touche inline-flex min-h-[48px] max-w-full items-center gap-2 rounded-full border px-4 text-petit font-medium transition-colors",
        active ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted hover:border-green-600 hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** Barre de progression : vert = atteint, jaune = en cours, rouge = dépassé. */
export function Progression({
  valeur,
  couleur,
  libelle,
}: {
  /** Entre 0 et 1 (au-delà, la barre reste pleine). */
  valeur: number;
  couleur: "vert" | "jaune" | "rouge";
  libelle: string;
}) {
  const pourcent = Math.max(0, Math.min(100, Math.round(valeur * 100)));
  const fond = couleur === "vert" ? "bg-green-600" : couleur === "jaune" ? "bg-yellow-500" : "bg-danger";
  return (
    <div
      role="progressbar"
      aria-label={libelle}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pourcent}
      className="h-3 w-full overflow-hidden rounded-full bg-line"
    >
      <div className={cx("h-full rounded-full transition-[width] duration-700 ease-out", fond)} style={{ width: `${pourcent}%` }} />
    </div>
  );
}

export function Badge({ ton, children }: { ton: "vert" | "rouge" | "jaune"; children: React.ReactNode }) {
  const classes =
    ton === "vert" ? "bg-green-100 text-green-700" : ton === "jaune" ? "bg-yellow-100 text-ink" : "bg-danger text-on-danger";
  return <span className={cx("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-mention font-semibold", classes)}>{children}</span>;
}
