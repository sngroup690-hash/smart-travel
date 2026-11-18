"use client";

// Le formulaire du tunnel (demande de Frank, 16/11/2026) : nom + e-mail, « Valider », et la personne est dedans.
// Pas de mot de passe à choisir, pas d'e-mail à ouvrir. Rien ici ne parle d'essai ni de gratuité : l'accès
// gratuit s'annonce une fois dans la plateforme.
// Un e-mail qui a déjà un compte Smart reçoit un code à 6 chiffres (ou la personne tape son mot de passe).

import { useEffect, useId, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Bouton } from "@/components/ui/base";
import { INDICATIFS, indicatifDe, numeroWhatsApp } from "@/lib/travel/contact";
import { dernierEmail, entrerAvecEmail, entrerAvecNomEtEmail, EMAIL_VALIDE, nomAccepte } from "@/lib/travel/entree";
import { FormulaireConnexion } from "./FormulaireConnexion";
import { inscriptionPixel } from "@/lib/travel/pixel";

const CHAMP =
  "min-h-[52px] w-full rounded-champ border border-line bg-white px-4 text-[16px] text-ink placeholder:text-ink-muted focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100";

type Etape = "saisie" | "retour" | "existe" | "code" | "mot-de-passe";

export function EntreeRapide({
  surEntree,
  bouton = "Accéder à la plateforme",
  sombre = false,
  suiviPub = true,
  avecNumero = true,
}: {
  /** Numéro WhatsApp obligatoire (demande de Frank, 17/11/2026). Faux pour les agences : leur fiche le demande. */
  avecNumero?: boolean;
  /** Appelé quand la session est ouverte ; « nouveau » est vrai si le compte vient d'être créé. */
  surEntree: (nouveau: boolean) => void;
  bouton?: string;
  /** Texte clair sur fond sombre (page du tunnel). */
  sombre?: boolean;
  /** Compter l'inscription pour les campagnes Meta (faux pour les agences : ce ne sont pas des voyageurs). */
  suiviPub?: boolean;
}) {
  const id = useId();
  const [etape, setEtape] = useState<Etape>("saisie");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pays, setPays] = useState("CM");
  const [numero, setNumero] = useState("");
  const [enCours, setEnCours] = useState(false);

  // L'indicatif proposé est celui du pays du visiteur (témoin posé par le tunnel), sinon le Cameroun.
  useEffect(() => {
    const vu = /(?:^|;\s*)tv_pays_visiteur=([A-Za-z]{2})/.exec(document.cookie)?.[1]?.toUpperCase();
    if (vu && INDICATIFS.some((p) => p.code === vu)) setPays(vu);
    setDejaVu(dernierEmail());
  }, []);
  const [dejaVu, setDejaVu] = useState("");
  const [erreur, setErreur] = useState("");
  const etiquette = sombre ? "text-on-band" : "text-ink";
  const lien = sombre ? "text-yellow-500" : "text-green-700";

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    if (!nomAccepte(nom)) return setErreur("Écrivez votre nom.");
    if (!EMAIL_VALIDE.test(email.trim())) return setErreur("Écrivez une adresse e-mail valide.");
    let telephone = "";
    if (avecNumero) {
      const lu = numeroWhatsApp(pays, numero);
      if (lu.erreur !== null) return setErreur(lu.erreur);
      telephone = lu.numero;
    }
    setEnCours(true);
    const r = await entrerAvecNomEtEmail(nom, email, telephone);
    setEnCours(false);
    if (r.etat === "entre") {
      if (suiviPub) inscriptionPixel();
      return surEntree(true);
    }
    if (r.etat === "existe") return setEtape(r.authenticator ? "code" : "mot-de-passe");
    setErreur(r.message);
  }

  // Équipe et comptes avec Authenticator : le code de l'application (Frank, 18/11/2026 : plus de code par e-mail).
  async function validerCode(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    if (code.replace(/\D/g, "").length !== 6) return setErreur("Le code a 6 chiffres.");
    setEnCours(true);
    const r = await entrerAvecEmail(email, code);
    setEnCours(false);
    if (r.etat === "entre") return surEntree(false);
    setErreur(r.etat === "erreur" ? r.message : "Code incorrect.");
  }

  const alerte = erreur ? (
    <p role="alert" className={sombre ? "rounded-champ bg-danger p-3 text-petit text-on-danger" : "rounded-champ border border-danger p-3 text-petit text-danger"}>
      {erreur}
    </p>
  ) : null;

  if (etape === "mot-de-passe") {
    return (
      <div className={sombre ? "rounded-carte bg-white p-4 text-left" : "text-left"}>
        <FormulaireConnexion emailDepart={email} surConnecte={() => surEntree(false)} />
        <button type="button" onClick={() => setEtape("saisie")} className="mt-3 min-h-[44px] w-full text-center text-petit font-medium text-green-700 underline">
          Retour
        </button>
      </div>
    );
  }

  // Frank (18/11/2026) : « J'ai déjà un compte » = l'e-mail seul, sans mot de passe ni code.
  async function validerRetour(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    if (!EMAIL_VALIDE.test(email.trim())) return setErreur("Écrivez une adresse e-mail valide.");
    setEnCours(true);
    const r = await entrerAvecEmail(email);
    setEnCours(false);
    if (r.etat === "entre") return surEntree(false);
    if (r.etat === "existe") return setEtape(r.authenticator ? "code" : "mot-de-passe");
    setErreur(r.message);
  }

  if (etape === "retour") {
    return (
      <form onSubmit={validerRetour} noValidate className="flex w-full flex-col gap-3 text-left">
        <div>
          <label htmlFor={`${id}-email-retour`} className={`mb-1 block text-petit font-medium ${etiquette}`}>
            Votre adresse e-mail
          </label>
          <input
            id={`${id}-email-retour`}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErreur("");
            }}
            placeholder="vous@exemple.com"
            className={CHAMP}
          />
        </div>
        {alerte}
        <Bouton type="submit" disabled={enCours} className="min-h-[56px] w-full text-[17px]">
          {enCours ? <Loader2 aria-hidden size={20} className="animate-spin" /> : null}
          {enCours ? "Un instant" : "Entrer"}
          {enCours ? null : <ArrowRight aria-hidden size={20} />}
        </Bouton>
        <button type="button" onClick={() => setEtape("saisie")} className={`min-h-[44px] text-center text-petit font-medium underline ${lien}`}>
          Je n&apos;ai pas encore de compte
        </button>
      </form>
    );
  }

  if (etape === "existe" || etape === "code") {
    return (
      <form onSubmit={validerCode} noValidate className="flex w-full flex-col gap-3 text-left">
        <p className={`text-[15px] leading-relaxed ${etiquette}`}>
          Ce compte est protégé (<strong className="break-all">{email.trim().toLowerCase()}</strong>). Ouvrez votre application Authenticator et tapez le code à 6 chiffres affiché pour Smart.
        </p>
        <label htmlFor={`${id}-code`} className={`text-petit font-medium ${etiquette}`}>
          Code de l&apos;application Authenticator
        </label>
        <input
          id={`${id}-code`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="123456"
          className={`${CHAMP} montant tracking-[0.3em]`}
        />
        {alerte}
        <Bouton type="submit" disabled={enCours} className="w-full">
          {enCours ? <Loader2 aria-hidden size={18} className="animate-spin" /> : null}
          Ouvrir mon compte
        </Bouton>
        <div className="flex flex-wrap justify-center gap-x-5">
          <button type="button" onClick={() => setEtape("mot-de-passe")} className={`min-h-[44px] text-petit font-medium underline ${lien}`}>
            J&apos;ai un mot de passe
          </button>
          <button
            type="button"
            onClick={() => {
              setEtape("saisie");
              setErreur("");
              setCode("");
            }}
            className={`min-h-[44px] text-petit font-medium underline ${lien}`}
          >
            Changer d&apos;e-mail
          </button>
        </div>
      </form>
    );
  }

  // Frank (18/11/2026) : « on me redemande encore mes informations ». Sur un téléphone où la personne est déjà entrée,
  // un seul bouton la reconnecte (l'e-mail seul ouvre un compte client).
  async function continuerAvec(adresse: string) {
    setErreur("");
    setEmail(adresse);
    setEnCours(true);
    const r = await entrerAvecEmail(adresse);
    setEnCours(false);
    if (r.etat === "entre") return surEntree(false);
    if (r.etat === "existe") return setEtape(r.authenticator ? "code" : "mot-de-passe");
    setErreur(r.message);
  }

  return (
    <form onSubmit={valider} noValidate className="flex w-full flex-col gap-3 text-left">
      {dejaVu ? (
        <div className="flex flex-col gap-2">
          <Bouton type="button" disabled={enCours} onClick={() => void continuerAvec(dejaVu)} className="min-h-[56px] w-full text-[16px]">
            {enCours ? <Loader2 aria-hidden size={20} className="animate-spin" /> : null}
            <span className="min-w-0 truncate">Continuer avec {dejaVu}</span>
            {enCours ? null : <ArrowRight aria-hidden size={20} />}
          </Bouton>
          <p className={`text-center text-mention ${sombre ? "text-on-band/70" : "text-ink-muted"}`}>Ou une autre personne :</p>
        </div>
      ) : null}
      <div>
        <label htmlFor={`${id}-nom`} className={`mb-1 block text-petit font-medium ${etiquette}`}>
          Votre nom
        </label>
        <input
          id={`${id}-nom`}
          data-entree-nom
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
          value={nom}
          onChange={(e) => {
            setNom(e.target.value);
            setErreur("");
          }}
          placeholder="Prénom et nom"
          className={CHAMP}
        />
      </div>
      <div>
        <label htmlFor={`${id}-email`} className={`mb-1 block text-petit font-medium ${etiquette}`}>
          Votre adresse e-mail
        </label>
        <input
          id={`${id}-email`}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErreur("");
          }}
          placeholder="vous@exemple.com"
          className={CHAMP}
        />
      </div>
      {avecNumero ? (
        <div>
          <label htmlFor={`${id}-numero`} className={`mb-1 block text-petit font-medium ${etiquette}`}>
            Votre numéro WhatsApp
          </label>
          <div className="flex items-stretch gap-2">
            <select
              aria-label="Pays de votre numéro WhatsApp"
              value={pays}
              onChange={(e) => {
                setPays(e.target.value);
                setErreur("");
              }}
              className={`${CHAMP} montant !w-[104px] shrink-0 !px-2`}
            >
              {INDICATIFS.map((p) => (
                <option key={p.code} value={p.code}>
                  +{p.indicatif} {p.nom}
                </option>
              ))}
            </select>
            <input
              id={`${id}-numero`}
              data-entree-numero
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              enterKeyHint="go"
              maxLength={24}
              value={numero}
              onChange={(e) => {
                setNumero(e.target.value);
                setErreur("");
              }}
              placeholder={indicatifDe(pays).code === "CM" ? "6 77 12 34 56" : "Votre numéro"}
              className={`${CHAMP} min-w-0 flex-1`}
            />
          </div>
        </div>
      ) : null}
      {alerte}
      <Bouton type="submit" disabled={enCours} className="min-h-[56px] w-full text-[17px]">
        {enCours ? <Loader2 aria-hidden size={20} className="animate-spin" /> : null}
        {enCours ? "Un instant" : bouton}
        {enCours ? null : <ArrowRight aria-hidden size={20} />}
      </Bouton>
      <button type="button" onClick={() => setEtape("retour")} className={`min-h-[44px] text-center text-petit font-medium underline ${lien}`}>
        J&apos;ai déjà un compte
      </button>
    </form>
  );
}
