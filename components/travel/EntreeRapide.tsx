"use client";

// Le formulaire du tunnel (demande de Frank, 16/11/2026) : « Valider », et la personne est dedans.
// Depuis le 01/12/2026 (Frank : « beaucoup ne savent pas ce qu'est une adresse e-mail ») : le NOM + le NUMÉRO
// WhatsApp suffisent aux voyageurs. Le compte est créé tout seul et s'active ensuite en rejoignant le groupe
// WhatsApp (page /activer, comme l'atelier Smart Gain). Les agences (avecNumero=false) gardent l'e-mail.
// Les anciens comptes entrent avec leur numéro, ou avec leur e-mail (« Entrer avec mon adresse e-mail »).
// Pas de mot de passe à choisir. Rien ici ne parle d'essai ni de gratuité : l'accès gratuit s'annonce une fois
// dans la plateforme.

import { useEffect, useId, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Bouton } from "@/components/ui/base";
import { INDICATIFS, indicatifDe, numeroWhatsApp } from "@/lib/travel/contact";
import { dernierEmail, dernierNumero, entrerAvecEmail, entrerAvecNomEtEmail, entrerAvecNumero, EMAIL_VALIDE, nomAccepte } from "@/lib/travel/entree";
import { FormulaireConnexion } from "./FormulaireConnexion";
import { inscriptionPixel } from "@/lib/travel/pixel";

const CHAMP =
  "min-h-[52px] w-full rounded-champ border border-line bg-white px-4 text-[16px] text-ink placeholder:text-ink-muted focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100";

type Etape = "saisie" | "retour" | "retour-email" | "existe" | "code" | "mot-de-passe";

