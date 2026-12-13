// Tableau de bord des administrateurs : appels à la base (fonctions tv_admin_*, clé publique + compte connecté).
// Chaque fonction vérifie elle-même, dans la base, que le compte est administrateur.

import { supabase } from "@/lib/supabase";
import type { Contenu, FicheClient, FiltresClients, ListeClients, ListeOffres, ListeSavoir, Reglage, ReglagesEtFormules, Vue } from "./admin";
import type { FiltresPaiements, ListePaiements } from "./paiements-admin";

type Champs = Record<string, unknown>;

async function appeler<T>(fonction: string, parametres?: Champs): Promise<T> {
  const base = await supabase();
  // 13/12/2026 : jamais d'attente sans fin (la Vue d'ensemble restait sur des cases vides) : au bout de 30 s, un message et « Réessayer ».
  const { data, error } = await base.rpc(fonction, parametres).abortSignal(AbortSignal.timeout(30_000));
  if (error) throw /abort|timeout/i.test(`${error.message} ${(error as { name?: string }).name ?? ""}`) ? new Error("La base met trop de temps à répondre. Réessayez dans un instant.") : error;
  return data as T;
}

export async function estAdmin(): Promise<boolean> {
  return (await appeler<boolean>("tv_est_admin")) === true;
}

export async function seConnecter(email: string, motDePasse: string): Promise<void> {
  const base = await supabase();
  const { error } = await base.auth.signInWithPassword({ email, password: motDePasse });
  if (error) throw error;
}

export const lireVue = () => appeler<Vue>("tv_admin_vue");

export function lireClients(f: FiltresClients, limite: number, decalage: number) {
  return appeler<ListeClients>("tv_admin_clients", {
    p_recherche: f.recherche,
    p_depart: f.depart,
    p_destination: f.destination,
    p_projet: f.projet,
    p_acces: f.acces,
    p_sans_tel: f.sansTel,
    p_limite: limite,
    p_decalage: decalage,
  });
}

/** Toutes les personnes qui passent les filtres, page après page (pour l'export). */
export async function lireTousLesClients(f: FiltresClients): Promise<ListeClients["lignes"]> {
  const tout: ListeClients["lignes"] = [];
  for (let decalage = 0; decalage < 100000; decalage += 500) {
    const page = await lireClients(f, 500, decalage);
    tout.push(...(page.lignes ?? []));
    if ((page.lignes ?? []).length < 500 || tout.length >= page.total) break;
  }
  return tout;
}

export const lireClient = (id: string) => appeler<FicheClient>("tv_admin_client", { p_user: id });

export const noterRelance = (id: string, message: string) => appeler<{ id: string; cree_le: string }>("tv_admin_relance_noter", { p_user: id, p_message: message });

export const lireReglages = () => appeler<ReglagesEtFormules>("tv_admin_reglages");

export const modifierReglage = (cle: string, valeur: unknown) => appeler<Reglage>("tv_admin_reglage_modifier", { p_cle: cle, p_valeur: valeur });

export const modifierFormule = (code: string, champs: Champs) => appeler<Champs>("tv_admin_formule_modifier", { p_code: code, p_champs: champs });

export const lireContenu = () => appeler<Contenu>("tv_admin_contenu");

export const lireParcours = (id: string) => appeler<Champs>("tv_admin_parcours", { p_id: id });

export function lireOffres(f: { recherche: string; destination: string; etat: string }, limite: number, decalage: number) {
  return appeler<ListeOffres>("tv_admin_offres", { p_recherche: f.recherche, p_destination: f.destination, p_etat: f.etat, p_limite: limite, p_decalage: decalage });
}

export const retirerOffre = (id: string, retirer: boolean) => appeler<{ id: string; retiree: boolean }>("tv_admin_offre_retirer", { p_id: id, p_retirer: retirer });

export function lireSavoir(f: { recherche: string; type: string; destination: string; etat: string }, limite: number, decalage: number) {
  return appeler<ListeSavoir>("tv_admin_savoir", { p_recherche: f.recherche, p_type: f.type, p_destination: f.destination, p_etat: f.etat, p_limite: limite, p_decalage: decalage });
}

