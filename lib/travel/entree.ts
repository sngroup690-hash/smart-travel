// Entrée rapide du tunnel (demande de Frank, 16/11/2026) : nom + e-mail, et la personne est dans la plateforme.
// Le compte est créé par la fonction « entree-rapide » de la base (supabase/functions/entree-rapide) ; elle rend
// un jeton à usage unique que l'on échange ici contre une session. Un e-mail qui a déjà un compte n'est jamais
// ouvert sans preuve : on envoie alors un code à 6 chiffres par e-mail (ou la personne tape son mot de passe).

import { supabase, messageErreur } from "../supabase";
import { garderNumeroEnAttente } from "./contact";

export const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type Entree = { etat: "entre" } | { etat: "existe"; authenticator: boolean } | { etat: "erreur"; message: string };

/** Le nom tel qu'on le range : espaces réduits, 80 caractères au plus. */
export function nomSaisi(brut: string): string {
  return brut.replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Vrai si le nom contient au moins deux lettres. */
export function nomAccepte(brut: string): boolean {
  return nomSaisi(brut).replace(/[^\p{L}]/gu, "").length >= 2;
}

// Dernier e-mail entré sur ce téléphone : le bouton « Continuer avec … » évite de tout retaper (Frank, 18/11/2026).
const CLE_DERNIER_EMAIL = "tv-dernier-email";
export function dernierEmail(): string {
  try {
    const e = window.localStorage.getItem(CLE_DERNIER_EMAIL) ?? "";
    return EMAIL_VALIDE.test(e) ? e : "";
  } catch {
    return "";
  }
}
function retenirEmail(e: string) {
  try {
    window.localStorage.setItem(CLE_DERNIER_EMAIL, e);
  } catch {
    // navigation privée : rien à retenir
  }
}

/**
 * Appel de la fonction « entree-rapide » (13/12/2026) : depuis le déménagement de la base sur notre serveur, la fonction
 * répond parfois « 503 » sans rien dire quand elle se réveille après un moment sans visite ; l'écran affichait alors
 * « Une erreur est survenue ». On réessaie tout seul (jusqu'à 3 essais, 1,5 s puis 3 s d'attente) avant d'abandonner.
 */
async function appelEntree(url: string, cle: string, corps: object): Promise<Response> {
  let derniere: unknown = null;
  for (let essai = 0; essai < 3; essai++) {
    if (essai) await new Promise((ok) => setTimeout(ok, essai * 1500));
    try {
      const r = await fetch(`${url}/functions/v1/entree-rapide`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cle },
        body: JSON.stringify(corps),
      });
      if (r.status < 500 || essai === 2) return r;
      derniere = null;
    } catch (e) {
      derniere = e;
    }
  }
  throw derniere ?? new Error("network");
}

/** `telephone` : numéro WhatsApp déjà contrôlé (« +237677123456 »), rangé dans le compte dès sa création. */
export async function entrerAvecNomEtEmail(nomBrut: string, emailBrut: string, telephone = ""): Promise<Entree> {
  const nom = nomSaisi(nomBrut);
  const email = emailBrut.trim().toLowerCase();
  if (!nomAccepte(nom)) return { etat: "erreur", message: "Écrivez votre nom." };
  if (!EMAIL_VALIDE.test(email)) return { etat: "erreur", message: "Écrivez une adresse e-mail valide." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url) return { etat: "erreur", message: "Service indisponible pour le moment." };
  try {
    const r = await appelEntree(url, cle, { site: "travel", nom, email });
    const d = (await r.json().catch(() => ({}))) as { jeton?: string; existe?: boolean; authenticator?: boolean; erreur?: string };
    if (d.existe) return { etat: "existe", authenticator: d.authenticator === true };
    if (!r.ok || !d.jeton) return { etat: "erreur", message: d.erreur || "Une erreur est survenue. Réessayez." };
    const base = await supabase();
    garderNumeroEnAttente(telephone);
    const { error } = await base.auth.verifyOtp({ token_hash: d.jeton, type: "magiclink" });
    if (error) throw error;
    // Le numéro est aussi rangé dans le compte, pour les prochaines visites et les autres téléphones.
    if (telephone) await base.auth.updateUser({ data: { telephone } }).catch(() => undefined);
    retenirEmail(email);
    return { etat: "entre" };
  } catch (e) {
    return { etat: "erreur", message: messageErreur(e) };
  }
}

// ─── Inscription par le numéro seul (Frank, 01/12/2026) ───────────────────────────────────────────────────────
// « Beaucoup ne savent pas ce qu'est une adresse e-mail » : le nom + le numéro WhatsApp créent le compte. La base
// lui donne une adresse technique tirée du numéro (jamais montrée, jamais utilisée pour écrire) et le drapeau
// user_metadata.groupe = "attente" : l'espace s'active en rejoignant le groupe WhatsApp (comme l'atelier Smart Gain).

export const DOMAINE_TECHNIQUE = "@tel.smartbookcm.com";

/** L'adresse à montrer : rien pour une adresse technique tirée du numéro. */
export function emailAffiche(email: string | null | undefined): string {
  const e = (email ?? "").trim();
  return e.toLowerCase().endsWith(DOMAINE_TECHNIQUE) ? "" : e;
}

/** Vrai si le compte attend encore d'être activé par le groupe WhatsApp. */
export function groupeEnAttente(meta: Record<string, unknown> | undefined | null): boolean {
  return meta?.groupe === "attente";
}

