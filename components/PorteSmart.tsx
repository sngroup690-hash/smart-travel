"use client";

// 👤 Un compte par Smart (base commune SN GROUP, migration 208 de Smart Book) : une personne connectée qui n'a pas encore
// de compte sur CE Smart le crée (nom + WhatsApp) avant d'entrer. L'administrateur et l'équipe entrent partout ; les
// comptes créés avant le 19/11/2026 gardent leur accès ; le 1er Smart d'un nouveau compte l'inscrit tout seul.
// Si la base ne répond pas, on laisse entrer (on ne bloque jamais un client par erreur).
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";

type Etat = "attente" | "ok" | "a_creer";

export default function PorteSmart({ smart, nomSmart, children }: { smart: string; nomSmart: string; children: ReactNode }) {
  const [etat, setEtat] = useState<Etat>("attente");
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [envoi, setEnvoi] = useState({ en: false, erreur: "" });

  useEffect(() => {
    let fini = false;
    async function verifier() {
      try {
        const sb = await supabase();
        const { data } = await sb.auth.getSession();
        const session = data.session;
        if (!session) { if (!fini) setEtat("ok"); return; }
        const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
        setEmail(session.user.email ?? "");
        setNom((n) => n || (typeof meta.nom === "string" ? meta.nom : ""));
        setTelephone((t) => t || (typeof meta.telephone === "string" ? meta.telephone : ""));
        const { data: r, error } = await sb.rpc("smart_entrer", { p_smart: smart });
        if (!fini) setEtat(!error && r === "a_creer" ? "a_creer" : "ok");
      } catch {
        if (!fini) setEtat("ok");
      }
    }
    void verifier();
    let arret: (() => void) | null = null;
    void supabase().then((sb) => { const { data } = sb.auth.onAuthStateChange(() => { void verifier(); }); arret = () => data.subscription.unsubscribe(); }).catch(() => {});
    return () => { fini = true; arret?.(); };
  }, [smart]);

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi({ en: true, erreur: "" });
    try {
      const sb = await supabase();
      const { error } = await sb.rpc("smart_creer_compte", { p_smart: smart, p_nom: nom, p_telephone: telephone });
      if (error) return setEnvoi({ en: false, erreur: error.message.replace(/^.*?:\s*/, "") || "Création impossible : réessaie." });
      setEnvoi({ en: false, erreur: "" });
      setEtat("ok");
    } catch {
      setEnvoi({ en: false, erreur: "Connexion impossible : vérifie ton réseau puis réessaie." });
    }
  }
  async function autreCompte() {
    try { await (await supabase()).auth.signOut(); } catch { /* déjà déconnecté */ }
    window.location.href = "/";
  }

  if (etat !== "a_creer") return <>{children}</>;
  const champ: React.CSSProperties = { display: "block", width: "100%", marginTop: 6, padding: "12px 14px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 16, color: "#0f172a", background: "#fff", boxSizing: "border-box" };
  return (
    <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 16px", background: "#f8fafc" }}>
      <form onSubmit={creer} style={{ width: "100%", maxWidth: 440, background: "#fff", borderRadius: 24, padding: 28, boxShadow: "0 20px 50px rgba(15,23,42,.12)", fontFamily: "inherit", color: "#0f172a" }}>
        <p style={{ display: "inline-block", margin: 0, padding: "4px 12px", borderRadius: 999, background: "#ecfdf5", color: "#047857", fontSize: 12, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase" }}>{nomSmart}</p>
        <h1 style={{ margin: "16px 0 8px", fontSize: 26, lineHeight: 1.2, fontWeight: 800 }}>Crée ton compte sur {nomSmart}</h1>
        <p style={{ margin: "0 0 20px", fontSize: 14, lineHeight: 1.6, color: "#475569" }}>
          Chaque Smart a ses propres comptes. Tu es connecté avec <b style={{ color: "#0f172a" }}>{email}</b>, mais tu n&apos;as pas encore de compte sur {nomSmart} : crée-le en quelques secondes.
        </p>
        <label style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Ton nom
          <input style={champ} value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" required minLength={2} />
        </label>
        <label style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Ton numéro WhatsApp
          <input style={champ} value={telephone} onChange={(e) => setTelephone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="6XX XX XX XX" required />
        </label>
        {envoi.erreur && <p style={{ margin: "0 0 14px", padding: "10px 14px", borderRadius: 12, background: "#fef2f2", color: "#b91c1c", fontSize: 14 }}>{envoi.erreur}</p>}
        <button type="submit" disabled={envoi.en} style={{ width: "100%", padding: "14px 16px", borderRadius: 12, border: 0, background: "#059669", color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer", opacity: envoi.en ? 0.6 : 1 }}>
          {envoi.en ? "Création…" : `Créer mon compte ${nomSmart}`}
        </button>
        <button type="button" onClick={autreCompte} style={{ width: "100%", marginTop: 12, padding: 8, border: 0, background: "transparent", color: "#64748b", fontSize: 14, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}>
          Ce n&apos;est pas moi : me déconnecter
        </button>
      </form>
    </div>
  );
}
