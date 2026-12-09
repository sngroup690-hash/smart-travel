"use client";

// Abonnement : les trois niveaux (Gratuit, Essentiel, Complet), ce que chacun ouvre, et le paiement Mobile Money.
// Les prix et ce qui reste gratuit viennent de la base (fonction tv_offre) ; le paiement passe par le relais SMART,
// qui relit le prix en base. Rien ne se renouvelle tout seul.

import { useCallback, useEffect, useRef, useState } from "react";
import { emailAffiche } from "@/lib/travel/entree";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, CheckCircle2, Clock, Crown, Lock, Minus, ShieldCheck, X } from "lucide-react";
import { Bouton, Carte, TitreCarte, cx } from "@/components/ui/base";
import { NOM } from "./Coque";
import { decouperNumero } from "@/lib/travel/contact";
import {
  PAYS_PAIEMENT,
  REGLAGES_DEFAUT,
  SUIVI_PAIEMENT_MS,
  droits,
  duree,
  fcfa,
  operateurDuNumero,
  paiementEnAttente,
  paysDuNumero,
  paysPaiement,
  phraseSituation,
  trouverMoyen,
  type Droit,
  type Formule,
  type Moyen,
  type Offre,
  type PaiementEnCours,
} from "@/lib/travel/paiement";
import { useSession } from "./Session";
import { achatGuideConnu, dateCourte, formulesAvecRemise, lireRemise, oublierAchatGuide, type RemiseGuide } from "@/lib/travel/remise-guide";

const CHAMP = "min-h-[48px] w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink placeholder:text-ink-muted";

/** Paiement lancé, gardé dans le téléphone tant que la confirmation n'est pas arrivée. */
const CLE_PAIEMENT = "tv-paiement";
/** Les 2 premières minutes : une vérification toutes les 3 secondes. Ensuite : toutes les 10 secondes, 15 minutes au plus. */
const ATTENTE_COURTE = 120;

const dateFr = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