export type EntreeNumero =
  | { etat: "entre"; nouveau: boolean }
  | { etat: "email" } // numéro lié à un compte protégé : entrer avec l'e-mail
  | { etat: "inconnu"; message: string }
  | { etat: "erreur"; message: string };

const CLE_DERNIER_NUMERO = "tv-dernier-numero";
export function dernierNumero(): string {
  try {
    const n = window.localStorage.getItem(CLE_DERNIER_NUMERO) ?? "";
    return /^\+\d{8,15}$/.test(n) ? n : "";
  } catch {
    return "";
  }
}
function retenirNumero(n: string) {
  try {
    window.localStorage.setItem(CLE_DERNIER_NUMERO, n);
  } catch {
    // navigation privée : rien à retenir
  }
}

/**
 * Nom + numéro (« +237677123456 ») : crée le compte, ou rouvre celui de ce numéro. Sans nom : retour seulement
 * (la personne a déjà un compte).
 */
export async function entrerAvecNumero(telephone: string, nomBrut = ""): Promise<EntreeNumero> {
  const nom = nomSaisi(nomBrut);
  const retour = !nom;
  if (!retour && !nomAccepte(nom)) return { etat: "erreur", message: "Écrivez votre nom." };
  if (!/^\+\d{8,15}$/.test(telephone)) return { etat: "erreur", message: "Écrivez votre numéro WhatsApp en entier." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url) return { etat: "erreur", message: "Service indisponible pour le moment." };
  try {
    const r = await appelEntree(url, cle, retour ? { site: "travel", mode: "retour", telephone } : { site: "travel", nom, telephone });
    const d = (await r.json().catch(() => ({}))) as { jeton?: string; existe?: boolean; inconnu?: boolean; nouveau?: boolean; erreur?: string };
    if (d.existe) return { etat: "email" };
    if (d.inconnu) return { etat: "inconnu", message: d.erreur || "Aucun compte avec ce numéro." };
    if (!r.ok || !d.jeton) return { etat: "erreur", message: d.erreur || "Une erreur est survenue. Réessayez." };
    const base = await supabase();
    garderNumeroEnAttente(telephone);
    const { error } = await base.auth.verifyOtp({ token_hash: d.jeton, type: "magiclink" });
    if (error) throw error;
    retenirNumero(telephone);
    return { etat: "entre", nouveau: d.nouveau === true };
  } catch (e) {
    return { etat: "erreur", message: messageErreur(e) };
  }
}

/** L'espace est activé : la personne a touché « Rejoindre le groupe WhatsApp » (comme l'atelier Smart Gain). */
export async function activerEspace(): Promise<void> {
  const base = await supabase();
  await base.auth.updateUser({ data: { groupe: new Date().toISOString() } });
}

/**
 * Retour sans mot de passe ni code (Frank, 18/11/2026) : l'e-mail seul ouvre le compte. Seuls les comptes
 * d'administrateur et d'équipe répondent « existe » (code par e-mail), la base en décide (entree_rapide_retour).
 */
export async function entrerAvecEmail(emailBrut: string, code = ""): Promise<Entree> {
  const email = emailBrut.trim().toLowerCase();
  if (!EMAIL_VALIDE.test(email)) return { etat: "erreur", message: "Écrivez une adresse e-mail valide." };
  const chiffres = code.replace(/\D/g, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url) return { etat: "erreur", message: "Service indisponible pour le moment." };
  try {
    const r = await appelEntree(url, cle, chiffres ? { site: "travel", mode: "authenticator", email, code: chiffres } : { site: "travel", mode: "retour", email });
    const d = (await r.json().catch(() => ({}))) as { jeton?: string; existe?: boolean; authenticator?: boolean; erreur?: string };
    if (d.existe) return { etat: "existe", authenticator: d.authenticator === true };
    if (!r.ok || !d.jeton) return { etat: "erreur", message: d.erreur || "Une erreur est survenue. Réessayez." };
    const base = await supabase();
    const { error } = await base.auth.verifyOtp({ token_hash: d.jeton, type: "magiclink" });
    if (error) throw error;
    retenirEmail(email);
    return { etat: "entre" };
  } catch (e) {
    return { etat: "erreur", message: messageErreur(e) };
  }
}

/** Compte existant : envoie un code à 6 chiffres par e-mail (jamais de nouveau compte ici). */
export async function envoyerCode(emailBrut: string): Promise<string | null> {
  try {
    const base = await supabase();
    const { error } = await base.auth.signInWithOtp({ email: emailBrut.trim().toLowerCase(), options: { shouldCreateUser: false } });
    if (error) throw error;
    return null;
  } catch (e) {
    return messageErreur(e);
  }
}

/** Compte existant : vérifie le code reçu par e-mail et ouvre la session. */
export async function verifierCode(emailBrut: string, code: string): Promise<string | null> {
  try {
    const base = await supabase();
    const { error } = await base.auth.verifyOtp({ email: emailBrut.trim().toLowerCase(), token: code.replace(/\D/g, ""), type: "email" });
    if (error) throw error;
    return null;
  } catch (e) {
    const texte = messageErreur(e);
    return texte === "Une erreur est survenue. Réessayez." ? "Code incorrect ou expiré. Demandez un nouveau code." : texte;
  }
}