export function EntreeRapide({
  surEntree,
  bouton = "Accéder à la plateforme",
  sombre = false,
  suiviPub = true,
  avecNumero = true,
}: {
  /** Voyageurs : nom + numéro WhatsApp, sans e-mail (Frank, 01/12/2026). Faux pour les agences : nom + e-mail. */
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
  const [dejaVu, setDejaVu] = useState("");
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");

  // L'indicatif proposé est celui du pays du visiteur (témoin posé par le tunnel), sinon le Cameroun.
  useEffect(() => {
    const vu = /(?:^|;\s*)tv_pays_visiteur=([A-Za-z]{2})/.exec(document.cookie)?.[1]?.toUpperCase();
    if (vu && INDICATIFS.some((p) => p.code === vu)) setPays(vu);
    // Voyageurs : le dernier numéro entré sur ce téléphone, sinon l'e-mail d'un ancien compte.
    setDejaVu((avecNumero && dernierNumero()) || dernierEmail());
  }, [avecNumero]);

  const etiquette = sombre ? "text-on-band" : "text-ink";
  const lien = sombre ? "text-yellow-500" : "text-green-700";

  /** Numéro lié à un compte protégé (payé, équipe) : la personne entre avec l'e-mail de ce compte. */
  function versEmail() {
    setErreur("");
    setInfo("Ce numéro est déjà lié à un compte. Entrez avec l'adresse e-mail de ce compte.");
    setEtape("retour-email");
  }

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    if (!nomAccepte(nom)) return setErreur("Écrivez votre nom.");
    if (avecNumero) {
      // Nom + numéro seulement : le compte est créé (ou retrouvé) d'après le numéro.
      const lu = numeroWhatsApp(pays, numero);
      if (lu.erreur !== null) return setErreur(lu.erreur);
      setEnCours(true);
      const r = await entrerAvecNumero(lu.numero, nom);
      setEnCours(false);
      if (r.etat === "entre") {
        if (suiviPub && r.nouveau) inscriptionPixel();
        return surEntree(r.nouveau);
      }
      if (r.etat === "email") return versEmail();
      return setErreur(r.message);
    }
    // Agences : nom + e-mail, comme avant.
    if (!EMAIL_VALIDE.test(email.trim())) return setErreur("Écrivez une adresse e-mail valide.");
    setEnCours(true);
    const r = await entrerAvecNomEtEmail(nom, email);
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

  // Frank (18/11/2026) : « J'ai déjà un compte » = sans mot de passe ni code (l'e-mail seul, ou le numéro seul).
  async function validerRetourEmail(e: React.FormEvent) {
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

  async function validerRetourNumero(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    const lu = numeroWhatsApp(pays, numero);
    if (lu.erreur !== null) return setErreur(lu.erreur);
    setEnCours(true);
    const r = await entrerAvecNumero(lu.numero);
    setEnCours(false);
    if (r.etat === "entre") return surEntree(false);
    if (r.etat === "email") return versEmail();
    setErreur(r.message);
  }

  // Frank (18/11/2026) : « on me redemande encore mes informations ». Sur un téléphone où la personne est déjà entrée,
  // un seul bouton la reconnecte (son numéro, ou l'e-mail d'un ancien compte).
  async function continuerAvec(valeur: string) {
    setErreur("");
    setEnCours(true);
    if (valeur.startsWith("+")) {
      const r = await entrerAvecNumero(valeur);
      setEnCours(false);
      if (r.etat === "entre") return surEntree(false);
      if (r.etat === "email") return versEmail();
      return setErreur(r.message);
    }
    setEmail(valeur);
    const r = await entrerAvecEmail(valeur);
    setEnCours(false);
    if (r.etat === "entre") return surEntree(false);
    if (r.etat === "existe") return setEtape(r.authenticator ? "code" : "mot-de-passe");
    setErreur(r.message);
  }

  const alerte = erreur ? (
    <p role="alert" className={sombre ? "rounded-champ bg-danger p-3 text-petit text-on-danger" : "rounded-champ border border-danger p-3 text-petit text-danger"}>
      {erreur}
    </p>
  ) : null;

  const boutonEnvoi = (texte: string) => (
    <Bouton type="submit" disabled={enCours} className="min-h-[56px] w-full text-[17px]">
      {enCours ? <Loader2 aria-hidden size={20} className="animate-spin" /> : null}
      {enCours ? "Un instant" : texte}
      {enCours ? null : <ArrowRight aria-hidden size={20} />}
    </Bouton>
  );

  const champNumero = (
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
  );

  const champEmail = (suffixe: string, enter: "go" | "next") => (
    <div>
      <label htmlFor={`${id}-${suffixe}`} className={`mb-1 block text-petit font-medium ${etiquette}`}>
        Votre adresse e-mail
      </label>
      <input
        id={`${id}-${suffixe}`}
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint={enter}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setErreur("");
        }}
        placeholder="vous@exemple.com"
        className={CHAMP}
      />
    </div>
  );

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

  // Retour par le numéro (voyageurs) ; les anciens comptes peuvent encore entrer avec leur e-mail.
  if (etape === "retour" && avecNumero) {
    return (
      <form onSubmit={validerRetourNumero} noValidate className="flex w-full flex-col gap-3 text-left">
        {champNumero}
        {alerte}
        {boutonEnvoi("Entrer")}
        <div className="flex flex-wrap justify-center gap-x-5">
          <button type="button" onClick={() => { setErreur(""); setInfo(""); setEtape("retour-email"); }} className={`min-h-[44px] text-petit font-medium underline ${lien}`}>
            Entrer avec mon adresse e-mail
          </button>
          <button type="button" onClick={() => { setErreur(""); setEtape("saisie"); }} className={`min-h-[44px] text-petit font-medium underline ${lien}`}>
            Je n&apos;ai pas encore de compte
          </button>
        </div>
      </form>
    );
  }

  if (etape === "retour" || etape === "retour-email") {
    return (
      <form onSubmit={validerRetourEmail} noValidate className="flex w-full flex-col gap-3 text-left">
        {info ? <p className={`text-[15px] leading-relaxed ${etiquette}`}>{info}</p> : null}
        {champEmail("email-retour", "go")}
        {alerte}
        {boutonEnvoi("Entrer")}
        <button
          type="button"
          onClick={() => {
            setErreur("");
            setInfo("");
            setEtape("saisie");
          }}
          className={`min-h-[44px] text-center text-petit font-medium underline ${lien}`}
        >
          {avecNumero ? "Retour" : "Je n'ai pas encore de compte"}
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

  return (
    <form onSubmit={valider} noValidate className="flex w-full flex-col gap-3 text-left">
      {dejaVu ? (
        <div className="flex flex-col gap-2">
          <Bouton type="button" disabled={enCours} onClick={() => void continuerAvec(dejaVu)} className="min-h-[56px] w-full text-[16px]">
            {enCours ? <Loader2 aria-hidden size={20} className="animate-spin" /> : null}
            <span className="montant min-w-0 truncate">Continuer avec {dejaVu}</span>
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
      {avecNumero ? champNumero : champEmail("email", "go")}
      {alerte}
      {boutonEnvoi(bouton)}
      <button
        type="button"
        onClick={() => {
          setErreur("");
          setEtape("retour");
        }}
        className={`min-h-[44px] text-center text-petit font-medium underline ${lien}`}
      >
        J&apos;ai déjà un compte
      </button>
    </form>
  );
}
