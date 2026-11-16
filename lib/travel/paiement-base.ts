// Lecture en base de l'offre et de la situation de la personne (clé publique seulement).
// Les règles sont dans la base : voir supabase/migrations/007_tv_formules_paiement_fiche.sql.

import { supabase } from "@/lib/supabase";
import { versAbonnement, versOffre, type MonAbonnement, type Offre } from "./paiement";

/** Les formules en vente et ce qui reste gratuit. Lisible sans compte. */
export async function lireOffre(): Promise<Offre> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_offre");
  if (error) throw error;
  return versOffre(data);
}

/** Où en est la personne connectée : essai, formule, dates de fin. */
export async function lireMonAbonnement(): Promise<MonAbonnement | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_mon_abonnement");
  if (error) throw error;
  return versAbonnement(data);
}

/** Le jeton de connexion du moment : c'est lui qui dit au relais QUI paie. */
export async function jetonDeConnexion(): Promise<string | null> {
  const base = await supabase();
  const { data } = await base.auth.getSession();
  return data.session?.access_token ?? null;
}
