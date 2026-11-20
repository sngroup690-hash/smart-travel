// Tableau de bord des paiements (Admin → Paiements) : types, messages WhatsApp prêts et export pour un tableur.
// Les lignes viennent de la fonction tv_admin_paiements (migration 035). Rien n'est envoyé tout seul :
// « Relancer » et « Écrire » ouvrent WhatsApp avec le message, la personne le relit et l'envoie elle-même.

import { destinationDansPhrase, fcfa, meilleurNumero, numeroWhatsApp, prenom, type Reglage } from "./admin";

export type EtatPaiement = "reussi" | "echoue" | "abandonne" | "en_attente";
export type OngletPaiements = "" | EtatPaiement | "a_relancer";

export type PaiementLigne = {
  id: string;
  user_id: string;
  nom: string | null;
  email: string | null;
  telephone_paiement: string;
  telephone: string;
  telephone_compte: string;
  pays_depart: string | null;
  destination: string | null;
  projet: string | null;
  formule_code: string;
  formule: string;
  niveau: number | null;
  jours: number | null;
  montant_fcfa: number;
  operateur: string;
  transaction_id: string | null;
  etat: EtatPaiement;
  motif: string;
  paye_ensuite: boolean;
  cree_le: string;
  maj_le: string;
  derniere_relance: string | null;
};

export type ChiffresPeriode = { montant: number; reussis: number; echoues: number; abandonnes: number; clients: number };

export type ListePaiements = {
  total: number;
  limite: number;
  decalage: number;
  onglets: Record<"tous" | EtatPaiement | "a_relancer", number> & { montant_reussi: number };
  periodes: Record<"jour" | "semaine" | "mois", ChiffresPeriode>;
  operateurs: string[];
  lignes: PaiementLigne[];
};

export type FiltresPaiements = { etat: OngletPaiements; recherche: string; du: string; au: string; operateur: string };

export const FILTRES_PAIEMENTS_VIDES: FiltresPaiements = { etat: "", recherche: "", du: "", au: "", operateur: "" };

export const ONGLETS: { code: OngletPaiements; nom: string; cle: keyof ListePaiements["onglets"] }[] = [
  { code: "a_relancer", nom: "À relancer", cle: "a_relancer" },
  { code: "reussi", nom: "Réussis", cle: "reussi" },
  { code: "echoue", nom: "Échoués", cle: "echoue" },
  { code: "abandonne", nom: "Abandonnés", cle: "abandonne" },
  { code: "en_attente", nom: "En attente", cle: "en_attente" },
  { code: "", nom: "Tous", cle: "tous" },
];

export const ETATS: Record<EtatPaiement, { nom: string; ton: "vert" | "jaune" | "rouge" | "neutre"; aide: string }> = {
  reussi: { nom: "Réussi", ton: "vert", aide: "Payé, l'accès est ouvert." },
  echoue: { nom: "Échoué", ton: "rouge", aide: "Refusé par l'opérateur ou demande qui n'est pas partie." },
  abandonne: { nom: "Abandonné", ton: "jaune", aide: "Lancé, jamais validé sur le téléphone (plus de 15 minutes sans nouvelle)." },
  en_attente: { nom: "En attente", ton: "neutre", aide: "Lancé il y a moins de 15 minutes : la personne valide peut-être en ce moment." },
};

const NOMS_OPERATEURS: Record<string, string> = {
  carte: "Carte bancaire",
  orange: "Orange Money",
  mtn: "MTN MoMo",
  moov: "Moov Money",
  wave: "Wave",
  airtel: "Airtel Money",
  free: "Free Money",
};

/** « orange_cm » → « Orange Money » ; un code inconnu reste lisible. */
export function nomOperateur(code: string | null | undefined): string {
  const c = (code ?? "").toLowerCase();
  if (!c) return "";
  const cle = Object.keys(NOMS_OPERATEURS).find((k) => c === k || c.startsWith(`${k}_`) || c.startsWith(`${k}-`) || c.includes(k));
  return cle ? NOMS_OPERATEURS[cle] : code ?? "";
}

