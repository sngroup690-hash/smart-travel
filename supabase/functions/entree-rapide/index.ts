// Entrée rapide des tunnels Smart TRAVEL et Smart Foods (base Smart Book rzaepmvnkzmrhgdesssv).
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
};

const ORIGINES = [
  /^https:\/\/(travel|foods|recettes|www)\.smartbookcm\.com$/,
  /^https:\/\/smart-travel(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/smart-recettes-africaines(-[a-z0-9-]+)?\.vercel\.app$/,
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
  const email = String(corps.email ?? "").trim().toLowerCase().slice(0, 200);
  const retour = corps.mode === "retour";
  if (!retour && nom.replace(/[^\p{L}]/gu, "").length < 2) return reponse({ erreur: "Écrivez votre nom." }, 400, origine);
  if (!EMAIL.test(email)) return reponse({ erreur: "Écrivez une adresse e-mail valide." }, 400, origine);

  const url = Deno.env.get("SUPABASE_URL")!;
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const base = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });

  // Administrateurs et collaborateurs : jamais d'entrée sans mot de passe.
  const { data: protege, error: refusProtege } = await base.rpc("entree_rapide_protege", { p_email: email });
  if (refusProtege) return reponse({ erreur: "Service indisponible, réessayez dans un instant." }, 503, origine);
  if (protege === true) return reponse({ existe: true }, 200, origine);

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
    if (error || !uid) return reponse({ existe: true }, 200, origine);
    const { data: lienRetour, error: refusRetour } = await base.auth.admin.generateLink({ type: "magiclink", email });
    const jetonRetour = lienRetour?.properties?.hashed_token;
    if (refusRetour || !jetonRetour) return reponse({ existe: true }, 200, origine);
    await base.from("entree_rapide_journal").insert({ site: `${String(corps.site)}-retour`, reseau, user_id: uid });
    return reponse({ ok: true, jeton: jetonRetour, retour: true }, 200, origine);
  };

  if ((parReseau.count ?? 0) >= PAR_RESEAU_HEURE || (enTout.count ?? 0) >= EN_TOUT_HEURE) {
    return reponse({ erreur: "Beaucoup d'inscriptions en ce moment. Réessayez dans quelques minutes." }, 429, origine);
  }

  if (retour) return await ouvrirExistant();

  const telephone = telephonePropre(corps.telephone);
  const { error: refusCreation } = await base.auth.admin.createUser({
    email,
    password: motDePasseAuHasard(),
    email_confirm: true,
    user_metadata: { nom, source: site.source, entree_rapide: String(corps.site), ...(telephone ? { telephone } : {}) },
  });
  if (refusCreation) {
    if (/already|exists|registered/i.test(refusCreation.message)) return await ouvrirExistant();
    return reponse({ erreur: "Le compte n'a pas pu être créé. Réessayez dans un instant." }, 503, origine);
  }

  const { data: lien, error: refusLien } = await base.auth.admin.generateLink({ type: "magiclink", email });
  const jeton = lien?.properties?.hashed_token;
  if (refusLien || !jeton) return reponse({ erreur: "Compte créé. Connectez-vous avec « J'ai déjà un compte »." }, 503, origine);

  await base.from("entree_rapide_journal").insert({ site: String(corps.site), reseau, user_id: lien.user?.id ?? null });
  return reponse({ ok: true, jeton }, 200, origine);
});
