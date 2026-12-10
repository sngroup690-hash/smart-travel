"use client";

// Achat des guides PDF directement sur Smart TRAVEL (plus de Chariow) : Mobile Money ou carte, sans compte.
// Chaque bouton ouvre la même fenêtre de paiement ; le relais relit le prix en base et envoie le guide par e-mail.
// UN SEUL pixel Meta pour toute la vente des guides (Admin → Guides), qui suit chaque étape :
//   PageView + ViewContent (page d'un guide) → InitiateCheckout (fenêtre de paiement ouverte) →
//   AddPaymentInfo (bouton « Payer ») → Purchase (paiement confirmé, même numéro que celui envoyé par le serveur).

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Download, Lock, Mail, X } from "lucide-react";
import { Bouton, cx } from "@/components/ui/base";
import { PIXEL_META, contexteMeta } from "@/lib/travel/pixel";
import { PAYS_PAIEMENT, SUIVI_PAIEMENT_MS, fcfa, operateurDuNumero, paysDuNumero, trouverMoyen, type Moyen } from "@/lib/travel/paiement";

export type InfosGuide = { pixel?: string; slug: string; titre: string; prix: number };

/** Achat lancé, gardé dans le téléphone (retour après un paiement par carte, page fermée par erreur). */
export const CLE_ACHAT = "tg-achat";
const CLE_ACHETEUR = "tg-acheteur";
const EVENEMENT_OUVRIR = "tg-acheter";
const ATTENTE_COURTE = 120;
const CHAMP = "min-h-[48px] w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink placeholder:text-ink-muted";

export type AchatEnCours = { ref: string; jeton: string; depuis: number; lien: string | null; slug: string; titre: string; montant: number; pixel?: string };

// ---------------------------------------------------------------- Pixel des guides
const pixelsCharges = new Set<string>();

function pixelPret(): boolean {
  return typeof window !== "undefined" && typeof window.fbq === "function";
}

/** Envoie un évènement au pixel des guides (réglé dans l'admin), sinon à celui de Smart TRAVEL. */
export function evenementGuide(pixel: string | undefined, nom: string, donnees: Record<string, unknown>, eventID?: string) {
  if (!pixelPret()) return;
  const id = pixel || PIXEL_META;
  try {
    if (pixel && !pixelsCharges.has(pixel)) {
      window.fbq!("init", pixel);
      pixelsCharges.add(pixel);
    }
    window.fbq!("trackSingle", id, nom, donnees, eventID ? { eventID } : undefined);
  } catch {
    // Le suivi ne doit jamais gêner l'achat.
  }
}

const donneesGuide = (g: { slug: string; titre: string; prix: number }) => ({
  content_ids: [g.slug],
  content_name: g.titre,
  content_type: "product",
  value: g.prix,
  currency: "XAF",
});

/** Attend le pixel (chargé après la page), puis exécute `faire` une fois. */
function quandPixelPret(faire: () => void) {
  let essais = 0;
  const t = window.setInterval(() => {
    essais += 1;
    if (pixelPret()) {
      window.clearInterval(t);
      faire();
    } else if (essais > 30) window.clearInterval(t);
  }, 400);
  return () => window.clearInterval(t);
}

/** Vente d'un guide comptée une seule fois par le navigateur (même numéro que le serveur : Meta ne la compte qu'une fois). */
export function achatPixel(a: { ref: string; slug: string; titre: string; montant: number; pixel?: string }) {
  const cle = `tg-compte-${a.ref}`;
  try {
    if (localStorage.getItem(cle)) return;
  } catch {
    // Stockage indisponible.
  }
  return quandPixelPret(() => {
    evenementGuide(a.pixel, "Purchase", donneesGuide({ slug: a.slug, titre: a.titre, prix: a.montant }), a.ref);
    try {
      localStorage.setItem(cle, "1");
    } catch {
      // Stockage indisponible.
    }
  });
}

/** Page d'un guide (ou liste des guides) ouverte : vue de la page, et vue du guide s'il y en a un. */
export function VueGuide(p: { pixel?: string; slug?: string; titre?: string; prix?: number }) {
  const { pixel, slug, titre, prix } = p;
  useEffect(
    () =>
      quandPixelPret(() => {
        if (pixel) evenementGuide(pixel, "PageView", {});
        if (slug && titre && prix) evenementGuide(pixel, "ViewContent", donneesGuide({ slug, titre, prix }));
      }),
    [pixel, slug, titre, prix],
  );
  return null;
}

