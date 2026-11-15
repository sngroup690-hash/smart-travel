// Conversion entre l'euro et les autres monnaies.
// Le franc CFA (XAF et XOF) a une parité FIXE avec l'euro : 1 euro = 655,957 francs.
// Les autres taux viennent d'un service public de taux de change, relus chaque jour (voir app/api/taux).

export const PARITE_CFA = 655.957;

/** Nombre d'unités de chaque monnaie pour 1 euro. */
export type Taux = Record<string, number>;

export const TAUX_FIXES: Taux = { EUR: 1, XAF: PARITE_CFA, XOF: PARITE_CFA };

export const NOMS_DEVISES: Record<string, string> = {
  EUR: "€",
  XAF: "FCFA",
  XOF: "FCFA",
  CDF: "FC",
  GNF: "GNF",
  CAD: "$ CA",
  GBP: "£",
  AUD: "$ AU",
  CNY: "¥",
  TRY: "TL",
  USD: "$ US",
};

/** Convertit vers l'euro. Rend `null` si le taux de cette monnaie n'est pas connu. */
export function versEuro(montant: number, devise: string, taux: Taux = TAUX_FIXES): number | null {
  const t = taux[devise] ?? TAUX_FIXES[devise];
  if (!t || !Number.isFinite(montant)) return null;
  return montant / t;
}

/** Convertit depuis l'euro. Rend `null` si le taux de cette monnaie n'est pas connu. */
export function depuisEuro(euros: number, devise: string, taux: Taux = TAUX_FIXES): number | null {
  const t = taux[devise] ?? TAUX_FIXES[devise];
  if (!t || !Number.isFinite(euros)) return null;
  return euros * t;
}

export function convertir(montant: number, de: string, vers: string, taux: Taux = TAUX_FIXES): number | null {
  if (de === vers) return montant;
  const euros = versEuro(montant, de, taux);
  return euros === null ? null : depuisEuro(euros, vers, taux);
}

/** « 11 904 € », « 7 808 000 FCFA » : espaces entre les milliers, pas de centimes inutiles. */
export function ecrire(montant: number | null | undefined, devise: string): string {
  if (montant === null || montant === undefined || !Number.isFinite(montant)) return "à confirmer";
  const sansCentimes = devise === "XAF" || devise === "XOF" || devise === "CDF" || devise === "GNF" || Math.abs(montant) >= 1000 || Number.isInteger(montant);
  const nombre = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: sansCentimes ? 0 : 2,
    maximumFractionDigits: sansCentimes ? 0 : 2,
  })
    .format(sansCentimes ? Math.round(montant) : montant)
    .replace(/[  ]/g, " ");
  return `${nombre} ${NOMS_DEVISES[devise] ?? devise}`;
}