/** Le meilleur numéro pour écrire : celui du profil, du compte, sinon celui qui a servi à payer. */
export function numeroPourEcrire(p: PaiementLigne): { numero: string; wa: string | null } {
  const { numero } = meilleurNumero(p);
  const choisi = numero || p.telephone_paiement;
  return { numero: choisi, wa: numeroWhatsApp(choisi, p.pays_depart) ?? numeroWhatsApp(p.telephone_paiement, p.pays_depart) };
}

export const MESSAGES_PAIEMENT_DEFAUT = {
  relance:
    "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. J'ai vu que votre paiement de {montant} pour la formule {formule} n'est pas passé. Ça arrive souvent (solde, code de validation, réseau). Vous pouvez réessayer ici en une minute : https://travel.smartbookcm.com/abonnement. Si quelque chose bloque, dites-le-moi ici, je vous aide.",
  merci:
    "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. Merci, votre paiement de {montant} pour la formule {formule} est bien reçu. Tout est ouvert dans votre espace : https://travel.smartbookcm.com/parcours. Si vous avez une question sur votre projet pour {destination}, écrivez-moi ici.",
};

export type MessagesPaiement = typeof MESSAGES_PAIEMENT_DEFAUT;

/** Les deux messages réglés dans Admin → Réglages, sinon ceux d'ici. */
export function messagesPaiement(reglages: Reglage[] | null | undefined): MessagesPaiement {
  const lire = (cle: string, defaut: string) => {
    const r = (reglages ?? []).find((x) => x.cle === cle);
    return r && typeof r.valeur === "string" && r.valeur.trim().length >= 10 ? r.valeur.trim() : defaut;
  };
  return {
    relance: lire("relance_paiement_echoue", MESSAGES_PAIEMENT_DEFAUT.relance),
    merci: lire("relance_paiement_reussi", MESSAGES_PAIEMENT_DEFAUT.merci),
  };
}

export function composerMessagePaiement(modele: string, p: Pick<PaiementLigne, "nom" | "formule" | "montant_fcfa" | "destination">): string {
  return modele
    .replace(/\{prenom\}/g, prenom(p.nom))
    .replace(/\{formule\}/g, p.formule || "Smart TRAVEL")
    .replace(/\{montant\}/g, fcfa(p.montant_fcfa))
    .replace(/\{destination\}/g, destinationDansPhrase(p.destination))
    .replace(/[ \t]+([,.])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function messagePour(p: PaiementLigne, m: MessagesPaiement): string {
  return composerMessagePaiement(p.etat === "reussi" ? m.merci : m.relance, p);
}

export const ENTETES_PAIEMENTS = ["Date", "Heure", "État", "Raison probable", "Nom", "E-mail", "Numéro de paiement", "Autre numéro", "Formule", "Montant FCFA", "Jours", "Moyen", "Référence", "A payé ensuite", "Dernière relance"];

export function ligneCsvPaiement(p: PaiementLigne): (string | number | boolean | null)[] {
  const d = new Date(p.cree_le);
  const { numero } = meilleurNumero(p);
  return [
    d.toLocaleDateString("fr-FR"),
    d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    ETATS[p.etat]?.nom ?? p.etat,
    p.motif,
    p.nom ?? "",
    p.email ?? "",
    p.telephone_paiement,
    numero && numero !== p.telephone_paiement ? numero : "",
    p.formule,
    p.montant_fcfa,
    p.jours,
    nomOperateur(p.operateur),
    p.transaction_id ?? "",
    p.etat === "reussi" ? "" : p.paye_ensuite,
    p.derniere_relance ? new Date(p.derniere_relance).toLocaleDateString("fr-FR") : "",
  ];
}
