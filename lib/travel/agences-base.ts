// Agences partenaires : appels à la base (fonctions tv_agence*, tv_billet_demander, tv_admin_agence*).
// Clé publique + compte connecté ; chaque fonction revérifie les droits dans la base.

import { supabase } from "@/lib/supabase";
import {
  lireAgenceAnnuaire,
  lireAgencePublique,
  lireConditions,
  lireDemande,
  lireFicheAgence,
  lireMonEspace,
  lireTotaux,
  type AgenceAnnuaire,
  type AgencePublique,
  type Conditions,
  type DemandeBillet,
  type FicheAgence,
  type MonEspace,
  type StatutAgence,
  type StatutDemande,
  type Totaux,
} from "./agences";

async function appeler<T = unknown>(fonction: string, parametres?: Record<string, unknown>): Promise<T> {
  const base = await supabase();
  const { data, error } = await base.rpc(fonction, parametres);
  if (error) throw error;
  return data as T;
}

export async function lireConditionsAgences(): Promise<Conditions> {
  return lireConditions(await appeler("tv_agences_conditions"));
}

export async function lireAgencesPubliques(): Promise<AgencePublique[]> {
  const brut = await appeler<unknown[]>("tv_agences_publiques");
  return (Array.isArray(brut) ? brut : []).map(lireAgencePublique).filter((a): a is AgencePublique => a !== null);
}

/** Agences trouvées sur des pages publiques, pas encore partenaires (sans numéro). */
export async function lireAnnuaire(): Promise<AgenceAnnuaire[]> {
  const brut = await appeler<unknown[]>("tv_agences_annuaire");
  return (Array.isArray(brut) ? brut : []).map(lireAgenceAnnuaire).filter((a): a is AgenceAnnuaire => a !== null);
}

export type InscriptionAgence = {
  nom: string;
  pays: string;
  ville: string;
  quartier: string;
  responsable: string;
  telephone: string;
  rccm: string;
  licence: string;
  iata: boolean;
  compagnies: string;
  destinations: string[];
  site: string;
  message: string;
  /** Réduction accordée aux voyageurs Smart TRAVEL, en % (texte saisi, « 2,5 » accepté). */
  reduction: string;
  accepte: boolean;
};

export async function inscrireAgence(fiche: InscriptionAgence): Promise<{ id: string; nom: string; statut: string; email: string }> {
  return appeler("tv_agence_inscrire", { p: fiche });
}

export type NouvelleDemande = {
  agence: string | null;
  nom: string;
  telephone: string;
  email: string;
  depart_pays: string | null;
  depart_ville: string;
  destination: string;
  ville_arrivee: string;
  date_depart: string;
  date_retour: string;
  passagers: number;
  message: string;
};

export async function demanderBillet(d: NouvelleDemande): Promise<{ reference: string; agence: { nom: string; ville: string; telephone: string } | null }> {
  return appeler("tv_billet_demander", { p: d });
}

export async function lireMonEspaceAgence(): Promise<MonEspace> {
  return lireMonEspace(await appeler("tv_agence_mon_espace"));
}

export async function majDemande(id: string, statut: StatutDemande, prix: number | null, note: string): Promise<DemandeBillet | null> {
  return lireDemande(await appeler("tv_agence_demande_maj", { p_id: id, p_statut: statut, p_prix: prix, p_note: note || null }));
}

// ---------------------------------------------------------------- Administration

export type Reglage = { cle: string; valeur: unknown; note: string };
export type VueAdminAgences = { agences: FicheAgence[]; demandes: DemandeBillet[]; totaux: Totaux; reglages: Reglage[] };

export async function lireAdminAgences(): Promise<VueAdminAgences> {
  const o = (await appeler<Record<string, unknown>>("tv_admin_agences")) ?? {};
  const liste = (v: unknown) => (Array.isArray(v) ? v : []);
  return {
    agences: liste(o.agences).map(lireFicheAgence).filter((a): a is FicheAgence => a !== null),
    demandes: liste(o.demandes).map(lireDemande).filter((d): d is DemandeBillet => d !== null),
    totaux: lireTotaux(o.totaux),
    reglages: liste(o.reglages).filter((g): g is Reglage => !!g && typeof g === "object" && typeof (g as Reglage).cle === "string"),
  };
}

export const changerStatutAgence = (id: string, statut: StatutAgence, motif: string) => appeler("tv_admin_agence_statut", { p_id: id, p_statut: statut, p_motif: motif || null });
export const changerConditionsAgence = (id: string, pourcentage: number, fixe: number, reduction: number) =>
  appeler("tv_admin_agence_conditions", { p_id: id, p_pourcent: pourcentage, p_fixe: fixe, p_reduction: reduction });
export const attribuerDemande = (id: string, agence: string | null) => appeler("tv_admin_demande_attribuer", { p_id: id, p_agence: agence });
export const noterCommissionPayee = (id: string, payee: boolean, note: string) => appeler("tv_admin_commission_payee", { p_id: id, p_payee: payee, p_note: note || null });
export const modifierReglageAgences = (cle: string, valeur: unknown) => appeler("tv_admin_reglage_modifier", { p_cle: cle, p_valeur: valeur });
