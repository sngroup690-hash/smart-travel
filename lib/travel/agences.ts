// Agences partenaires (demande de Frank, 16/11/2026) : les agences qui vendent les billets d'avion s'inscrivent,
// Smart TRAVEL les valide, le voyageur leur envoie sa demande de billet depuis le site, et chaque billet vendu
// par ce chemin porte une commission pour Smart TRAVEL. Les taux viennent de la base (réglages et fiche de
// chaque agence), jamais de ce fichier. L'agence encaisse le billet elle-même : Smart TRAVEL ne touche pas
// l'argent du billet.

import { numeroWhatsApp } from "./admin";
import { DESTINATIONS, PAYS_DEPART, destination as destinationDe, paysDepart } from "./pays";

export type StatutAgence = "en_attente" | "validee" | "refusee" | "suspendue" | "repertoriee";
export type StatutDemande = "nouvelle" | "en_cours" | "billet_emis" | "annulee";

export const STATUTS_AGENCE: Record<StatutAgence, string> = {
  en_attente: "En cours de vérification",
  validee: "Agence partenaire",
  refusee: "Inscription refusée",
  suspendue: "Partenariat suspendu",
  repertoriee: "Dans l'annuaire (pas encore partenaire)",
};

export const STATUTS_DEMANDE: Record<StatutDemande, string> = {
  nouvelle: "Nouvelle demande",
  en_cours: "En cours",
  billet_emis: "Billet émis",
  annulee: "Annulée",
};

/** Ce que voit le voyageur d'une agence validée (ni numéro ni e-mail : ils arrivent avec la référence). */
export type AgencePublique = {
  id: string;
  nom: string;
  pays: string;
  ville: string;
  quartier: string;
  iata: boolean;
  compagnies: string;
  destinations: string[];
  /** Réduction accordée aux voyageurs Smart TRAVEL, en % du prix du billet. */
  reduction: number;
};

/** Agence trouvée sur une page publique (annuaire, site de l'agence), pas encore partenaire. Sans numéro. */
export type AgenceAnnuaire = { id: string; nom: string; pays: string; ville: string; adresse: string; site: string; source: string; verifieLe: string | null; iata: boolean | null };

export type Conditions = { commissionPourcent: number; commissionFixe: number; reductionMinimum: number; versement: string; agences: number };

export type DemandeBillet = {
  id: string;
  reference: string;
  nom: string;
  telephone: string;
  email: string;
  departPays: string;
  departVille: string;
  destination: string;
  villeArrivee: string;
  dateDepart: string | null;
  dateRetour: string | null;
  passagers: number;
  message: string;
  statut: StatutDemande;
  prix: number | null;
  commission: number | null;
  commissionPourcent: number | null;
  commissionFixe: number | null;
  billetEmisLe: string | null;
  commissionPayeeLe: string | null;
  noteAgence: string;
  creeLe: string;
  /** Côté administrateur seulement. */
  agenceId?: string | null;
  agenceNom?: string;
  commissionNote?: string;
};

export type FicheAgence = {
  id: string;
  nom: string;
  pays: string;
  ville: string;
  quartier: string;
  responsable: string;
  telephone: string;
  email: string;
  statut: StatutAgence;
  motif: string;
  commissionPourcent: number;
  commissionFixe: number;
  reduction: number;
  creeLe: string;
  valideLe: string | null;
  iata: boolean;
  compagnies: string;
  destinations: string[];
  /** Côté administrateur seulement. */
  source?: string;
  verifieLe?: string | null;
  rccm?: string;
  licence?: string;
  site?: string;
  message?: string;
  demandes?: number;
  billets?: number;
  ventes?: number;
  commissionDue?: number;
  commissionPayee?: number;
};

export type Totaux = { demandes: number; nouvelles: number; billets: number; ventes: number; commissionDue: number; commissionPayee: number; sansAgence: number };

export type MonEspace = { email: string; agence: FicheAgence | null; versement: string; demandes: DemandeBillet[]; totaux: Totaux };

// ---------------------------------------------------------------- Lecture prudente de ce que rend la base

type Ligne = Record<string, unknown>;
const texte = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const nombre = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const objet = (v: unknown): Ligne | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Ligne) : null);
const tableau = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const codes = (v: unknown): string[] => tableau(v).filter((x): x is string => typeof x === "string" && /^[A-Z]{2}$/.test(x));
const ouNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

const ETATS_AGENCE = Object.keys(STATUTS_AGENCE) as StatutAgence[];
const ETATS_DEMANDE = Object.keys(STATUTS_DEMANDE) as StatutDemande[];

