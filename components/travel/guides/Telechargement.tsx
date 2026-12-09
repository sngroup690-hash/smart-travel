"use client";

// Page de téléchargement d'un guide acheté : ouverte après le paiement, ou depuis le bouton de l'e-mail.
// Les liens des PDF sont refaits par le relais à chaque ouverture (valables 24 h) et seulement pour un achat payé.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Clock, Download, FileText, Gift, Loader2, MessageCircle, TriangleAlert } from "lucide-react";
import { fcfa } from "@/lib/travel/paiement";
import { GUIDES, prixFormate } from "@/lib/travel/guides-ebooks";
import { supabase } from "@/lib/supabase";
import { dateCourte, garderAchatGuide, lireRemise, type RemiseGuide } from "@/lib/travel/remise-guide";
import { CLE_ACHAT, achatPixel, type AchatEnCours } from "./Achat";

/** 04/12 (Frank) : juste après l'achat, l'abonnement à prix réduit pour suivre son dossier dans l'application. */
function OffreAbonnement({ remise }: { remise: RemiseGuide }) {
  const meilleure = [...remise.formules].sort((a, b) => b.niveau - a.niveau)[0];
  const lien = `/abonnement?guide=${remise.ref}&gj=${encodeURIComponent(remise.jeton)}`;
  return (
    <section className="flex flex-col gap-3 rounded-carte bg-[#011A14] p-5 text-white sm:p-6">
      <p className="flex items-center gap-2 text-mention font-bold uppercase tracking-[0.16em] text-[#FFD400]">
        <Gift aria-hidden size={16} /> Votre cadeau de lecteur · jusqu&apos;au {dateCourte(remise.jusquau)}
      </p>
      <h2 className="font-titre text-[22px] font-bold leading-snug">Le guide vous dit quoi faire. Smart TRAVEL vous aide à le faire, étape par étape.</h2>
      <ul className="flex flex-col gap-2 text-[15px] text-white/90">
        {[
          "Votre dossier suivi pas à pas : chaque étape, dans le bon ordre",
          "Les démarches de votre ville : adresses, prix, pièces à fournir",
          "Un conseiller pour vos questions, à tout moment",
        ].map((t) => (
          <li key={t} className="flex items-start gap-2">
            <Check aria-hidden size={17} className="mt-0.5 shrink-0 text-[#FFD400]" /> {t}
          </li>
        ))}
      </ul>
      {meilleure ? (
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[15px] text-white/80">{meilleure.nom} :</span>
          <span className="font-titre text-[26px] font-bold text-[#FFD400]">{fcfa(meilleure.prixRemise)}</span>
          <s className="text-[15px] text-white/60">{fcfa(meilleure.prix)}</s>
          <span className="rounded-full bg-[#FFD400] px-2 py-0.5 text-mention font-bold text-[#011A14]">-{remise.pourcentage} %</span>
        </p>
      ) : null}
      <Link
        href={lien}
        className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ bg-[#FFD400] px-5 text-[16px] font-bold text-[#011A14] hover:brightness-95"
      >
        Profiter de -{remise.pourcentage} % et suivre mon dossier <ArrowRight aria-hidden size={18} />
      </Link>
      <p className="text-mention text-white/60">Réduction valable une seule fois, réservée aux lecteurs du guide.</p>
    </section>
  );
}

/**
 * Frank (09/12/2026) : chaque guide acheté ouvre l'application en accès complet pendant 1 mois. Ici, juste après l'achat :
 * l'entrée dans l'espace (connexion sans mot de passe pour le compte créé par l'achat), le groupe WhatsApp des lecteurs,
 * puis les autres guides (ils n'apparaissent qu'après l'achat : la page de vente ne montre que le guide choisi).
 */
function AccesOffert({ achat, fin, groupe, guide }: { achat: { ref: string; jeton: string }; fin: string; groupe: string | null; guide: string }) {
  const [etat, setEtat] = useState<"" | "attente" | "connexion" | "erreur">("");
  const autres = GUIDES.filter((g) => g.slug !== guide);

  async function entrer() {
    setEtat("attente");
    const suite = "/guides-pratiques";
    try {
      sessionStorage.setItem("tv_suite", suite); // la garde ouvre cette page avant le questionnaire
    } catch {
      /* stockage indisponible */
    }
    try {
      const r = await fetch(`/api/guide?ref=${achat.ref}&jeton=${encodeURIComponent(achat.jeton)}&entrer=1`);
      const d = (await r.json()) as { jeton?: string; connexion?: boolean };
      if (d.jeton) {
        const base = await supabase();
        const { error } = await base.auth.verifyOtp({ token_hash: d.jeton, type: "magiclink" });
        if (error) throw error;
        window.location.assign(suite);
        return;
      }
      if (d.connexion) {
        setEtat("connexion");
        window.location.assign(suite);
        return;
      }
      setEtat("erreur");
    } catch {
      setEtat("erreur");
    }
  }

  return (
    <>
      <section className="flex flex-col gap-3 rounded-carte bg-[#011A14] p-5 text-white sm:p-6">
        <p className="flex items-center gap-2 text-mention font-bold uppercase tracking-[0.16em] text-[#FFD400]">
          <Gift aria-hidden size={16} /> Votre cadeau · accès ouvert jusqu&apos;au {dateCourte(fin)}
        </p>
        <h2 className="font-titre text-[22px] font-bold leading-snug">Votre espace Smart TRAVEL est ouvert : 1 mois d&apos;accès complet, offert.</h2>
        <ul className="flex flex-col gap-2 text-[15px] text-white/90">
          {[
            "Votre dossier suivi pas à pas : chaque étape, dans le bon ordre",
            "Les démarches de votre ville : adresses, prix, pièces à fournir",
            "Les offres d'emploi et un conseiller pour vos questions",
          ].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <Check aria-hidden size={17} className="mt-0.5 shrink-0 text-[#FFD400]" /> {t}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => void entrer()}
          disabled={etat === "attente"}
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ bg-[#FFD400] px-5 text-[16px] font-bold text-[#011A14] hover:brightness-95 disabled:opacity-70"
        >
          {etat === "attente" ? <Loader2 aria-hidden size={18} className="animate-spin" /> : null}
          Ouvrir mon espace Smart TRAVEL <ArrowRight aria-hidden size={18} />
        </button>
        {etat === "erreur" ? (
          <p className="text-petit text-[#FFD400]">L&apos;ouverture n&apos;a pas marché. Réessayez, ou connectez-vous sur travel.smartbookcm.com avec l&apos;e-mail de votre achat.</p>
        ) : (
          <p className="text-mention text-white/60">Votre compte est créé avec l&apos;e-mail de votre achat : c&apos;est lui qui ouvre votre espace sur tous vos appareils.</p>
        )}
        {groupe ? (
          <a
            href={groupe}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ bg-[#25D366] px-5 text-[16px] font-bold text-white hover:brightness-95"
          >
            <MessageCircle aria-hidden size={18} /> Rejoindre le groupe WhatsApp des lecteurs
          </a>
        ) : null}
      </section>

      {autres.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-titre text-[20px] font-bold text-ink">Les autres guides, maintenant ouverts pour vous</h2>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {autres.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`} className="carte flex h-full items-center gap-3 rounded-carte p-3 hover:border-green-700">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.image} alt="" className="size-14 shrink-0 rounded-lg object-cover" loading="lazy" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{g.titre}</span>
                    <span className="text-petit text-ink-muted">{prixFormate(g.prix)}</span>
                  </span>
                  <ArrowRight aria-hidden size={17} className="shrink-0 text-green-700" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

type Reponse = {
  statut?: "en_cours" | "reussi" | "echoue";
  guide?: string;
  titre?: string;
  montant?: number;
  email?: string;
  fichiers?: { nom: string; taille: number | null; lien: string }[];
  acces?: string | null;
  groupe?: string | null;
  erreur?: string;
};

const WHATSAPP = "https://wa.me/237694176642?text=" + encodeURIComponent("Bonjour, j'ai acheté un guide Smart TRAVEL et j'ai besoin d'aide pour le télécharger.");

function taille(o: number | null) {
  if (!o) return "";
  return o >= 1_048_576 ? `${(o / 1_048_576).toFixed(1).replace(".", ",")} Mo` : `${Math.round(o / 1024)} Ko`;
}

export function Telechargement({ pixel }: { pixel?: string }) {
  const [achat, setAchat] = useState<{ ref: string; jeton: string } | null>(null);
  const [rep, setRep] = useState<Reponse | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [remise, setRemise] = useState<RemiseGuide | null>(null);
  const paye = rep?.statut === "reussi";

  // Achat payé : la réduction sur l'abonnement (gardée aussi dans le téléphone pour après l'inscription),
  // seulement quand le mois d'accès n'a pas été ouvert (ancien relais, ou mois offert coupé).
  useEffect(() => {
    if (!achat || !paye || rep?.acces) return;
    let vivant = true;
    void lireRemise(achat).then((r) => {
      if (!vivant || !r) return;
      garderAchatGuide(achat);
      setRemise(r);
    });
    return () => {
      vivant = false;
    };
  }, [achat, paye, rep?.acces]);

  // La référence vient du lien (e-mail, fin de paiement), sinon du dernier achat lancé sur ce téléphone (retour d'un paiement par carte).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref");
    const jeton = q.get("jeton");
    if (ref && jeton) return setAchat({ ref, jeton });
    try {
      const garde = JSON.parse(localStorage.getItem(CLE_ACHAT) || "null") as AchatEnCours | null;
      if (garde?.ref && garde.jeton) return setAchat({ ref: garde.ref, jeton: garde.jeton });
    } catch {
      // Stockage indisponible.
    }
    setIntrouvable(true);
  }, []);

  useEffect(() => {
    if (!achat) return;
    let vivant = true;
    let t: number | undefined;
    const lire = async (tour: number) => {
      try {
        const r = await fetch(`/api/guide?ref=${achat.ref}&jeton=${encodeURIComponent(achat.jeton)}`);
        const d = (await r.json()) as Reponse;
        if (!vivant) return;
        if (!r.ok && !d.statut) return setIntrouvable(true);
        setRep(d);
        if (d.statut === "reussi") {
          achatPixel({ ref: achat.ref, slug: d.guide ?? "", titre: d.titre ?? "", montant: d.montant ?? 0, pixel });
          try {
            const garde = JSON.parse(localStorage.getItem(CLE_ACHAT) || "null") as AchatEnCours | null;
            if (garde?.ref === achat.ref) localStorage.removeItem(CLE_ACHAT);
          } catch {
            // Stockage indisponible.
          }
          return;
        }
        if (d.statut === "en_cours" && tour < 200) t = window.setTimeout(() => void lire(tour + 1), tour < 40 ? 3000 : 10_000);
      } catch {
        if (vivant && tour < 200) t = window.setTimeout(() => void lire(tour + 1), 5000);
      }
    };
    void lire(0);
    return () => {
      vivant = false;
      window.clearTimeout(t);
    };
  }, [achat, pixel]);

  if (introuvable) {
    return (
      <section className="carte flex flex-col items-start gap-3 rounded-carte p-6">
        <p className="flex items-center gap-2 text-[17px] font-semibold text-ink">
          <TriangleAlert aria-hidden size={20} className="text-[#d4a800]" /> Achat introuvable
        </p>
        <p className="text-[15px] text-ink-muted">Ouvrez le lien reçu par e-mail après votre achat. Vous ne le trouvez pas ? Regardez dans les courriers indésirables, ou écrivez-nous.</p>
        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center gap-2 rounded-champ px-5 font-semibold">
          <MessageCircle aria-hidden size={17} /> Écrire sur WhatsApp
        </a>
      </section>
    );
  }

  if (!rep || rep.statut === "en_cours") {
    return (
      <section className="carte flex flex-col items-start gap-3 rounded-carte p-6" aria-busy>
        <p className="flex items-center gap-2 text-[17px] font-semibold text-ink">
          <Clock aria-hidden size={20} className="animate-pulse text-green-700" />
          {rep ? "Paiement en attente de confirmation" : "Un instant…"}
        </p>
        {rep ? (
          <p className="text-[15px] text-ink-muted">
            Dès que votre paiement est confirmé, vos fichiers apparaissent ici et arrivent aussi par e-mail. Cette page se met à jour toute seule.
          </p>
        ) : null}
      </section>
    );
  }

  if (rep.statut === "echoue") {
    return (
      <section className="carte flex flex-col items-start gap-3 rounded-carte p-6">
        <p className="flex items-center gap-2 text-[17px] font-semibold text-ink">
          <TriangleAlert aria-hidden size={20} className="text-danger" /> Le paiement n&apos;a pas abouti
        </p>
        <p className="text-[15px] text-ink-muted">Aucun montant n&apos;a été retiré. Vous pouvez recommencer.</p>
        <Link href={rep.guide ? `/guides/${rep.guide}` : "/guides"} className="bouton-vert inline-flex min-h-[48px] items-center rounded-champ px-5 font-semibold">
          Revenir au guide
        </Link>
      </section>
    );
  }

  const fichiers = rep.fichiers ?? [];
  return (
    <section className="flex flex-col gap-5">
      <div className="carte-phare flex flex-col gap-2 rounded-carte p-6">
        <p className="flex items-center gap-2 text-[18px] font-bold text-ink">
          <CheckCircle2 aria-hidden size={22} className="text-green-700" /> Paiement reçu, merci !
        </p>
        <p className="text-[15px] text-ink">
          « {rep.titre} »{rep.montant ? ` · ${fcfa(rep.montant)}` : ""}
        </p>
        {rep.email ? <p className="text-petit text-ink-muted">Le lien de cette page vous a aussi été envoyé par e-mail ({rep.email}). Gardez-le : il marche à chaque fois.</p> : null}
      </div>

      {fichiers.length ? (
        <ul className="flex flex-col gap-2.5">
          {fichiers.map((f) => (
            <li key={f.lien} className="carte flex flex-col gap-3 rounded-carte p-4 sm:flex-row sm:items-center">
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#e5484d]/12 text-mention font-extrabold text-[#e5484d]">PDF</span>
                <span className="min-w-0">
                  <span className="block leading-snug font-semibold text-ink">{f.nom}</span>
                  {f.taille ? <span className="text-mention text-ink-muted">{taille(f.taille)}</span> : null}
                </span>
              </span>
              <a href={f.lien} className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-5 font-bold">
                <Download aria-hidden size={17} /> Télécharger
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="carte flex flex-col items-start gap-3 rounded-carte p-5">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <FileText aria-hidden size={18} className="text-green-700" /> Vos fichiers sont en cours de préparation
          </p>
          <p className="text-[15px] text-ink-muted">Nous vous les envoyons très vite. Pour les recevoir tout de suite, écrivez-nous sur WhatsApp.</p>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center gap-2 rounded-champ px-5 font-semibold">
            <MessageCircle aria-hidden size={17} /> Écrire sur WhatsApp
          </a>
        </div>
      )}
      <p className="text-mention text-ink-muted">Les boutons de téléchargement restent valables 24 heures ; après, rouvrez cette page depuis l&apos;e-mail.</p>
      {achat && rep.acces ? (
        <AccesOffert achat={achat} fin={rep.acces} groupe={rep.groupe ?? null} guide={rep.guide ?? ""} />
      ) : remise ? (
        <OffreAbonnement remise={remise} />
      ) : rep.groupe ? (
        <a href={rep.groupe} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ bg-[#25D366] px-5 text-[16px] font-bold text-white">
          <MessageCircle aria-hidden size={18} /> Rejoindre le groupe WhatsApp des lecteurs
        </a>
      ) : null}
    </section>
  );
}
