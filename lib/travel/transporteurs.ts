// Compagnies de transport partenaires : prospection (admin), espace de la compagnie (lien secret), réservations.
// Toutes les règles (commission, réduction minimale, droits) sont vérifiées dans la base (migration 027).

import { supabase } from "@/lib/supabase";
import { nomPays } from "./continents";

export const SITE = "https://travel.smartbookcm.com";

export type StatutProspection = "a_contacter" | "contacte" | "interesse" | "partenaire" | "refus";
export const STATUTS: { code: StatutProspection; nom: string }[] = [
  { code: "a_contacter", nom: "À contacter" },
  { code: "contacte", nom: "Contactée" },
  { code: "interesse", nom: "Intéressée" },
  { code: "partenaire", nom: "Partenaire" },
  { code: "refus", nom: "Refus" },
];

export type Prospect = {
  id: string;
  pays: string;
  nom: string;
  mode: string;
  telephone: string | null;
  whatsapp: string | null;
  site: string | null;
  partenaire: boolean;
  reduction_fcfa: number;
  lignes: number;
  sans_tarif: number;
  statut: StatutProspection;
  note: string | null;
  contact_nom: string | null;
  contact_telephone: string | null;
  contacte_le: string | null;
  a_un_lien: boolean;
  reservations: number;
  commission_due: number;
};

export type Conditions = { commission_fcfa: number; reduction_minimum_fcfa: number; versement: string; partenaires: number };

export type Reservation = {
  id: string;
  reference: string;
  nom: string;
  telephone: string;
  de: string;
  vers: string;
  date_voyage: string | null;
  passagers: number;
  reduction_fcfa: number;
  commission_fcfa: number;
  statut: "nouvelle" | "confirmee" | "voyage_fait" | "annulee";
  commission_payee_le: string | null;
  cree_le: string;
};

export type EspaceTransporteur = {
  operateur: { id: string; pays: string; nom: string; mode: string; telephone: string | null; whatsapp: string | null; site: string | null; partenaire: boolean; reduction_fcfa: number };
  conditions: Conditions;
  lignes: { id: string; de: string; vers: string; duree: string | null; horaires: string | null; tarif_min: number | null; tarif_max: number | null; devise: string | null; tarif_texte: string | null; tarif_date: string | null }[];
  reservations: Reservation[];
  totaux: { reservations: number; voyages_faits: number; commission_due: number; commission_payee: number };
};

async function rpc<T>(fonction: string, parametres?: Record<string, unknown>): Promise<T> {
  const b = await supabase();
  const { data, error } = await b.rpc(fonction, parametres);
  if (error) throw new Error(error.message);
  return data as T;
}

export const fcfa = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n)} F`;

// ---------------------------------------------------------------- Public
export const lireConditions = () => rpc<Conditions>("tv_transport_conditions");
export const reserver = (p: Record<string, unknown>) => rpc<{ reference: string; reduction_fcfa: number; telephone: string | null; whatsapp: string | null; nom: string }>("tv_transport_reserver", { p });
export const candidater = (p: Record<string, unknown>) => rpc<{ ok: boolean }>("tv_transporteur_candidater", { p });

// ---------------------------------------------------------------- Espace de la compagnie
export const lireEspace = (jeton: string) => rpc<EspaceTransporteur>("tv_transporteur_espace", { p_jeton: jeton });
export const enregistrerInfos = (jeton: string, p: Record<string, unknown>) => rpc<void>("tv_transporteur_infos", { p_jeton: jeton, p });
export const enregistrerLigne = (jeton: string, ligne: string | null, p: Record<string, unknown>) => rpc<string>("tv_transporteur_ligne", { p_jeton: jeton, p_ligne: ligne, p });
export const changerReservation = (jeton: string, id: string, statut: string) => rpc<void>("tv_transporteur_reservation", { p_jeton: jeton, p_id: id, p_statut: statut });

// ---------------------------------------------------------------- Admin
export const lireProspection = () => rpc<Prospect[]>("tv_admin_transport_prospection");
export const changerStatut = (op: string, statut: StatutProspection, note?: string) => rpc<void>("tv_admin_transport_statut", { p_op: op, p_statut: statut, p_note: note ?? null });
export const creerLien = (op: string) => rpc<string>("tv_admin_transport_lien", { p_op: op });
export const commissionPayee = (op: string) => rpc<number>("tv_admin_transport_commission_payee", { p_op: op });

/** Le message de prospection, écrit comme Frank (sobre, sans émoji ni point d'exclamation). */
export function messageProspection(p: Pick<Prospect, "nom" | "pays" | "sans_tarif" | "lignes" | "contact_nom">, c: Pick<Conditions, "commission_fcfa">, lien: string | null): string {
  const bonjour = p.contact_nom ? `Bonjour ${p.contact_nom},` : `Bonjour,`;
  const constat =
    p.lignes === 0
      ? `${p.nom} est déjà sur notre page « Voyager dans le pays » (${nomPays(p.pays)}), mais vos trajets et vos tarifs n'y sont pas encore.`
      : p.sans_tarif > 0
        ? `${p.nom} est déjà sur notre page « Voyager dans le pays » (${nomPays(p.pays)}), mais vos tarifs n'y sont pas affichés : les voyageurs doivent vous appeler pour connaître le prix.`
        : `${p.nom} est déjà sur notre page « Voyager dans le pays » (${nomPays(p.pays)}). Les tarifs que nous affichons viennent d'Internet et ont pu changer.`;
  return [
    bonjour,
    "",
    "Je suis Frank Simo, de Smart TRAVEL (travel.smartbookcm.com). Nous aidons chaque jour des voyageurs d'Afrique francophone à trouver comment aller d'une ville à l'autre.",
    "",
    constat,
    "",
    "Je vous propose un accès gratuit à votre espace Smart TRAVEL : vous y mettez vous-même vos tarifs et vos horaires, à tout moment. Les voyageurs vous appellent et réservent directement chez vous.",
    "",
    `En échange : ${fcfa(c.commission_fcfa)} de commission par passager réservé par Smart TRAVEL (payée chaque semaine par Mobile Money), et une petite réduction de votre choix pour nos voyageurs, par exemple 500 F. Vous ne payez rien tant qu'aucun voyageur ne vient par nous.`,
    "",
    lien ? `Votre espace (lien personnel, à garder pour vous) : ${lien}` : `Tout est expliqué ici : ${SITE}/transporteurs`,
    "",
    "Frank Simo",
  ].join("\n");
}