export function lireAgencePublique(v: unknown): AgencePublique | null {
  const o = objet(v);
  if (!o || !texte(o.id) || !texte(o.nom)) return null;
  return { id: texte(o.id), nom: texte(o.nom), pays: texte(o.pays), ville: texte(o.ville), quartier: texte(o.quartier), iata: o.iata === true, compagnies: texte(o.compagnies), destinations: codes(o.destinations), reduction: nombre(o.reduction_pourcent) ?? 0 };
}

export function lireAgenceAnnuaire(v: unknown): AgenceAnnuaire | null {
  const o = objet(v);
  if (!o || !texte(o.id) || !texte(o.nom)) return null;
  return { id: texte(o.id), nom: texte(o.nom), pays: texte(o.pays), ville: texte(o.ville), adresse: texte(o.adresse), site: texte(o.site), source: texte(o.source), verifieLe: ouNull(o.verifie_le), iata: o.iata === true ? true : o.iata === false ? false : null };
}

export function lireConditions(v: unknown): Conditions {
  const o = objet(v) ?? {};
  return { commissionPourcent: nombre(o.commission_pourcent) ?? 0, commissionFixe: nombre(o.commission_fixe_fcfa) ?? 0, reductionMinimum: nombre(o.reduction_minimum) ?? 0, versement: texte(o.versement), agences: nombre(o.agences) ?? 0 };
}

export function lireDemande(v: unknown): DemandeBillet | null {
  const o = objet(v);
  if (!o || !texte(o.id) || !texte(o.reference)) return null;
  const statut = ETATS_DEMANDE.includes(o.statut as StatutDemande) ? (o.statut as StatutDemande) : "nouvelle";
  return {
    id: texte(o.id),
    reference: texte(o.reference),
    nom: texte(o.nom),
    telephone: texte(o.telephone),
    email: texte(o.email),
    departPays: texte(o.depart_pays),
    departVille: texte(o.depart_ville),
    destination: texte(o.destination),
    villeArrivee: texte(o.ville_arrivee),
    dateDepart: ouNull(o.date_depart),
    dateRetour: ouNull(o.date_retour),
    passagers: nombre(o.passagers) ?? 1,
    message: texte(o.message),
    statut,
    prix: nombre(o.prix_fcfa),
    commission: nombre(o.commission_fcfa),
    commissionPourcent: nombre(o.commission_pourcent),
    commissionFixe: nombre(o.commission_fixe_fcfa),
    billetEmisLe: ouNull(o.billet_emis_le),
    commissionPayeeLe: ouNull(o.commission_payee_le),
    noteAgence: texte(o.note_agence),
    creeLe: texte(o.cree_le),
    agenceId: "agence_id" in o ? ouNull(o.agence_id) : undefined,
    agenceNom: "agence_nom" in o ? texte(o.agence_nom) : undefined,
    commissionNote: "commission_note" in o ? texte(o.commission_note) : undefined,
  };
}

export function lireFicheAgence(v: unknown): FicheAgence | null {
  const o = objet(v);
  if (!o || !texte(o.id)) return null;
  const statut = ETATS_AGENCE.includes(o.statut as StatutAgence) ? (o.statut as StatutAgence) : "en_attente";
  const fiche: FicheAgence = {
    id: texte(o.id),
    nom: texte(o.nom),
    pays: texte(o.pays),
    ville: texte(o.ville),
    quartier: texte(o.quartier),
    responsable: texte(o.responsable),
    telephone: texte(o.telephone),
    email: texte(o.email),
    statut,
    motif: texte(o.motif),
    commissionPourcent: nombre(o.commission_pourcent) ?? 0,
    commissionFixe: nombre(o.commission_fixe_fcfa) ?? 0,
    reduction: nombre(o.reduction_pourcent) ?? 0,
    creeLe: texte(o.cree_le),
    valideLe: ouNull(o.valide_le),
    iata: o.iata === true,
    compagnies: texte(o.compagnies),
    destinations: codes(o.destinations),
  };
  if ("rccm" in o) Object.assign(fiche, { rccm: texte(o.rccm), licence: texte(o.licence), site: texte(o.site), message: texte(o.message), source: texte(o.source), verifieLe: ouNull(o.verifie_le) });
  if ("demandes" in o) {
    Object.assign(fiche, {
      demandes: nombre(o.demandes) ?? 0,
      billets: nombre(o.billets) ?? 0,
      ventes: nombre(o.ventes_fcfa) ?? 0,
      commissionDue: nombre(o.commission_due) ?? 0,
      commissionPayee: nombre(o.commission_payee) ?? 0,
    });
  }
  return fiche;
}

