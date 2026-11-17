// Fiche de contact : le nom et le numéro WhatsApp, obligatoires pour ouvrir l'espace personnel.
// Le numéro est toujours gardé au format international (« +237677123456 ») : c'est celui que la base accepte
// (déclencheur tv_profils_fiche) et celui qui part dans le Smart CRM pour les relances.

export type Indicatif = {
  /** Code du pays, deux lettres. */
  code: string;
  nom: string;
  indicatif: string;
  /** Nombre de chiffres du numéro sans l'indicatif, quand il est fixe. */
  longueur?: number;
  /** Vrai quand le 0 du début fait partie du numéro (il ne faut pas l'enlever). */
  zeroGarde?: boolean;
};

/** Pays de départ de la plateforme d'abord, puis les pays où vivent déjà beaucoup de nos lecteurs. */
export const INDICATIFS: Indicatif[] = [
  { code: "CM", nom: "Cameroun", indicatif: "237", longueur: 9 },
  { code: "CI", nom: "Côte d'Ivoire", indicatif: "225", longueur: 10, zeroGarde: true },
  { code: "SN", nom: "Sénégal", indicatif: "221", longueur: 9 },
  { code: "CD", nom: "RD Congo", indicatif: "243", longueur: 9 },
  { code: "BJ", nom: "Bénin", indicatif: "229", longueur: 10, zeroGarde: true },
  { code: "TG", nom: "Togo", indicatif: "228", longueur: 8 },
  { code: "ML", nom: "Mali", indicatif: "223", longueur: 8 },
  { code: "BF", nom: "Burkina Faso", indicatif: "226", longueur: 8 },
  { code: "GN", nom: "Guinée", indicatif: "224", longueur: 9 },
  { code: "GA", nom: "Gabon", indicatif: "241", longueur: 8 },
  { code: "CG", nom: "Congo", indicatif: "242", longueur: 9, zeroGarde: true },
  { code: "TD", nom: "Tchad", indicatif: "235", longueur: 8 },
  { code: "NE", nom: "Niger", indicatif: "227", longueur: 8 },
  { code: "CF", nom: "Centrafrique", indicatif: "236", longueur: 8 },
  { code: "GQ", nom: "Guinée équatoriale", indicatif: "240", longueur: 9 },
  { code: "GW", nom: "Guinée-Bissau", indicatif: "245", longueur: 9 },
  { code: "MA", nom: "Maroc", indicatif: "212", longueur: 9 },
  { code: "TN", nom: "Tunisie", indicatif: "216", longueur: 8 },
  { code: "DZ", nom: "Algérie", indicatif: "213", longueur: 9 },
  { code: "FR", nom: "France", indicatif: "33", longueur: 9 },
  { code: "BE", nom: "Belgique", indicatif: "32" },
  { code: "LU", nom: "Luxembourg", indicatif: "352" },
  { code: "DE", nom: "Allemagne", indicatif: "49" },
  { code: "IT", nom: "Italie", indicatif: "39", zeroGarde: true },
  { code: "GB", nom: "Royaume-Uni", indicatif: "44" },
  { code: "CA", nom: "Canada", indicatif: "1", longueur: 10 },
  { code: "TR", nom: "Turquie", indicatif: "90", longueur: 10 },
  { code: "CN", nom: "Chine", indicatif: "86" },
  { code: "AU", nom: "Australie", indicatif: "61", longueur: 9 },
];

/** Ce que la base accepte : « + », puis 8 à 15 chiffres dont le premier n'est pas zéro. */
export const NUMERO_INTERNATIONAL = /^\+[1-9][0-9]{7,14}$/;

export function indicatifDe(code: string | null | undefined): Indicatif {
  return INDICATIFS.find((p) => p.code === code) ?? INDICATIFS[0];
}

/** Nom nettoyé : espaces en double retirés. */
export function nomPropre(saisie: string): string {
  return saisie.replace(/\s+/g, " ").trim().slice(0, 80);
}

export function nomValide(saisie: string): boolean {
  const nom = nomPropre(saisie);
  // Deux caractères au moins, dont une lettre : « 12 » ou « .. » ne sont pas des noms.
  return nom.length >= 2 && /\p{L}/u.test(nom);
}

export type NumeroLu = { numero: string; erreur: null } | { numero: null; erreur: string };

/**
 * Le numéro tel qu'il sera gardé (« +237677123456 »), à partir du pays choisi et de ce que la personne a tapé.
 * Un numéro tapé avec « + » ou « 00 » est pris tel quel : la personne peut vivre dans un pays qui n'est pas dans la liste.
 */