// ---------------------------------------------------------------- Boutons
export function BoutonAchat({ texte, className, grand = true }: { texte: string; className?: string; grand?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent(EVENEMENT_OUVRIR))}
      className={cx(
        "bouton-vert bouton-brille relative inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-champ font-bold",
        grand ? "min-h-[54px] px-6 text-[17px]" : "min-h-[48px] px-4 text-[15px] sm:px-5",
        className,
      )}
    >
      <Download aria-hidden size={grand ? 18 : 17} />
      {texte}
    </button>
  );
}

/**
 * Barre d'achat fixée en bas de l'écran.
 * Téléphone et tablette : toujours là. Ordinateur : là dès que la carte d'achat de droite n'est plus à l'écran.
 */
export function BarreAchat({ texte, sousTitre, prix, prixBarre, idCarte }: { texte: string; sousTitre: string; prix: string; prixBarre?: string; idCarte: string }) {
  const [carteVisible, setCarteVisible] = useState(true);
  useEffect(() => {
    const el = document.getElementById(idCarte);
    if (!el) {
      setCarteVisible(false);
      return;
    }
    const o = new IntersectionObserver(([e]) => setCarteVisible(e.isIntersecting), { threshold: 0.25 });
    o.observe(el);
    return () => o.disconnect();
  }, [idCarte]);

  return (
    <div
      className={cx(
        "barre-achat fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--bg)]/95 px-4 py-3 pb-safe shadow-[0_-10px_30px_-12px_rgb(0_0_0/0.35)] backdrop-blur",
        carteVisible && "lg:hidden",
      )}
    >
      <div className="mx-auto flex max-w-[1180px] items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-mention text-ink-muted">{sousTitre}</p>
          <p className="flex items-baseline gap-2">
            <span className="font-titre text-[18px] leading-tight font-bold whitespace-nowrap text-ink sm:text-[20px]">{prix}</span>
            {prixBarre ? <s className="hidden text-mention whitespace-nowrap text-ink-muted sm:inline">{prixBarre}</s> : null}
          </p>
        </div>
        <BoutonAchat texte={texte} grand={false} className="shrink-0" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Fenêtre de paiement
export function CommandeGuide({ guide }: { guide: InfosGuide }) {
  const router = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [pays, setPays] = useState("CM");
  const [telephone, setTelephone] = useState("");
  const [moyens, setMoyens] = useState<Moyen[]>([]);
  const [chargement, setChargement] = useState<"en-cours" | "fini">("en-cours");
  const [essaiMoyens, setEssaiMoyens] = useState(0);
  const [moyen, setMoyen] = useState("");
  const [otp, setOtp] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [suivi, setSuivi] = useState<AchatEnCours | null>(null);
  const [horloge, setHorloge] = useState(() => Date.now());
  const choisiALaMain = useRef(false);

  // Ouverture par n'importe quel bouton de la page : « début du paiement » pour le pixel.
  useEffect(() => {
    const ouvrir = () => {
      setOuverte(true);
      setErreur("");
      // 10/12/2026 : « début de paiement » envoyé au lancement du paiement (même numéro que le serveur), plus à l'ouverture
    };
    window.addEventListener(EVENEMENT_OUVRIR, ouvrir);
    return () => window.removeEventListener(EVENEMENT_OUVRIR, ouvrir);
  }, [guide]);

  // E-mail et nom déjà donnés sur ce téléphone ; achat de ce guide déjà lancé (moins de 15 min) : on reprend son suivi.
  useEffect(() => {
    try {
      const a = JSON.parse(localStorage.getItem(CLE_ACHETEUR) || "null") as { email?: string; nom?: string; pays?: string; telephone?: string } | null;
      if (a?.email) setEmail(a.email);
      if (a?.nom) setNom(a.nom);
      if (a?.pays && PAYS_PAIEMENT.some((p) => p.code === a.pays)) setPays(a.pays);
      if (a?.telephone) setTelephone(a.telephone);
      const garde = JSON.parse(localStorage.getItem(CLE_ACHAT) || "null") as AchatEnCours | null;
      if (garde?.ref && garde.slug === guide.slug && Date.now() - garde.depuis < SUIVI_PAIEMENT_MS) setSuivi(garde);
    } catch {
      // Stockage indisponible.
    }
  }, [guide.slug]);

  useEffect(() => {
    if (!ouverte) return;
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && setOuverte(false);
    window.addEventListener("keydown", fermer);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", fermer);
      document.body.style.overflow = "";
    };
  }, [ouverte]);

  // Moyens de paiement du pays.
  useEffect(() => {
    if (!ouverte) return;
    let vivant = true;
    setMoyens([]);
    setMoyen("");
    choisiALaMain.current = false;
    setChargement("en-cours");
    fetch(`/api/paiement?operateurs=1&pays=${pays}`)
      .then((r) => r.json())
      .then((rep: { operateurs?: Moyen[] }) => {
        if (!vivant) return;
        const liste = (Array.isArray(rep?.operateurs) ? rep.operateurs : []).filter((o) => o && o.actif && typeof o.slug === "string");
        setMoyens(liste);
        if (liste.length === 1) setMoyen(liste[0].slug);
      })
      .catch(() => undefined)
      .finally(() => vivant && setChargement("fini"));
    return () => {
      vivant = false;
    };
  }, [pays, essaiMoyens, ouverte]);

  // Opérateur reconnu d'après le numéro ; un numéro tapé avec l'indicatif d'un autre pays change le pays.
  const reconnu = trouverMoyen(moyens, operateurDuNumero(pays, telephone));
  const slugReconnu = reconnu?.slug ?? "";
  useEffect(() => {
    const autrePays = paysDuNumero(telephone);
    if (autrePays && autrePays !== pays && PAYS_PAIEMENT.some((p) => p.code === autrePays)) {
      setPays(autrePays);
      return;
    }
    if (slugReconnu && !choisiALaMain.current) setMoyen(slugReconnu);
  }, [telephone, pays, slugReconnu]);

  const oublier = useCallback(() => {
    try {
      localStorage.removeItem(CLE_ACHAT);
    } catch {
      // Stockage indisponible.
    }
    setSuivi(null);
  }, []);

  // Suivi du paiement : toutes les 3 s pendant 2 min, puis toutes les 10 s jusqu'à 15 min, et au retour sur la page.
  useEffect(() => {
    if (!suivi) return;
    let vivant = true;
    let enVol = false;
    let derniere = 0;
    const verifier = async () => {
      if (!vivant || enVol) return;
      if (Date.now() - suivi.depuis >= SUIVI_PAIEMENT_MS) {
        oublier();
        setErreur("Nous n'avons pas reçu la confirmation. Si le montant a été retiré, le guide vous arrive par e-mail tout seul. Sinon, vous pouvez recommencer.");
        return;
      }
      enVol = true;
      derniere = Date.now();
      try {
        const r = await fetch(`/api/guide?ref=${suivi.ref}&jeton=${encodeURIComponent(suivi.jeton)}`);
        const rep = (await r.json()) as { statut?: string };
        if (!vivant) return;
        if (rep.statut === "reussi") {
          achatPixel(suivi);
          router.push(`/guides/telechargement?ref=${suivi.ref}&jeton=${encodeURIComponent(suivi.jeton)}`);
        } else if (rep.statut === "echoue") {
          oublier();
          setOuverte(true);
          setErreur("Le paiement n'a pas abouti. Aucun montant n'a été retiré. Vous pouvez réessayer.");
        }
      } catch {
        // Réseau coupé un instant : on réessaie au tour suivant.
      } finally {
        enVol = false;
      }
    };
    const t = setInterval(() => {
      const m = Date.now();
      setHorloge(m);
      const pas = m - suivi.depuis < ATTENTE_COURTE * 1000 ? 3000 : 10_000;
      if (m - derniere >= pas) void verifier();
    }, 1000);
    const revenir = () => {
      if (document.visibilityState === "visible") void verifier();
    };
    document.addEventListener("visibilitychange", revenir);
    void verifier();
    return () => {
      vivant = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", revenir);
    };
  }, [suivi, oublier, router]);

  const moyenRetenu = moyens.find((o) => o.slug === moyen);
  const parCarte = moyenRetenu ? moyenRetenu.code === null : false;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const numeroOk = telephone.replace(/\D/g, "").length >= 8;
  const codeDemande = Boolean(moyenRetenu?.otp) && !parCarte;
  const codeOk = !codeDemande || otp.trim().length >= 4;
  const reste = suivi ? Math.ceil((suivi.depuis + ATTENTE_COURTE * 1000 - horloge) / 1000) : 0;

  async function payer() {
    if (!moyenRetenu || envoi) return;
    setErreur("");
    setEnvoi(true);
    evenementGuide(guide.pixel, "AddPaymentInfo", donneesGuide(guide));
    try {
      try {
        localStorage.setItem(CLE_ACHETEUR, JSON.stringify({ email: email.trim(), nom: nom.trim(), pays, telephone }));
      } catch {
        // Stockage indisponible.
      }
      const r = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guide: guide.slug, email: email.trim(), nom: nom.trim(), operateur: moyenRetenu.slug, pays, telephone, otp: codeDemande ? otp.trim() : undefined,
          ...contexteMeta() }),
      });
      const rep = (await r.json().catch(() => null)) as { reference?: string; jeton?: string; lien?: string | null; erreur?: string; montant?: number; titre?: string } | null;
      if (!r.ok || !rep?.reference || !rep.jeton) throw new Error(rep?.erreur || "Le paiement n'a pas pu démarrer. Réessayez.");
      const lance: AchatEnCours = {
        ref: rep.reference,
        jeton: rep.jeton,
        depuis: Date.now(),
        lien: rep.lien ?? null,
        slug: guide.slug,
        titre: guide.titre,
        montant: typeof rep.montant === "number" && rep.montant > 0 ? rep.montant : guide.prix,
        pixel: guide.pixel,
      };
      // début de paiement : même numéro que celui envoyé par le serveur (« ic-<achat> ») → compté une seule fois par Meta
      evenementGuide(guide.pixel, "InitiateCheckout", donneesGuide(guide), `ic-${lance.ref}`);
      try {
        localStorage.setItem(CLE_ACHAT, JSON.stringify(lance));
      } catch {
        // Le suivi marche quand même tant que la page reste ouverte.
      }
      setHorloge(lance.depuis);
      setSuivi(lance);
      if (lance.lien && parCarte) window.location.href = lance.lien;
    } catch (e) {
      setErreur(e instanceof Error && e.message && !/fetch/i.test(e.message) ? e.message : "Pas de connexion. Vérifiez votre réseau puis réessayez.");
    } finally {
      setEnvoi(false);
    }
  }

  if (!ouverte || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Acheter ${guide.titre}`}
      onClick={() => setOuverte(false)}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(1,11,8,0.7)] backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="fenetre-monte relative max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-bg p-5 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] shadow-carte sm:rounded-[2rem]"
      >
        <button type="button" onClick={() => setOuverte(false)} aria-label="Fermer" className="absolute top-3 right-3 z-10 grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-ink-muted">
          <X aria-hidden size={18} />
        </button>
        <p className="pr-12 text-mention font-semibold tracking-wide text-green-700 uppercase">Guide PDF · téléchargement immédiat</p>
        <p className="mt-1 pr-12 font-titre text-[19px] leading-snug font-bold text-ink">{guide.titre}</p>
        <p className="mt-2 font-titre text-[26px] font-bold text-ink">{fcfa(suivi?.montant ?? guide.prix)}</p>

        {suivi ? (
          <div className="mt-4 flex flex-col gap-3 rounded-carte border border-line bg-[var(--carte-haut)] p-4">
            <p className="flex items-center justify-between gap-2 text-[16px] font-semibold text-ink">
              {reste > 0 ? "Validez sur votre téléphone" : "Paiement en attente de confirmation"}
              {reste > 0 ? <span className="text-petit font-normal text-ink-muted">{reste} s</span> : null}
            </p>
            {suivi.lien ? (
              <>
                <p className="text-[15px] text-ink">Ouvrez la page de paiement sécurisée, payez, puis revenez ici : le guide s&apos;ouvre tout seul.</p>
                <a href={suivi.lien} target="_blank" rel="noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
                  Ouvrir la page de paiement
                </a>
              </>
            ) : reste > 0 ? (
              <p className="text-[15px] text-ink">
                Une demande de paiement de {fcfa(suivi.montant)} arrive sur votre téléphone. Tapez votre code secret Mobile Money pour confirmer.
              </p>
            ) : (
              <p className="text-[15px] text-ink">Si vous avez validé sur votre téléphone, le guide s&apos;ouvre ici et arrive aussi par e-mail.</p>
            )}
            <p className="text-petit text-ink-muted">Ne fermez pas cette page : elle se met à jour toute seule.</p>
            <Bouton
              variante="secondaire"
              onClick={() => {
                oublier();
                setErreur("");
              }}
            >
              J&apos;ai annulé sur mon téléphone, recommencer
            </Bouton>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <ol className="flex flex-col gap-1.5 text-petit text-ink">
              <li className="flex items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-green-600 text-on-green">
                  <Check aria-hidden size={13} strokeWidth={3} />
                </span>
                Votre e-mail : le guide y arrive tout de suite
              </li>
              <li className="flex items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-yellow-100 text-mention font-bold">2</span>
                Le numéro qui paie (Mobile Money) ou la carte
              </li>
              <li className="flex items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-mention font-bold text-ink-muted">3</span>
                Vous validez, et vous téléchargez
              </li>
            </ol>
            <label className="block">
              <span className="mb-1 flex items-center gap-1.5 text-petit font-medium text-ink">
                <Mail aria-hidden size={14} /> Votre adresse e-mail
              </span>
              <input className={CHAMP} type="email" inputMode="email" autoComplete="email" placeholder="vous@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-petit font-medium text-ink">Votre nom (facultatif)</span>
              <input className={CHAMP} autoComplete="name" maxLength={80} value={nom} onChange={(e) => setNom(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-petit font-medium text-ink">Pays du paiement</span>
              <select className={CHAMP} value={pays} onChange={(e) => setPays(e.target.value)}>
                {PAYS_PAIEMENT.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.nom} (+{p.indicatif})
                  </option>
                ))}
              </select>
            </label>
            {!parCarte ? (
              <label className="block">
                <span className="mb-1 block text-petit font-medium text-ink">Numéro Mobile Money</span>
                <input className={CHAMP} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={24} placeholder={pays === "CM" ? "6 77 12 34 56" : "Votre numéro"} value={telephone} onChange={(e) => setTelephone(e.target.value)} />
                {reconnu ? <span className="mt-1 block text-mention text-green-700">Opérateur reconnu : {reconnu.nom}.</span> : null}
              </label>
            ) : null}
            <div>
              <span className="mb-1 block text-petit font-medium text-ink">Moyen de paiement</span>
              {moyens.length === 0 && chargement === "en-cours" ? (
                <p className="text-petit text-ink-muted">Recherche des moyens de paiement de ce pays.</p>
              ) : moyens.length === 0 ? (
                <div className="flex flex-col items-start gap-2">
                  <p className="text-petit text-ink-muted">Aucun moyen de paiement trouvé pour ce pays.</p>
                  <Bouton variante="secondaire" onClick={() => setEssaiMoyens((n) => n + 1)}>
                    Réessayer
                  </Bouton>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {moyens.map((o) => (
                    <button
                      key={o.slug}
                      type="button"
                      aria-pressed={moyen === o.slug}
                      onClick={() => {
                        choisiALaMain.current = true;
                        setMoyen(o.slug);
                      }}
                      className={cx("min-h-[44px] rounded-full border px-4 text-petit font-medium", moyen === o.slug ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted")}
                    >
                      {o.nom}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {codeDemande ? (
              <label className="block">
                <span className="mb-1 block text-petit font-medium text-ink">Code de validation</span>
                <input className={CHAMP} inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={otp} onChange={(e) => setOtp(e.target.value)} />
                <span className="mt-1 block text-mention text-ink-muted">
                  {moyenRetenu?.ussd ? `Composez ${moyenRetenu.ussd} sur votre téléphone pour obtenir ce code.` : "Votre opérateur vous envoie ce code pour autoriser le paiement."}
                </span>
              </label>
            ) : null}
          </div>
        )}

        {erreur ? (
          <p role="alert" className="mt-3 rounded-champ border border-danger p-3 text-petit text-danger">
            {erreur}
          </p>
        ) : null}

        {!suivi ? (
          <>
            <Bouton
              disabled={envoi || !emailOk || !moyenRetenu || (!parCarte && !numeroOk) || !codeOk}
              onClick={() => void payer()}
              className="bouton-brille relative mt-4 w-full overflow-hidden text-[17px]"
            >
              {envoi ? "Un instant" : `Payer ${fcfa(guide.prix)} et recevoir le guide`}
            </Bouton>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-mention text-ink-muted">
              <Lock aria-hidden size={13} /> Paiement sécurisé, une seule fois. Le guide arrive aussi par e-mail.
            </p>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
