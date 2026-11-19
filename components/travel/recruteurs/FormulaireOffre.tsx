"use client";

// Formulaire public des entreprises qui recrutent (travel.smartbookcm.com/recruteurs) : l'offre, puis le paiement Mobile
// Money (prix relu en base par le relais). Après le paiement, l'offre est relue puis publiée dans Smart TRAVEL.
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Bouton } from "@/components/ui/base";
import { CHAMP } from "@/components/travel/agences/Champs";
import { lireDestinations, type DestinationEnLigne } from "@/lib/travel/base";
import { PAYS_PAIEMENT, operateurDuNumero, trouverMoyen, type Moyen } from "@/lib/travel/paiement";

type Etat = { etape: "saisie" | "attente" | "payee" | "echec"; message: string; montant?: number };
const VIDE = { entreprise: "", contact_nom: "", email: "", pays: "CM", ville: "", titre: "", description: "", postuler: "", site: "", affiche: "", date_limite: "" };

export function FormulaireOffre() {
  const [o, setO] = useState(VIDE);
  const [destinations, setDestinations] = useState<DestinationEnLigne[]>([]);
  const [paysPaiement, setPaysPaiement] = useState("CM");
  const [telephone, setTelephone] = useState("");
  const [moyens, setMoyens] = useState<Moyen[]>([]);
  const [moyen, setMoyen] = useState("");
  const [etat, setEtat] = useState<Etat>({ etape: "saisie", message: "" });
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => { lireDestinations().then(setDestinations).catch(() => setDestinations([])); }, []);
  useEffect(() => {
    fetch(`/api/paiement?operateurs=1&pays=${paysPaiement}`).then((r) => r.json()).then((rep: { operateurs?: Moyen[] }) => {
      const l = (Array.isArray(rep?.operateurs) ? rep.operateurs : []).filter((x) => x && x.actif && typeof x.slug === "string" && x.slug !== "visa" && x.slug !== "carte");
      setMoyens(l);
    }).catch(() => setMoyens([]));
  }, [paysPaiement]);
  const reconnu = trouverMoyen(moyens, operateurDuNumero(paysPaiement, telephone));
  const moyenRetenu = moyens.find((m) => m.slug === moyen) ?? reconnu;
  const maj = (k: keyof typeof VIDE) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setO({ ...o, [k]: e.target.value });

  async function suivre(ref: string, jeton: string) {
    const fin = Date.now() + 3 * 60_000;
    while (Date.now() < fin) {
      await new Promise((ok) => setTimeout(ok, 3000));
      const r = await fetch(`/api/recruteur?ref=${ref}&jeton=${encodeURIComponent(jeton)}`).then((x) => x.json()).catch(() => null) as { statut?: string } | null;
      if (r?.statut === "payee" || r?.statut === "publiee") return setEtat((e) => ({ ...e, etape: "payee", message: "" }));
      if (r?.statut === "echouee") return setEtat({ etape: "echec", message: "Le paiement n'a pas abouti. Vérifiez votre solde puis réessayez." });
    }
    setEtat({ etape: "echec", message: "Nous n'avons pas encore reçu la confirmation du paiement. Si vous avez validé, votre offre sera relue dès qu'elle arrive." });
  }

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!moyenRetenu) return setEtat({ etape: "saisie", message: "Choisissez votre moyen de paiement (Orange Money, MTN MoMo…)." });
    setEnvoi(true);
    setEtat({ etape: "saisie", message: "" });
    const r = await fetch("/api/recruteur", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...o, telephone, operateur: moyenRetenu.slug, pays_paiement: paysPaiement }) }).then((x) => x.json()).catch(() => null) as
      { erreur?: string; reference?: string; jeton?: string; montant?: number; lien?: string | null } | null;
    setEnvoi(false);
    if (!r || r.erreur || !r.reference || !r.jeton) return setEtat({ etape: "saisie", message: r?.erreur || "Connexion impossible : réessayez." });
    if (r.lien) window.open(r.lien, "_blank", "noopener");
    setEtat({ etape: "attente", message: "", montant: r.montant });
    void suivre(r.reference, r.jeton);
  }

  if (etat.etape === "payee") {
    return (
      <div className="carte flex flex-col items-start gap-3 rounded-carte p-5">
        <CheckCircle2 size={32} className="text-green-600" aria-hidden />
        <p className="font-titre text-[20px] font-semibold text-ink">Merci : votre offre est payée</p>
        <p className="text-ink-muted">Nous la relisons (pour protéger les candidats) puis nous la publions dans Smart TRAVEL, en général dans la journée. Les candidats vous contacteront directement.</p>
        <Bouton variante="secondaire" onClick={() => { setO(VIDE); setEtat({ etape: "saisie", message: "" }); }}>Déposer une autre offre</Bouton>
      </div>
    );
  }
  if (etat.etape === "attente") {
    return (
      <div className="carte flex flex-col items-start gap-3 rounded-carte p-5" role="status">
        <Loader2 size={28} className="animate-spin text-green-600" aria-hidden />
        <p className="font-titre text-[20px] font-semibold text-ink">Validez le paiement sur votre téléphone</p>
        <p className="text-ink-muted">Composez votre code secret Mobile Money pour payer {etat.montant ? `${etat.montant.toLocaleString("fr-FR")} FCFA` : "l'offre"}. Cette page se met à jour toute seule.</p>
      </div>
    );
  }
  const libelle = "flex flex-col gap-1 text-petit font-semibold text-ink";
  return (
    <form onSubmit={envoyer} className="carte flex flex-col gap-4 rounded-carte p-5">
      <p className="font-titre text-[18px] font-semibold text-ink">1. Votre offre</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={libelle}>Entreprise<input className={CHAMP} value={o.entreprise} onChange={maj("entreprise")} required minLength={2} maxLength={120} /></label>
        <label className={libelle}>Poste proposé<input className={CHAMP} value={o.titre} onChange={maj("titre")} required minLength={3} maxLength={140} placeholder="Ex. : Commercial terrain" /></label>
        <label className={libelle}>Pays du poste
          <select className={CHAMP} value={o.pays} onChange={maj("pays")}>
            {/* les pays d’Afrique d’abord (Cameroun en tête), puis les destinations de Smart TRAVEL */}
            {[...PAYS_PAIEMENT.map((p) => ({ code: p.code, nom: p.nom })), ...destinations.filter((d) => !PAYS_PAIEMENT.some((p) => p.code === d.code))].map((d) => <option key={d.code} value={d.code}>{d.nom}</option>)}
          </select>
        </label>
        <label className={libelle}>Ville<input className={CHAMP} value={o.ville} onChange={maj("ville")} maxLength={80} placeholder="Ex. : Douala" /></label>
      </div>
      <label className={libelle}>Description du poste (missions, profil, salaire si possible)
        <textarea className={`${CHAMP} min-h-32 py-3`} value={o.description} onChange={maj("description")} required minLength={20} maxLength={1200} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={libelle}>Comment postuler (facultatif)<input className={CHAMP} value={o.postuler} onChange={maj("postuler")} maxLength={300} placeholder="Ex. : envoyer CV et lettre par e-mail" /></label>
        <label className={libelle}>Date limite (facultatif)<input type="date" className={CHAMP} value={o.date_limite} onChange={maj("date_limite")} /></label>
        <label className={libelle}>E-mail de contact (facultatif)<input type="email" className={CHAMP} value={o.email} onChange={maj("email")} maxLength={120} /></label>
        <label className={libelle}>Votre nom (facultatif)<input className={CHAMP} value={o.contact_nom} onChange={maj("contact_nom")} maxLength={80} /></label>
        <label className={libelle}>Site de l&apos;entreprise (facultatif)<input type="url" className={CHAMP} value={o.site} onChange={maj("site")} placeholder="https://…" /></label>
        <label className={libelle}>Lien de l&apos;affiche (facultatif)<input type="url" className={CHAMP} value={o.affiche} onChange={maj("affiche")} placeholder="https://…" /></label>
      </div>
      <p className="font-titre text-[18px] font-semibold text-ink">2. Paiement : 1 000 FCFA par offre</p>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className={libelle}>Pays
          <select className={CHAMP} value={paysPaiement} onChange={(e) => setPaysPaiement(e.target.value)}>
            {PAYS_PAIEMENT.map((p) => <option key={p.code} value={p.code}>{p.nom} (+{p.indicatif})</option>)}
          </select>
        </label>
        <label className={libelle}>Numéro Mobile Money (aussi le contact des candidats)
          <input className={CHAMP} type="tel" inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} required placeholder="6 90 00 00 00" />
        </label>
      </div>
      {moyens.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {moyens.map((m) => (
            <button key={m.slug} type="button" onClick={() => setMoyen(m.slug)}
              className={`rounded-full border px-3 py-1.5 text-petit font-semibold ${moyenRetenu?.slug === m.slug ? "border-green-600 bg-green-100 text-green-800" : "border-line bg-white text-ink"}`}>{m.nom}</button>
          ))}
        </div>
      )}
      <p className="text-petit text-ink-muted">Smart TRAVEL refuse les offres qui demandent de l&apos;argent aux candidats. Chaque offre est relue avant d&apos;être publiée.</p>
      {etat.message && <p className="rounded-champ bg-red-50 px-3 py-2 text-petit text-red-700">{etat.message}</p>}
      <Bouton type="submit" disabled={envoi}>{envoi ? "Envoi…" : "Payer et envoyer mon offre"}</Bouton>
    </form>
  );
}