function Droits({ lignes }: { lignes: Droit[] }) {
  return (
    <ul className="flex flex-col gap-2 text-petit">
      {lignes.map((l) => (
        <li key={l.texte} className={cx("flex items-start gap-2", l.ouvert ? "text-ink" : "text-ink-muted")}>
          {l.ouvert ? <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" /> : <Minus aria-hidden size={16} className="mt-0.5 shrink-0" />}
          <span>
            {l.texte}
            {l.ouvert ? null : <span className="sr-only"> (non compris)</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Niveau({ nom, prix, barre, detail, lignes, phare, badge, children }: { nom: string; prix: string; barre?: string; detail: string; lignes: Droit[]; phare?: boolean; badge?: string; children?: React.ReactNode }) {
  return (
    <section className={cx("flex flex-col gap-3 rounded-carte p-4", phare ? "carte-phare" : "carte")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold text-ink">{nom}</h2>
        {badge ? <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-mention font-semibold text-green-700">{badge}</span> : null}
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="montant font-titre text-[28px] font-bold leading-none text-ink">{prix}</span>
        {barre ? <s className="montant text-[16px] text-ink-muted">{barre}</s> : null}
        <span className="text-petit text-ink-muted">{detail}</span>
      </p>
      <Droits lignes={lignes} />
      {children}
    </section>
  );
}

export function Abonnement() {
  const s = useSession();
  const [offre, setOffre] = useState<Offre | null>(null);
  const [etatOffre, setEtatOffre] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [essaiOffre, setEssaiOffre] = useState(0);
  const [maintenant, setMaintenant] = useState<Date | null>(null);
  const [choisie, setChoisie] = useState("");
  // Durée choisie pour Complet (1 mois, 6 mois, 1 an : formules de niveau 2 réglables dans l'admin).
  const [dureeComplet, setDureeComplet] = useState("");
  const [pays, setPays] = useState(() => paysPaiement(s.reponses.paysDepart));
  const [moyens, setMoyens] = useState<Moyen[]>([]);
  const [chargementMoyens, setChargementMoyens] = useState<"en-cours" | "fini">("en-cours");
  const [essaiMoyens, setEssaiMoyens] = useState(0);
  const [moyen, setMoyen] = useState("");
  const [telephone, setTelephone] = useState("");
  const [otp, setOtp] = useState("");
  const [etape, setEtape] = useState<"choix" | "reussi" | "echec">("choix");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  /** Le paiement en attente de confirmation (aussi gardé dans le téléphone), ou null. */
  const [suivi, setSuivi] = useState<PaiementEnCours | null>(null);
  const [horloge, setHorloge] = useState(() => Date.now());
  /** Nom de la formule qui vient d'être payée, pour l'écran de réussite. */
  const [payee, setPayee] = useState("");
  const moyenChoisiALaMain = useRef(false);
  const numeroPrerempli = useRef(false);
  const zonePaiement = useRef<HTMLDivElement>(null);
  const [fenetre, setFenetre] = useState(false);
  useEffect(() => {
    if (!fenetre) return;
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && setFenetre(false);
    window.addEventListener("keydown", fermer);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", fermer);
      document.body.style.overflow = "";
    };
  }, [fenetre]);
  const rafraichir = s.rafraichirAbonnement;
  const email = s.email;

  useEffect(() => setMaintenant(new Date()), []);

  // Réduction offerte après l'achat d'un guide : vérifiée par le relais, qui donne aussi les prix réduits.
  const [remise, setRemise] = useState<RemiseGuide | null>(null);
  useEffect(() => {
    const a = achatGuideConnu();
    if (!a) return;
    let vivant = true;
    void lireRemise(a).then((r) => {
      if (!vivant) return;
      if (r) setRemise(r);
      else oublierAchatGuide();
    });
    return () => {
      vivant = false;
    };
  }, []);

  // Formules en vente et réglages du gratuit, lus dans la base.
  useEffect(() => {
    let vivant = true;
    setEtatOffre("en-cours");
    import("@/lib/travel/paiement-base")
      .then(({ lireOffre }) => lireOffre())
      .then((o) => {
        if (!vivant) return;
        setOffre(o);
        setEtatOffre("");
      })
      .catch(() => vivant && setEtatOffre("erreur"));
    return () => {
      vivant = false;
    };
  }, [essaiOffre]);

  // Le numéro WhatsApp du profil est proposé comme numéro de paiement (modifiable), s'il est d'un pays où l'on sait encaisser.
  useEffect(() => {
    if (numeroPrerempli.current || !s.telephone) return;
    numeroPrerempli.current = true;
    const { code, local } = decouperNumero(s.telephone);
    if (!PAYS_PAIEMENT.some((p) => p.code === code)) return;
    setPays(code);
    setTelephone(local);
  }, [s.telephone]);

  const oublierPaiement = useCallback(() => {
    try {
      localStorage.removeItem(CLE_PAIEMENT);
    } catch {
      // Stockage indisponible.
    }
    setSuivi(null);
  }, []);

  // Au retour sur cette page : on reprend le suivi d'un paiement lancé il y a moins de 15 minutes
  // par ce même compte (jamais celui d'un autre compte passé sur ce téléphone).
  useEffect(() => {
    if (!email) return;
    try {
      const garde = paiementEnAttente(localStorage.getItem(CLE_PAIEMENT));
      if (garde && garde.compte === email) {
        setHorloge(Date.now());
        setSuivi((avant) => avant ?? garde);
      } else localStorage.removeItem(CLE_PAIEMENT);
    } catch {
      // Stockage indisponible.
    }
  }, [email]);

  // Moyens de paiement du pays.
  useEffect(() => {
    let vivant = true;
    setMoyens([]);
    setMoyen("");
    moyenChoisiALaMain.current = false;
    setChargementMoyens("en-cours");
    fetch(`/api/paiement?operateurs=1&pays=${pays}`)
      .then((r) => r.json())
      .then((rep: { operateurs?: Moyen[] }) => {
        if (!vivant) return;
        const liste = (Array.isArray(rep?.operateurs) ? rep.operateurs : []).filter((o) => o && o.actif && typeof o.slug === "string");
        setMoyens(liste);
        if (liste.length === 1) setMoyen(liste[0].slug);
      })
      .catch(() => undefined)
      // Échec ou liste vide : l'écran le dit et propose de réessayer, au lieu de chercher sans fin.
      .finally(() => vivant && setChargementMoyens("fini"));
    return () => {
      vivant = false;
    };
  }, [pays, essaiMoyens]);

  // L'opérateur est reconnu d'après le numéro ; un numéro tapé avec l'indicatif d'un autre pays change le pays.
  const reconnu = trouverMoyen(moyens, operateurDuNumero(pays, telephone));
  const slugReconnu = reconnu?.slug ?? "";
  useEffect(() => {
    const autrePays = paysDuNumero(telephone);
    if (autrePays && autrePays !== pays) {
      setPays(autrePays);
      return;
    }
    if (slugReconnu && !moyenChoisiALaMain.current) setMoyen(slugReconnu);
  }, [telephone, pays, slugReconnu]);

  // Suivi du paiement, toujours sur la même référence : toutes les 3 secondes pendant 2 minutes,
  // puis toutes les 10 secondes jusqu'à 15 minutes, et à chaque retour sur l'application.
  useEffect(() => {
    if (!suivi) return;
    let vivant = true;
    let enVol = false;
    let derniere = 0;
    const verifier = async () => {
      if (!vivant || enVol) return;
      if (Date.now() - suivi.depuis >= SUIVI_PAIEMENT_MS) {
        oublierPaiement();
        setErreur("Nous n'avons pas reçu la confirmation de ce paiement. Si le montant a été retiré, votre formule s'activera toute seule. Sinon, vous pouvez recommencer.");
        setEtape("echec");
        return;
      }
      enVol = true;
      derniere = Date.now();
      try {
        const r = await fetch(`/api/paiement?ref=${suivi.ref}&jeton=${encodeURIComponent(suivi.jeton)}`);
        const rep = (await r.json()) as { statut?: string };
        if (!vivant) return;
        if (rep.statut === "reussi") {
          await rafraichir();
          if (!vivant) return;
          setEtape("reussi");
          // La réduction du guide est utilisée : on ne la propose plus.
          oublierAchatGuide();
          setRemise(null);
          oublierPaiement();
        } else if (rep.statut === "echoue") {
          oublierPaiement();
          setErreur("Le paiement n'a pas abouti. Aucun montant n'a été retiré. Vous pouvez réessayer.");
          setEtape("echec");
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
  }, [suivi, rafraichir, oublierPaiement]);

  const formules = formulesAvecRemise(offre?.formules ?? [], remise);
  /** Prix normal d'une formule, à barrer quand la réduction du guide s'applique. */
  const prixNormal = (f: Formule) => {
    const n = offre?.formules.find((x) => x.code === f.code)?.prixFcfa;
    return n && n > f.prixFcfa ? fcfa(n) : undefined;
  };
  const reglages = offre?.reglages ?? REGLAGES_DEFAUT;
  const d = droits(reglages);
  const essentiel = formules.find((f) => f.niveau === 1);
  const durees = formules.filter((f) => f.niveau === 2).sort((a, b) => a.jours - b.jours);
  const complet = durees.find((f) => f.code === dureeComplet) ?? durees[0];
  const completMois = durees[0];
  /** Mois couverts par une formule (30 jours = 1 mois, 182 = 6, 365 = 12). */
  const mois = (f: Formule) => Math.max(1, Math.round(f.jours / 30.4));
  /** Ce que la durée fait gagner par rapport au mois payé chaque mois. */
  const economie = (f: Formule) => (completMois && f.code !== completMois.code ? Math.max(0, completMois.prixFcfa * mois(f) - f.prixFcfa) : 0);
  const formule = formules.find((f) => f.code === choisie);
  const niveau = s.abonnement?.niveau ?? 0;
  const situation = maintenant ? phraseSituation(s.abonnement ?? { acces: "EXPIRE", complet: false, niveau: 0, essaiFin: s.essaiFin, expireLe: null, completLe: null }, formules, maintenant) : null;
  const essaiEnCours = Boolean(maintenant && s.essaiFin && new Date(s.essaiFin).getTime() > maintenant.getTime());

  const moyenRetenu = moyens.find((o) => o.slug === moyen);
  const parCarte = moyenRetenu ? moyenRetenu.code === null : false;
  const numeroOk = telephone.replace(/\D/g, "").length >= 8;
  const codeDemande = Boolean(moyenRetenu?.otp) && !parCarte;
  const codeOk = !codeDemande || otp.trim().length >= 4;
  // Secondes restantes de la première attente (2 minutes) ; ensuite l'écran passe en attente longue.
  const reste = suivi ? Math.ceil((suivi.depuis + ATTENTE_COURTE * 1000 - horloge) / 1000) : 0;

  function choisir(f: Formule) {
    setChoisie(f.code);
    setErreur("");
    setEtape("choix");
    // Frank (18/11/2026) : choisir une formule ouvre une fenêtre qui montre les étapes à confirmer.
    setFenetre(true);
  }

  async function payer() {
    if (!formule || !moyenRetenu || envoi) return;
    setErreur("");
    setEnvoi(true);
    try {
      const { jetonDeConnexion } = await import("@/lib/travel/paiement-base");
      const jeton = await jetonDeConnexion();
      if (!jeton) throw new Error("Votre connexion a expiré. Reconnectez-vous puis réessayez.");
      const r = await fetch("/api/paiement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jeton,
          formule: formule.code,
          operateur: moyenRetenu.slug,
          pays,
          telephone,
          otp: codeDemande ? otp.trim() : undefined,
          ...(remise ? { guide_ref: remise.ref, guide_jeton: remise.jeton } : {}),
        }),
      });
      const rep = (await r.json().catch(() => null)) as { reference?: string; jeton?: string; lien?: string | null; erreur?: string; en_cours?: boolean; montant?: number } | null;
      // Un paiement du même compte est déjà en cours : le message du service est affiché tel quel.
      if (r.status === 409 && rep?.en_cours) {
        setErreur(rep.erreur || "Un paiement est déjà en cours pour ce compte. Patientez quelques minutes.");
        return;
      }
      if (!r.ok || !rep?.reference || !rep.jeton) throw new Error(rep?.erreur || "Le paiement n'a pas pu démarrer. Réessayez.");
      const lance: PaiementEnCours = {
        ref: rep.reference,
        jeton: rep.jeton,
        depuis: Date.now(),
        lien: rep.lien ?? null,
        compte: email ?? undefined,
        // Le montant réellement demandé par le relais (relu en base), pour le texte d'attente.
        montant: typeof rep.montant === "number" && rep.montant > 0 ? rep.montant : formule.prixFcfa,
        formule: formule.code,
      };
      try {
        localStorage.setItem(CLE_PAIEMENT, JSON.stringify(lance));
      } catch {
        // Stockage indisponible : le suivi marche quand même tant que la page reste ouverte.
      }
      setPayee(formule.nom);
      setHorloge(lance.depuis);
      setEtape("choix");
      setSuivi(lance);
    } catch (e) {
      setErreur(e instanceof Error && e.message && !/fetch/i.test(e.message) ? e.message : "Pas de connexion. Vérifiez votre réseau puis réessayez.");
    } finally {
      setEnvoi(false);
    }
  }

  const nomPayee = payee || formules.find((f) => f.code === suivi?.formule)?.nom || "";
  const bouton = (f: Formule) => (niveau === f.niveau ? `Prolonger ${f.nom}` : niveau === 1 && f.niveau === 2 ? `Passer à ${f.nom}` : `Choisir ${f.nom}`);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">Abonnement</p>
        <h1 className="titre-lueur text-[24px]">Tout votre dossier, jusqu&apos;au départ</h1>
      </div>

      {situation ? (
        <Carte phare className="flex items-center gap-3">
          <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", situation.ton === "termine" ? "bg-yellow-100 text-yellow-500" : "bg-green-100 text-green-700")}>
            {situation.ton === "actif" ? <ShieldCheck aria-hidden size={20} /> : situation.ton === "essai" ? <Clock aria-hidden size={20} /> : <Lock aria-hidden size={20} />}
          </span>
          <p className="min-w-0 text-[15px] text-ink">{situation.texte}</p>
        </Carte>
      ) : null}

      {etatOffre === "en-cours" ? <div className="carte h-[140px] animate-pulse rounded-carte" aria-busy /> : null}
      {etatOffre === "erreur" ? (
        <Carte className="flex flex-col items-start gap-2">
          <p className="text-petit text-ink">Pas de connexion : les formules n&apos;ont pas pu être chargées.</p>
          <Bouton variante="secondaire" onClick={() => setEssaiOffre((n) => n + 1)}>
            Réessayer
          </Bouton>
        </Carte>
      ) : null}

      {/* Frank (18/11/2026) : d'abord tous les avantages, ensuite seulement les prix. */}
      <Carte phare className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-mention font-bold uppercase tracking-[0.18em] text-green-700">
          <Crown aria-hidden size={16} /> Ce que vous débloquez
        </p>
        <h2 className="font-titre text-[20px] font-bold leading-snug text-ink">Tout {NOM}, de la première démarche jusqu&apos;au départ</h2>
        <ul className="flex flex-col gap-2.5">
          {[...d.essentiel.filter((x) => x.ouvert), ...d.complet.slice(1)].map((x) => (
            <li key={x.texte} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink">
              <CheckCircle2 aria-hidden size={19} className="mt-0.5 shrink-0 text-green-700" />
              <span>{x.texte}</span>
            </li>
          ))}
        </ul>
        <p className="text-petit text-ink-muted">Les prix sont juste en dessous. Rien ne se renouvelle tout seul.</p>
      </Carte>

      {offre ? (
        <div className="flex flex-col gap-3">
          {remise ? (
            <div className="rounded-carte border-2 border-dashed border-green-600 bg-green-50 p-4">
              <p className="text-mention font-bold uppercase tracking-[0.14em] text-green-700">Votre cadeau de lecteur</p>
              <p className="mt-1 text-[16px] font-semibold text-ink">
                -{remise.pourcentage} % sur votre formule, jusqu&apos;au {dateCourte(remise.jusquau)}
              </p>
              <p className="mt-1 text-petit text-ink-muted">
                Parce que vous avez le guide « {remise.titre} ». Le prix réduit est déjà affiché ci-dessous, une seule fois.
              </p>
            </div>
          ) : null}
          <p className="text-petit text-ink-muted">
            Trois niveaux. L&apos;essai de {reglages.joursEssai} jours ouvre tout ; ensuite vous choisissez. Rien ne se renouvelle tout seul.
          </p>
          <Niveau nom="Gratuit" prix={fcfa(0)} detail="après l'essai, sans formule" lignes={d.gratuit} badge={niveau === 0 && !essaiEnCours ? "Votre niveau" : undefined} />
          {essentiel ? (
            <Niveau nom={essentiel.nom} prix={fcfa(essentiel.prixFcfa)} barre={prixNormal(essentiel)} detail={duree(essentiel.jours)} lignes={d.essentiel} badge={niveau === 1 ? "Votre formule" : undefined}>
              <Bouton variante={choisie === essentiel.code ? "principal" : "secondaire"} onClick={() => choisir(essentiel)} aria-pressed={choisie === essentiel.code}>
                {bouton(essentiel)}
              </Bouton>
            </Niveau>
          ) : null}
          {complet ? (
            <Niveau nom="Complet" prix={fcfa(complet.prixFcfa)} barre={prixNormal(complet)} detail={duree(complet.jours)} lignes={d.complet} phare badge={niveau === 2 ? "Votre formule" : "Tout Smart TRAVEL"}>
              {durees.length > 1 ? (
                <div className="flex flex-col gap-2">
                  <p className="text-petit font-semibold text-ink">Durée</p>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Durée de la formule Complet">
                    {durees.map((f) => {
                      const actif = f.code === complet.code;
                      const gain = economie(f);
                      return (
                        <button
                          key={f.code}
                          type="button"
                          role="radio"
                          aria-checked={actif}
                          onClick={() => setDureeComplet(f.code)}
                          className={cx(
                            "flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-champ border px-1 py-2 text-center",
                            actif ? "border-green-700 bg-green-100" : "border-line bg-white",
                          )}
                        >
                          <span className="text-[14px] font-semibold text-ink">{mois(f) >= 12 ? `${Math.round(mois(f) / 12)} an` : `${mois(f)} mois`}</span>
                          <span className="montant text-mention text-ink-muted">{fcfa(f.prixFcfa)}</span>
                          {gain > 0 ? <span className="text-mention font-semibold text-green-700">−{fcfa(gain)}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                  {mois(complet) > 1 ? (
                    <p className="text-petit text-ink-muted">
                      Soit {fcfa(Math.round(complet.prixFcfa / mois(complet) / 10) * 10)} par mois
                      {economie(complet) > 0 ? <>, {fcfa(economie(complet))} de moins qu&apos;en payant chaque mois</> : null}. Payé une fois, rien ne se renouvelle tout seul.
                    </p>
                  ) : null}
                </div>
              ) : null}
              <Bouton variante={choisie === complet.code ? "principal" : "or"} onClick={() => choisir(complet)} aria-pressed={choisie === complet.code}>
                {bouton(complet)}
              </Bouton>
            </Niveau>
          ) : null}
          {formules.length === 0 ? (
            <Carte>
              <p className="text-petit text-ink">Les formules payantes ne sont pas en vente pour le moment.</p>
            </Carte>
          ) : null}
        </div>
      ) : null}

      <div ref={zonePaiement} className="scroll-mt-4">
        {etape === "reussi" ? (
          <Carte phare className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-[16px] font-semibold text-ink">
              <ShieldCheck aria-hidden size={20} className="shrink-0 text-green-700" /> Paiement reçu{nomPayee ? ` : votre formule ${nomPayee} est active` : ""}
            </p>
            {situation && situation.ton === "actif" ? <p className="text-petit text-ink-muted">{situation.texte}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href="/parcours" className="bouton-vert inline-flex min-h-[48px] flex-1 items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
                Ouvrir ma feuille de route
              </Link>
              <Link href="/conseiller" className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink">
                Poser une question au conseiller
              </Link>
            </div>
          </Carte>
        ) : suivi ? (
          // Tant qu'un paiement de moins de 15 minutes attend sa confirmation, le bouton « Payer » ne revient pas.
          <Carte className="flex flex-col gap-2">
            <TitreCarte droite={reste > 0 ? <span className="montant text-petit text-ink-muted">{reste} s</span> : undefined}>{reste > 0 ? "Validez sur votre téléphone" : "Paiement en attente de confirmation"}</TitreCarte>
            {suivi.lien ? (
              <>
                <p className="text-[15px] text-ink">Ouvrez la page de paiement sécurisée, payez, puis revenez ici : l&apos;activation est automatique.</p>
                <a href={suivi.lien} target="_blank" rel="noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
                  Ouvrir la page de paiement
                </a>
              </>
            ) : reste > 0 ? (
              <p className="text-[15px] text-ink">
                Une demande de paiement{suivi.montant ? ` de ${fcfa(suivi.montant)}` : ""} arrive sur votre téléphone. Tapez votre code secret Mobile Money pour confirmer.
              </p>
            ) : (
              <p className="text-[15px] text-ink">Nous n&apos;avons pas encore reçu la confirmation. Si vous avez validé sur votre téléphone, votre formule s&apos;activera toute seule.</p>
            )}
            <p className="text-petit text-ink-muted">
              {reste > 0
                ? "Ne fermez pas cette page : elle se met à jour toute seule."
                : "Cette page vérifie toutes les 10 secondes, pendant 15 minutes. Vous pouvez aussi revenir plus tard : votre formule apparaîtra à votre retour."}
            </p>
            <Bouton
              variante="secondaire"
              onClick={() => {
                oublierPaiement();
                setErreur("");
                setEtape("choix");
              }}
            >
              J&apos;ai annulé sur mon téléphone, recommencer
            </Bouton>
          </Carte>
        ) : formule && fenetre && typeof document !== "undefined" ? (
          createPortal(
            <div role="dialog" aria-modal="true" aria-label={`Payer la formule ${formule.nom}`} onClick={() => setFenetre(false)}
              className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(1,11,8,0.7)] backdrop-blur-sm sm:items-center sm:p-4">
              <div onClick={(e) => e.stopPropagation()} className="fenetre-monte relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-bg p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] shadow-carte sm:rounded-[2rem]">
                <button type="button" onClick={() => setFenetre(false)} aria-label="Fermer" className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-ink-muted">
                  <X aria-hidden size={18} />
                </button>
                <p className="pr-12 font-titre text-[20px] font-bold text-ink">Confirmez votre formule</p>
                <ol className="mb-3 mt-3 flex flex-col gap-2">
                  <li className="etape-paiement flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-green-600 text-on-green"><Check aria-hidden size={15} strokeWidth={3} /></span>
                    <span className="text-petit text-ink"><strong>1. {formule.nom}</strong> : {fcfa(formule.prixFcfa)} pour {duree(formule.jours)}, en une fois.</span>
                  </li>
                  <li className="etape-paiement flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-yellow-100 font-bold text-ink">2</span>
                    <span className="text-petit text-ink"><strong>2. Le numéro qui paie</strong> et le moyen de paiement, juste en dessous.</span>
                  </li>
                  <li className="etape-paiement flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line font-bold text-ink-muted">3</span>
                    <span className="text-petit text-ink"><strong>3. Vous validez sur votre téléphone</strong> : votre formule s&apos;ouvre toute seule.</span>
                  </li>
                </ol>
                  <Carte className="flex flex-col gap-3">
                    <TitreCarte droite={<span className="montant shrink-0 text-[15px] font-semibold text-ink">{fcfa(formule.prixFcfa)}</span>}>Payer la formule {formule.nom}</TitreCarte>
                    {niveau === 1 && formule.niveau === 2 ? (
                      <p className="rounded-champ bg-green-100 px-3 py-2 text-petit text-ink">
                        {formule.nom} s&apos;ouvre tout de suite pour {formule.jours} jours. Vos jours {essentiel?.nom ?? "Essentiel"} déjà payés ne sont pas perdus : ils reprennent ensuite.
                      </p>
                    ) : niveau === 2 && formule.niveau === 1 ? (
                      <p className="rounded-champ bg-green-100 px-3 py-2 text-petit text-ink">Ces {formule.jours} jours s&apos;ajoutent après la fin de votre formule {complet?.nom ?? "Complet"}.</p>
                    ) : essaiEnCours && s.essaiFin ? (
                      <p className="rounded-champ bg-green-100 px-3 py-2 text-petit text-ink">
                        Votre essai n&apos;est pas perdu : les {formule.jours} jours payés commencent à la fin de l&apos;essai, le {dateFr(s.essaiFin)}.
                      </p>
                    ) : null}
                    <label className="block">
                      <span className="mb-1 block text-petit font-medium text-ink">Pays du numéro de paiement</span>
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
                        {reconnu ? <span className="mt-1 block text-mention text-green-700">Opérateur reconnu d&apos;après le numéro : {reconnu.nom}.</span> : null}
                      </label>
                    ) : null}
                    <div>
                      <span className="mb-1 block text-petit font-medium text-ink">Moyen de paiement</span>
                      {moyens.length === 0 && chargementMoyens === "en-cours" ? (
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
                                moyenChoisiALaMain.current = true;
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
                    {erreur ? (
                      <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
                        {erreur}
                      </p>
                    ) : null}
                    <Bouton disabled={envoi || !moyenRetenu || (!parCarte && !numeroOk) || !codeOk} onClick={() => void payer()} className="min-h-[48px] text-[16px]">
                      {envoi ? "Un instant" : `Payer ${fcfa(formule.prixFcfa)}`}
                    </Bouton>
                    <p className="text-mention text-ink-muted">Paiement unique, sans renouvellement automatique.{emailAffiche(email) ? ` Compte : ${emailAffiche(email)}.` : ""}</p>
                  </Carte>
                      </div>
            </div>,
            document.body,
          )
        ) : formule ? (
          <Carte className="flex flex-col items-start gap-2">
            <p className="text-[15px] text-ink">Formule choisie : <strong>{formule.nom}</strong> ({fcfa(formule.prixFcfa)})</p>
            <Bouton onClick={() => setFenetre(true)}>Continuer le paiement</Bouton>
          </Carte>
        ) : etape === "echec" && erreur ? (
          <Carte>
            <p role="alert" className="text-petit text-danger">
              {erreur}
            </p>
          </Carte>
        ) : null}
      </div>

      <p className="text-mention text-ink-muted">
        Paiement par Orange Money, MTN MoMo, Wave ou carte bancaire selon le pays. Smart TRAVEL vous aide à préparer votre dossier ; la décision d&apos;accorder un visa appartient
        toujours au pays d&apos;arrivée.
      </p>
    </div>
  );
}