export function numeroWhatsApp(codePays: string, saisie: string): NumeroLu {
  const brut = saisie.trim();
  if (!brut) return { numero: null, erreur: "Indiquez votre numéro WhatsApp." };
  if (/[^0-9+\s().-]/.test(brut)) return { numero: null, erreur: "Le numéro ne doit contenir que des chiffres." };
  const international = /^(\+|00)/.test(brut);
  let chiffres = brut.replace(/\D/g, "");
  if (international) {
    if (chiffres.startsWith("00")) chiffres = chiffres.slice(2);
    const numero = `+${chiffres}`;
    return NUMERO_INTERNATIONAL.test(numero) ? { numero, erreur: null } : { numero: null, erreur: "Ce numéro n'est pas complet. Vérifiez l'indicatif et les chiffres." };
  }
  const pays = indicatifDe(codePays);
  // L'indicatif a été retapé devant le numéro (« 237 6 77… ») : on ne le compte pas deux fois.
  if (pays.longueur && chiffres.startsWith(pays.indicatif) && chiffres.length === pays.indicatif.length + pays.longueur) chiffres = chiffres.slice(pays.indicatif.length);
  if (!pays.zeroGarde && chiffres.startsWith("0")) chiffres = chiffres.slice(1);
  // Bénin : les anciens numéros à 8 chiffres ont reçu « 01 » devant.
  if (pays.code === "BJ" && chiffres.length === 8) chiffres = `01${chiffres}`;
  if (pays.longueur && chiffres.length !== pays.longueur) {
    return { numero: null, erreur: `Un numéro (${pays.nom}) compte ${pays.longueur} chiffres. Vous en avez tapé ${chiffres.length}.` };
  }
  const numero = `+${pays.indicatif}${chiffres}`;
  return NUMERO_INTERNATIONAL.test(numero) ? { numero, erreur: null } : { numero: null, erreur: "Ce numéro n'est pas complet. Vérifiez les chiffres." };
}

/** Sépare un numéro déjà connu (« +237677123456 », « 237677123456 ») en pays et numéro local, pour préremplir les cases. */
export function decouperNumero(numero: string | null | undefined, paysParDefaut = "CM"): { code: string; local: string } {
  const chiffres = String(numero ?? "").replace(/\D/g, "").replace(/^00/, "");
  if (!chiffres) return { code: indicatifDe(paysParDefaut).code, local: "" };
  // L'indicatif le plus long d'abord (« 242 » avant « 24 ») ; à égalité, le pays par défaut passe devant.
  const candidats = INDICATIFS.filter((p) => chiffres.startsWith(p.indicatif) && chiffres.length > p.indicatif.length + 5).sort(
    (a, b) => b.indicatif.length - a.indicatif.length || Number(b.code === paysParDefaut) - Number(a.code === paysParDefaut),
  );
  const exact = candidats.find((p) => !p.longueur || chiffres.length === p.indicatif.length + p.longueur) ?? null;
  if (exact) return { code: exact.code, local: chiffres.slice(exact.indicatif.length) };
  // Numéro écrit sans indicatif : on le laisse tel quel dans le pays par défaut.
  return { code: indicatifDe(paysParDefaut).code, local: chiffres };
}

/**
 * Vrai si la fiche suffit pour ouvrir l'espace : un nom valide ET un numéro WhatsApp au format international.
 * Le numéro est de nouveau OBLIGATOIRE (demande de Frank, 17/11/2026) : sans lui, la fenêtre
 * « Comment vous joindre ? » le demande avant d'entrer.
 */
export function contactSuffisant(nom: string | null | undefined, telephone: string | null | undefined): boolean {
  return nomValide(nom ?? "") && NUMERO_INTERNATIONAL.test(String(telephone ?? "").trim());
}

// Numéro donné dans le formulaire d'entrée, gardé le temps que le compte tout neuf le reçoive : la session
// s'ouvre une fraction de seconde avant que le numéro soit rangé dans le compte.
let enAttente = "";
export function garderNumeroEnAttente(numero: string): void {
  enAttente = NUMERO_INTERNATIONAL.test(numero) ? numero : "";
}
export function numeroEnAttente(): string {
  return enAttente;
}

/** Vrai si la fiche est complète : un nom et un numéro au format international. */
export function contactComplet(nom: string | null | undefined, telephone: string | null | undefined): boolean {
  return nomValide(nom ?? "") && NUMERO_INTERNATIONAL.test(telephone ?? "");
}

/** « +237 6 77 12 34 56 » : le numéro écrit pour être relu facilement. */
export function numeroLisible(numero: string | null | undefined): string {
  const n = String(numero ?? "");
  if (!NUMERO_INTERNATIONAL.test(n)) return n;
  const { code, local } = decouperNumero(n);
  const pays = indicatifDe(code);
  if (!n.startsWith(`+${pays.indicatif}`) || !local) return n;
  const impair = local.length % 2 === 1;
  const groupes = (impair ? [local.slice(0, 1)] : []).concat((impair ? local.slice(1) : local).match(/.{1,2}/g) ?? []);
  return `+${pays.indicatif} ${groupes.join(" ")}`;
}
