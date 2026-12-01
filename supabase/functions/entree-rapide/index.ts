// Entrée rapide des tunnels Smart TRAVEL, Smart Foods et Smart Voice (base Smart Book rzaepmvnkzmrhgdesssv).
// Smart Voice ajouté le 22/11/2026 (Frank : « le mail seul doit suffire », comme sur Smart Foods).
//
// 01/12/2026 (Frank) : sur Smart TRAVEL et Smart Foods, le NOM + le NUMÉRO WhatsApp suffisent (« beaucoup ne savent
// pas ce qu'est une adresse e-mail »). Sans e-mail, le compte reçoit une adresse technique tirée du numéro
// (<chiffres>@tel.smartbookcm.com, jamais utilisée pour écrire) et le drapeau user_metadata.groupe = "attente" :
// le site montre alors « ton espace n'est pas encore activé : rejoins le groupe WhatsApp ». Un numéro déjà inscrit
// rouvre SON compte, seulement si c'est un compte né de l'inscription rapide Travel/Foods
// (entree_rapide_email_du_telephone, migration smart-travel 036) ; sinon la personne entre avec son e-mail.
// Smart Voice et les appels avec e-mail marchent exactement comme avant.
// Demande de Frank (16/11/2026) : sur le téléphone, la personne donne son nom et son e-mail, valide, et elle
// est dans la plateforme. Le compte est créé tout seul (même compte pour tous les Smart), sans mot de passe
// à choisir et sans e-mail à ouvrir. La fonction rend un jeton à usage unique que le navigateur échange
// contre une session (verifyOtp, type « magiclink »).
//
// Sécurité :
// - un e-mail qui a DÉJÀ un compte n'est jamais ouvert ici (sinon n'importe qui entrerait dans le compte
//   d'un autre en tapant son e-mail) : la réponse est « existe » et l'écran demande le mot de passe ou un code ;
// - un e-mail d'administrateur ou de collaborateur (même sans compte) passe par la connexion normale ;
// - frein : 30 comptes par heure depuis un même réseau, 600 par heure en tout.
//
// Retour sans mot de passe ni code (Frank, 18/11/2026) : la personne retape son e-mail et elle est dedans,
// SEULEMENT si la base l'accepte (entree_rapide_retour : compte né de l'inscription rapide, jamais rien payé,
// aucun droit d'équipe, voir smart-recettes-africaines/supabase/migrations/023_sr_entree_sans_friction.sql).
// Sinon la réponse reste « existe » et l'écran demande le code par e-mail.
//
// Le même fichier est gardé dans les deux dépôts (smart-travel et smart-recettes-africaines).

import { createClient } from "jsr:@supabase/supabase-js@2";

const SITES: Record<string, { source: string; nomSite: string }> = {
  travel: { source: "smarttravel", nomSite: "Smart TRAVEL" },
  foods: { source: "smartfoods", nomSite: "Smart Foods" },
  voice: { source: "smartvoice", nomSite: "Smart Voice" },
};

// Sites où le numéro seul suffit (sans e-mail).
const PAR_TELEPHONE = new Set(["travel", "foods"]);
const DOMAINE_TECHNIQUE = "tel.smartbookcm.com";