export const modifierPhrase = (id: string, phrase: string) => appeler<{ id: string; texte: string; publie: boolean; change: boolean }>("tv_admin_savoir_modifier", { p_id: id, p_texte: phrase });

export const retirerPhrase = (id: string, retirer: boolean) => appeler<{ id: string; publie: boolean }>("tv_admin_savoir_retirer", { p_id: id, p_retirer: retirer });

/** Paiements (Admin → Paiements, migration 035) : une page, avec les compteurs des onglets et les totaux. */
export function lirePaiements(f: FiltresPaiements, limite: number, decalage: number) {
  return appeler<ListePaiements>("tv_admin_paiements", {
    p_etat: f.etat,
    p_recherche: f.recherche,
    p_du: f.du || null,
    p_au: f.au || null,
    p_operateur: f.operateur,
    p_limite: limite,
    p_decalage: decalage,
  });
}

/** Tous les paiements qui passent les filtres (pour l'export). */
export async function lireTousLesPaiements(f: FiltresPaiements): Promise<ListePaiements["lignes"]> {
  const tout: ListePaiements["lignes"] = [];
  for (let decalage = 0; decalage < 100000; decalage += 500) {
    const page = await lirePaiements(f, 500, decalage);
    tout.push(...(page.lignes ?? []));
    if ((page.lignes ?? []).length < 500 || tout.length >= page.total) break;
  }
  return tout;
}

/** Donne l'accès sans paiement au compte de cet e-mail (niveau 1 = Essentiel, 2 = Complet). */
export const donnerAcces = (email: string, niveau: number, jours: number) =>
  appeler<{ formule: string; niveau: number; jours: number; fin: string | null; complet_fin: string | null; profil: boolean }>("tv_admin_acces_donner", { p_email: email, p_niveau: niveau, p_jours: jours });

// Guides PDF (Admin → Guides) : champs remplis par l'admin, par guide et pour toutes les pages (« _commun »).
export const lireGuidesAdmin = () => appeler<Record<string, Record<string, unknown>>>("tv_admin_guides");
export const modifierGuideAdmin = (slug: string, donnees: Record<string, unknown>) =>
  appeler<Record<string, unknown>>("tv_admin_guide_modifier", { p_slug: slug, p_donnees: donnees });

// Ventes des guides PDF (achats sur Smart TRAVEL) et PDF du coffre privé « travel-guides » (dépôt par l'admin).
export type VenteGuide = { id: string; slug: string; titre: string; email: string; nom: string; telephone: string | null; operateur: string | null;
  montant_fcfa: number; statut: "en_cours" | "reussi" | "echoue"; cree_le: string; paye_le: string | null; email_envoye_le: string | null };
export const lireVentesGuides = () => appeler<{ ventes: VenteGuide[]; total_fcfa: number; nombre: number }>("tv_admin_guides_ventes");
const COFFRE_GUIDES = "travel-guides";
export async function listerPdfGuide(slug: string) {
  const base = await supabase();
  const { data, error } = await base.storage.from(COFFRE_GUIDES).list(slug, { limit: 50, sortBy: { column: "name", order: "asc" } });
  if (error) throw error;
  return (data ?? []).filter((f) => f.id && /\.pdf$/i.test(f.name)).map((f) => ({ nom: f.name, taille: Number(f.metadata?.size) || 0 }));
}
export async function deposerPdfGuide(slug: string, fichier: File) {
  const base = await supabase();
  const nom = fichier.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").slice(-120) || "guide.pdf";
  const { error } = await base.storage.from(COFFRE_GUIDES).upload(`${slug}/${nom}`, fichier, { contentType: "application/pdf", upsert: true });
  if (error) throw error;
}
export async function retirerPdfGuide(slug: string, nom: string) {
  const base = await supabase();
  const { error } = await base.storage.from(COFFRE_GUIDES).remove([`${slug}/${nom}`]);
  if (error) throw error;
}