export function lireTotaux(v: unknown): Totaux {
  const o = objet(v) ?? {};
  return {
    demandes: nombre(o.demandes) ?? 0,
    nouvelles: nombre(o.nouvelles) ?? 0,
    billets: nombre(o.billets) ?? 0,
    ventes: nombre(o.ventes_fcfa) ?? 0,
    commissionDue: nombre(o.commission_due) ?? 0,
    commissionPayee: nombre(o.commission_payee) ?? 0,
    sansAgence: nombre(o.sans_agence) ?? 0,
  };
}

export function lireMonEspace(v: unknown): MonEspace {
  const o = objet(v) ?? {};
  return {
    email: texte(o.email),
    agence: lireFicheAgence(o.agence),
    versement: texte(o.versement),
    demandes: tableau(o.demandes).map(lireDemande).filter((d): d is DemandeBillet => d !== null),
    totaux: lireTotaux(o.totaux),
  };
}

// ---------------------------------------------------------------- Calculs et textes

/** Même calcul que la base (tv_agences_commission) : prix × taux + montant fixe × passagers, arrondi au franc. */
export function commissionDe(prix: number, pourcent: number, fixe: number, passagers: number): number {
  const p = Number.isFinite(prix) ? prix : 0;
  return Math.round((p * (Number.isFinite(pourcent) ? pourcent : 0)) / 100) + (Number.isFinite(fixe) ? fixe : 0) * Math.max(1, Math.round(passagers) || 1);
}

/** « 1 250 000 FCFA » */
export function fcfa(n: number | null | undefined): string {
  const v = Math.round(typeof n === "number" && Number.isFinite(n) ? n : 0);
  return `${String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")}${v < 0 ? " (négatif)" : ""} FCFA`;
}

/** « 3 % », « 2,5 % » */
export function pourcent(n: number): string {
  return `${String(Math.round(n * 100) / 100).replace(".", ",")} %`;
}

/** La commission en une phrase : « 3 % du prix du billet », « 3 % du prix du billet + 2 000 FCFA par passager ». */
export function ecrireTaux(pourcentage: number, fixe: number): string {
  const morceaux: string[] = [];
  if (pourcentage > 0) morceaux.push(`${pourcent(pourcentage)} du prix du billet`);
  if (fixe > 0) morceaux.push(`${fcfa(fixe)} par passager`);
  return morceaux.length ? morceaux.join(" + ") : "aucune commission";
}

/** Numéro au format international « +237677123456 », ou null s'il ne peut pas être composé. */
export function telephoneInternational(brut: string, pays: string | null | undefined): string | null {
  const chiffres = numeroWhatsApp(brut, pays ?? null);
  return chiffres ? `+${chiffres}` : null;
}

export function nomPays(code: string): string {
  return paysDepart(code)?.nom ?? destinationDe(code)?.nom ?? code;
}

export function nomDestinationDemande(code: string): string {
  return destinationDe(code)?.nom ?? code;
}

/** Pays où une agence peut s'inscrire : ceux d'où partent nos voyageurs. */
export const PAYS_AGENCES = PAYS_DEPART.map((p) => ({ code: p.code, nom: p.nom, villes: p.villes }));
export const DESTINATIONS_BILLET = DESTINATIONS.map((d) => ({ code: d.code, nom: d.nom, ville: d.ville }));

/** Date « 12 décembre 2026 ». */
export function dateLongue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Les agences les plus proches du voyageur d'abord : même ville, puis même pays ; à égalité, celles qui
 * desservent sa destination (une agence sans liste de destinations les dessert toutes).
 */
export function agencesPour(agences: AgencePublique[], paysDepartCode: string | null, ville: string | null, dest: string | null): AgencePublique[] {
  const villeN = (ville ?? "").trim().toLowerCase();
  const score = (a: AgencePublique) =>
    (villeN && a.ville.trim().toLowerCase() === villeN ? 4 : 0) +
    (paysDepartCode && a.pays === paysDepartCode ? 2 : 0) +
    (dest && (a.destinations.length === 0 || a.destinations.includes(dest)) ? 1 : 0);
  return [...agences].sort((a, b) => score(b) - score(a) || a.nom.localeCompare(b.nom, "fr"));
}