const ORIGINES = [
  /^https:\/\/(travel|foods|recettes|voice|www)\.smartbookcm\.com$/,
  /^https:\/\/smart-travel(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/smart-recettes-africaines(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/smart-voice(-[a-z0-9-]+)?\.vercel\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/,
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAR_RESEAU_HEURE = 30;
const EN_TOUT_HEURE = 600;

function entetes(origine: string | null): Record<string, string> {
  const ok = origine && ORIGINES.some((r) => r.test(origine));
  return {
    "Access-Control-Allow-Origin": ok ? origine! : "https://travel.smartbookcm.com",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    Vary: "Origin",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function reponse(corps: unknown, statut: number, origine: string | null) {
  return new Response(JSON.stringify(corps), { status: statut, headers: entetes(origine) });
}

async function empreinte(texte: string): Promise<string> {
  const octets = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`entree-rapide:${texte}`));
  return Array.from(new Uint8Array(octets).slice(0, 12), (o) => o.toString(16).padStart(2, "0")).join("");
}

function nomPropre(brut: unknown): string {
  return String(brut ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

function telephonePropre(brut: unknown): string {
  const chiffres = String(brut ?? "").replace(/\D/g, "");
  return chiffres.length >= 8 && chiffres.length <= 15 ? `+${chiffres}` : "";
}

// Code à 6 chiffres d'une application Authenticator (TOTP, 30 s, SHA-1), calculé à partir de la clé du compte.
function base32(texte: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of texte.replace(/=+$/, "").toUpperCase()) {
    const v = alphabet.indexOf(c);
    if (v >= 0) bits += v.toString(2).padStart(5, "0");
  }
  const octets = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < octets.length; i++) octets[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return octets;
}

async function codeAuthenticator(cle: string, pas: number): Promise<string> {
  const k = await crypto.subtle.importKey("raw", base32(cle), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const compteur = new ArrayBuffer(8);
  new DataView(compteur).setBigUint64(0, BigInt(pas));
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, compteur));
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

async function authenticatorValide(cles: string[], code: string): Promise<boolean> {
  const pas = Math.floor(Date.now() / 30_000);
  for (const cle of cles) {
    for (const d of [-1, 0, 1]) if ((await codeAuthenticator(cle, pas + d)) === code) return true;
  }
  return false;
}

function motDePasseAuHasard(): string {
  const octets = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...octets)).replace(/[^A-Za-z0-9]/g, "").slice(0, 28) + "7a";
}

Deno.serve(async (req) => {
  const origine = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: entetes(origine) });
  if (req.method !== "POST") return reponse({ erreur: "Méthode refusée." }, 405, origine);
  if (origine && !ORIGINES.some((r) => r.test(origine))) return reponse({ erreur: "Site non autorisé." }, 403, origine);

  let corps: Record<string, unknown>;
  try {
    corps = await req.json();
  } catch {
    return reponse({ erreur: "Demande illisible." }, 400, origine);
  }

  const site = SITES[String(corps.site ?? "")];
  if (!site) return reponse({ erreur: "Site inconnu." }, 400, origine);
  const nom = nomPropre(corps.nom);
  let email = String(corps.email ?? "").trim().toLowerCase().slice(0, 200);
  const retour = corps.mode === "retour";
  if (!retour && corps.mode !== "authenticator" && nom.replace(/[^\p{L}]/gu, "").length < 2) return reponse({ erreur: "Écrivez votre nom." }, 400, origine);
  // Sans e-mail (Travel, Foods) : le numéro WhatsApp suffit.
  const parTelephone = !email && corps.mode !== "authenticator" && PAR_TELEPHONE.has(String(corps.site));
  const telephoneSaisi = telephonePropre(corps.telephone);
  if (parTelephone && !telephoneSaisi) return reponse({ erreur: "Écrivez votre numéro WhatsApp en entier." }, 400, origine);
  if (!parTelephone && !EMAIL.test(email)) return reponse({ erreur: "Écrivez une adresse e-mail valide." }, 400, origine);

  const url = Deno.env.get("SUPABASE_URL")!;
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const base = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });

  // Numéro déjà inscrit : on retrouve l'adresse de son compte (comptes de l'inscription rapide Travel/Foods seulement).
  let numeroConnu = false;
  if (parTelephone) {
    const { data: trouve, error: refusNumero } = await base.rpc("entree_rapide_email_du_telephone", { p_tel: telephoneSaisi });
    if (refusNumero) return reponse({ erreur: "Service indisponible, réessayez dans un instant." }, 503, origine);
    numeroConnu = typeof trouve === "string" && trouve.length > 0;
    email = numeroConnu ? String(trouve).toLowerCase() : `${telephoneSaisi.slice(1)}@${DOMAINE_TECHNIQUE}`;
    if (retour && !numeroConnu) return reponse({ inconnu: true, erreur: "Aucun compte avec ce numéro. Inscrivez-vous avec votre nom et votre numéro." }, 200, origine);
  }

  // Administrateurs et collaborateurs : jamais d'entrée sans mot de passe.
  const { data: protege, error: refusProtege } = await base.rpc("entree_rapide_protege", { p_email: email });
  if (refusProtege) return reponse({ erreur: "Service indisponible, réessayez dans un instant." }, 503, origine);
  if (protege === true) return reponse(parTelephone ? { existe: true, parTelephone: true } : { existe: true }, 200, origine);

  // Frein : comptes créés depuis ce réseau et en tout dans la dernière heure.
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "inconnu";
  const reseau = await empreinte(ip);
  const depuis = new Date(Date.now() - 3_600_000).toISOString();
  const [parReseau, enTout] = await Promise.all([
    base.from("entree_rapide_journal").select("id", { count: "exact", head: true }).eq("reseau", reseau).gte("cree_le", depuis),
    base.from("entree_rapide_journal").select("id", { count: "exact", head: true }).gte("cree_le", depuis),
  ]);
  // Ouvre un compte existant avec l'e-mail seul, si la base l'accepte ; sinon « existe » (code par e-mail).
  const ouvrirExistant = async () => {
    const { data: uid, error } = await base.rpc("entree_rapide_retour", { p_email: email });
    if (error || !uid) {
      // Compte protégé ou avec Authenticator : l'écran demande le code de l'application, sinon le mot de passe.
      // Jamais l'adresse retrouvée par le numéro dans la réponse : la personne entrera avec son e-mail.
      if (parTelephone) return reponse({ existe: true, parTelephone: true }, 200, origine);
      const { data: cles } = await base.rpc("entree_rapide_authenticator", { p_email: email });
      return reponse({ existe: true, authenticator: Array.isArray(cles) && cles.length > 0 }, 200, origine);
    }
    const { data: lienRetour, error: refusRetour } = await base.auth.admin.generateLink({ type: "magiclink", email });
    const jetonRetour = lienRetour?.properties?.hashed_token;
    if (refusRetour || !jetonRetour) return reponse(parTelephone ? { existe: true, parTelephone: true } : { existe: true }, 200, origine);
    await base.from("entree_rapide_journal").insert({ site: `${String(corps.site)}-retour`, reseau, user_id: uid });
    return reponse({ ok: true, jeton: jetonRetour, retour: true }, 200, origine);
  };

  if ((parReseau.count ?? 0) >= PAR_RESEAU_HEURE || (enTout.count ?? 0) >= EN_TOUT_HEURE) {
    return reponse({ erreur: "Beaucoup d'inscriptions en ce moment. Réessayez dans quelques minutes." }, 429, origine);
  }

  if (retour || numeroConnu) return await ouvrirExistant();

  // E-mail + code de l'application Authenticator (administrateurs, équipe, comptes qui l'ont réglée).
  if (corps.mode === "authenticator") {
    const code = String(corps.code ?? "").replace(/\D/g, "");
    if (code.length !== 6) return reponse({ erreur: "Le code a 6 chiffres." }, 400, origine);
    const quart = new Date(Date.now() - 900_000).toISOString();
    const { count: echecs } = await base.from("entree_rapide_journal").select("id", { count: "exact", head: true })
      .eq("reseau", reseau).like("site", "%-a2f-echec").gte("cree_le", quart);
    if ((echecs ?? 0) >= 8) return reponse({ erreur: "Trop d'essais. Réessayez dans 15 minutes." }, 429, origine);
    const { data: cles } = await base.rpc("entree_rapide_authenticator", { p_email: email });
    const ok = Array.isArray(cles) && cles.length > 0 && (await authenticatorValide(cles as string[], code));
    if (!ok) {
      await base.from("entree_rapide_journal").insert({ site: `${String(corps.site)}-a2f-echec`, reseau, user_id: null });
      return reponse({ erreur: "Code incorrect. Regardez le code affiché maintenant dans votre application." }, 400, origine);
    }
    const { data: lienA2f, error: refusA2f } = await base.auth.admin.generateLink({ type: "magiclink", email });
    const jetonA2f = lienA2f?.properties?.hashed_token;
    if (refusA2f || !jetonA2f) return reponse({ erreur: "Service indisponible, réessayez dans un instant." }, 503, origine);
    await base.from("entree_rapide_journal").insert({ site: `${String(corps.site)}-a2f`, reseau, user_id: lienA2f.user?.id ?? null });
    return reponse({ ok: true, jeton: jetonA2f, retour: true }, 200, origine);
  }

  const telephone = telephoneSaisi;
  const { error: refusCreation } = await base.auth.admin.createUser({
    email,
    password: motDePasseAuHasard(),
    email_confirm: true,
    user_metadata: {
      nom,
      source: site.source,
      entree_rapide: String(corps.site),
      ...(telephone ? { telephone } : {}),
      // Inscrit par le numéro : espace à activer en rejoignant le groupe WhatsApp (comme l'atelier Smart Gain).
      ...(parTelephone ? { sans_email: true, groupe: "attente" } : {}),
    },
  });
  if (refusCreation) {
    if (/already|exists|registered/i.test(refusCreation.message)) return await ouvrirExistant();
    return reponse({ erreur: "Le compte n'a pas pu être créé. Réessayez dans un instant." }, 503, origine);
  }

  const { data: lien, error: refusLien } = await base.auth.admin.generateLink({ type: "magiclink", email });
  const jeton = lien?.properties?.hashed_token;
  if (refusLien || !jeton) return reponse({ erreur: "Compte créé. Connectez-vous avec « J'ai déjà un compte »." }, 503, origine);

  await base.from("entree_rapide_journal").insert({ site: String(corps.site), reseau, user_id: lien.user?.id ?? null });
  return reponse({ ok: true, jeton, nouveau: true }, 200, origine);
});
