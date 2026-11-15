// Liaison avec la base Supabase (comptes + données).
// Seule la clé PUBLIQUE est utilisée ici : la sécurité vient des règles de la
// base (chaque personne ne lit et n'écrit que ses propres lignes).

import type { SupabaseClient } from "@supabase/supabase-js";

let client: Promise<SupabaseClient> | null = null;

/**
 * La bibliothèque de la base est chargée à la demande, après le premier
 * affichage : l'application apparaît plus vite sur un petit téléphone.
 */
export function supabase(): Promise<SupabaseClient> {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !cle) {
    return Promise.reject(new Error("Réglages manquants : NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY (voir .env.example)."));
  }
  client = import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url, cle, {
      auth: {
        // La session reste sur l'appareil et se renouvelle toute seule.
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "tv-session",
      },
    }),
  );
  // Si le chargement échoue (réseau coupé), on réessaiera au prochain appel.
  client.catch(() => {
    client = null;
  });
  return client;
}

/** Message simple, en français, pour une erreur venue de la base. */
export function messageErreur(erreur: unknown): string {
  const texte = erreur instanceof Error ? erreur.message : typeof erreur === "object" && erreur && "message" in erreur ? String((erreur as { message: unknown }).message) : "";
  if (/Invalid login credentials/i.test(texte)) return "E-mail ou mot de passe incorrect.";
  if (/already registered|already been registered/i.test(texte)) return "Ce compte existe déjà. Connectez-vous avec cet e-mail.";
  if (/Email not confirmed/i.test(texte)) return "Votre e-mail n'est pas encore confirmé. Ouvrez le message reçu et touchez le lien.";
  if (/Password should be at least|weak password/i.test(texte)) return "Choisissez un mot de passe d'au moins 8 caractères.";
  if (/rate limit|too many/i.test(texte)) return "Trop d'essais. Patientez une minute puis réessayez.";
  if (/valid email|invalid format/i.test(texte)) return "Cette adresse e-mail n'est pas valide.";
  if (/Failed to fetch|NetworkError|network/i.test(texte)) return "Pas de connexion. Vérifiez votre réseau puis réessayez.";
  return "Une erreur est survenue. Réessayez.";
}