/** Le message que le voyageur envoie à l'agence sur WhatsApp (la référence prouve qu'il vient de Smart TRAVEL). */
export function messageVersAgence(ref: string, d: { nom: string; departVille: string; destination: string; villeArrivee?: string; dateDepart?: string | null; dateRetour?: string | null; passagers: number; reduction?: number; visa?: "obtenu" | "pas-besoin" | "en-cours" | "pas-encore"; reservation?: boolean }): string {
  const arrivee = [d.villeArrivee, nomDestinationDemande(d.destination)].filter(Boolean).join(", ");
  const lignes = [
    `Bonjour, je viens de Smart TRAVEL (demande ${ref}).`,
    // Frank (18/11/2026) : sans visa accordé, on demande une réservation de vol pour le dossier, jamais un achat.
    d.reservation
      ? `Je n'ai pas encore mon visa : je souhaite une réservation de vol ${d.departVille} → ${arrivee} pour mon dossier de visa, sans acheter le billet.`
      : `Je souhaite un billet d'avion ${d.departVille} → ${arrivee}.`,
    d.visa === "obtenu" ? "Mon visa est déjà accordé." : d.visa === "pas-besoin" ? "Je n'ai pas besoin de visa pour ce pays." : "",
    d.dateDepart ? `Départ : ${dateLongue(d.dateDepart)}${d.dateRetour ? `, retour : ${dateLongue(d.dateRetour)}` : " (aller simple)"}.` : "Dates : à voir avec vous.",
    `Passagers : ${d.passagers}.`,
    `Nom : ${d.nom}.`,
    d.reduction && d.reduction > 0 ? `Réduction Smart TRAVEL : ${pourcent(d.reduction)} sur le prix du billet.` : "",
  ].filter(Boolean);
  return lignes.join("\n");
}

/** Le message que l'agence envoie au voyageur depuis son espace. */
export function messageVersVoyageur(agence: string, d: Pick<DemandeBillet, "reference" | "nom" | "departVille" | "destination" | "villeArrivee">): string {
  const prenom = d.nom.trim().split(/\s+/)[0] ?? "";
  const arrivee = [d.villeArrivee, nomDestinationDemande(d.destination)].filter(Boolean).join(", ");
  return `Bonjour ${prenom}, ici ${agence}, agence partenaire de Smart TRAVEL. Nous avons bien reçu votre demande ${d.reference} pour un billet ${d.departVille} → ${arrivee}. Voici nos propositions :`;
}

/** Lien vers la carte (recherche du nom et de l'adresse), sans clé ni compte. */
export function lienCarte(a: { nom: string; adresse?: string; ville: string; pays: string }): string {
  const q = [a.nom, a.adresse, a.ville, nomPays(a.pays)].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Le message de l'administrateur pour inviter une agence de l'annuaire à devenir partenaire. */
export function messageInvitation(nomAgence: string, c: { commissionPourcent: number; commissionFixe: number }): string {
  return [
    `Bonjour ${nomAgence}, ici Smart TRAVEL (travel.smartbookcm.com), la plateforme qui accompagne les Africains qui partent étudier, travailler ou voyager à l'étranger.`,
    "Nos voyageurs ont besoin de billets d'avion : nous vendons vos billets à nos voyageurs, avec une réduction réservée aux voyageurs Smart TRAVEL (vous choisissez son montant).",
    `En échange, Smart TRAVEL reçoit ${ecrireTaux(c.commissionPourcent, c.commissionFixe)} sur chaque billet vendu par ce chemin. Vous encaissez le billet vous-même. L'inscription est gratuite.`,
    "Pour devenir agence partenaire : https://travel.smartbookcm.com/agences",
  ].join("\n\n");
}

export function lienWhatsApp(numero: string, message: string): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

/** Message d'erreur simple pour une erreur venue de la base. */
export function messageAgences(erreur: unknown): string {
  const brut = erreur instanceof Error ? erreur.message : erreur && typeof erreur === "object" && "message" in erreur ? String((erreur as { message: unknown }).message) : "";
  if (/fetch|network|réseau|Failed to/i.test(brut)) return "Connexion impossible. Vérifiez votre réseau, puis réessayez.";
  if (/permission denied|JWT|not authenticated/i.test(brut)) return "Connectez-vous pour continuer.";
  if (brut && /[éèàùçêô]|^[A-ZÉ][a-zé]/.test(brut) && !/[A-Za-z_]+\(/.test(brut)) return brut;
  return "Une erreur est survenue. Réessayez.";
}
