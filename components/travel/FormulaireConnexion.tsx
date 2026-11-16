"use client";

// Connexion et création de compte par e-mail + mot de passe .
// Les comptes sont les mêmes que ceux de Smart Book : un seul compte pour tous les Smart.
// À la création, le nom et le numéro WhatsApp sont demandés (fiche de contact) et rangés dans le compte.

import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Bouton, cx } from "@/components/ui/base";
import { indicatifDe } from "@/lib/travel/contact";
import { ChampsContact, lireSaisie, saisieDepuis, type SaisieContact } from "./FicheContact";
import { useSession } from "./Session";

// La liaison avec la base est chargée après le premier affichage :
// l'écran de connexion apparaît plus vite sur un petit téléphone.
const liaison = () => import("@/lib/supabase");

type Mode = "connexion" | "creation";

const CHAMP =
  "min-h-[48px] w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink placeholder:text-ink-muted";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function FormulaireConnexion({ surConnecte, emailDepart = "" }: { surConnecte: () => void; emailDepart?: string }) {
  const [mode, setMode] = useState<Mode>("connexion");
  const [email, setEmail] = useState(emailDepart);
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const paysDepart = useSession().reponses.paysDepart;
  const [contact, setContact] = useState<SaisieContact>(() => saisieDepuis("", "", paysDepart));
  const paysChoisi = useRef(false);

  // Le pays du numéro suit le pays de départ du questionnaire, tant que la personne n'a pas choisi elle-même.
  useEffect(() => {
    if (!paysChoisi.current) setContact((c) => ({ ...c, pays: indicatifDe(paysDepart).code }));
  }, [paysDepart]);

  const assezLong = motDePasse.length >= 8;

  async function envoyer(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur("");
    setInfo("");
    const fiche = mode === "creation" ? lireSaisie(contact) : null;
    if (fiche && fiche.erreur !== null) return setErreur(fiche.erreur);
    const adresse = email.trim().toLowerCase();
    if (!EMAIL.test(adresse)) return setErreur("Saisissez une adresse e-mail valide.");
    if (mode === "creation" && !assezLong) return setErreur("Choisissez un mot de passe d'au moins 8 caractères.");
    if (!motDePasse) return setErreur("Saisissez votre mot de passe.");

    setEnCours(true);
    // Le chargement de la liaison est dans le « try » : s'il échoue (réseau coupé), le bouton redevient utilisable.
    let enClair: ((e: unknown) => string) | null = null;
    try {
      const { supabase, messageErreur } = await liaison();
      enClair = messageErreur;
      const base = await supabase();
      if (mode === "connexion") {
        const { error } = await base.auth.signInWithPassword({ email: adresse, password: motDePasse });
        if (error) throw error;
        surConnecte();
      } else {
        // Le nom et le numéro vont dans le compte : le profil est créé avec eux dès la première connexion.
        // « source » dit au Smart CRM que la personne vient de Smart TRAVEL.
        const { data, error } = await base.auth.signUp({
          email: adresse,
          password: motDePasse,
          options: { data: { nom: fiche?.nom ?? "", telephone: fiche?.telephone ?? "", source: "smarttravel" } },
        });
        if (error) throw error;
        if (data.session) surConnecte();
        else if (data.user && data.user.identities && data.user.identities.length === 0) {
          setMode("connexion");
          setErreur("Ce compte existe déjà. Connectez-vous avec cet e-mail.");
        } else {
          setInfo("Compte créé. Ouvrez l'e-mail que nous venons d'envoyer et touchez le lien, puis revenez vous connecter.");
          setMode("connexion");
        }
      }
    } catch (e) {
      setErreur(enClair ? enClair(e) : "Pas de connexion. Vérifiez votre réseau puis réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={envoyer} noValidate className="flex w-full flex-col gap-4 text-left">
      <div role="group" aria-label="Connexion ou création de compte" className="grid grid-cols-2 gap-1 rounded-champ bg-bg p-1">
        {(
          [
            ["connexion", "Se connecter"],
            ["creation", "Créer un compte"],
          ] as const
        ).map(([valeur, nom]) => (
          <button
            key={valeur}
            type="button"
            aria-pressed={mode === valeur}
            onClick={() => {
              setMode(valeur);
              setErreur("");
            }}
            className={cx(
              "min-h-[44px] truncate rounded-[10px] px-2 text-petit font-semibold",
              mode === valeur ? "bg-white text-green-700 shadow-carte" : "text-ink-muted",
            )}
          >
            {nom}
          </button>
        ))}
      </div>

      {mode === "creation" ? (
        <ChampsContact
          valeur={contact}
          surChangement={(v) => {
            if (v.pays !== contact.pays) paysChoisi.current = true;
            setContact(v);
            setErreur("");
          }}
          prefixe="co"
        />
      ) : null}

      <div>
        <label htmlFor="co-email" className="mb-1 block text-petit font-medium text-ink">
          Adresse e-mail
        </label>
        <input
          id="co-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@exemple.com"
          className={CHAMP}
        />
      </div>

      <div>
        <label htmlFor="co-mdp" className="mb-1 block text-petit font-medium text-ink">
          Mot de passe
        </label>
        <div className="relative">
          <input
            id="co-mdp"
            type={visible ? "text" : "password"}
            autoComplete={mode === "connexion" ? "current-password" : "new-password"}
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            aria-describedby={mode === "creation" ? "co-mdp-aide" : undefined}
            className={cx(CHAMP, "pr-12")}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={visible}
            className="absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-[10px] text-ink-muted"
          >
            {visible ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
          </button>
        </div>
        {mode === "creation" ? (
          <p id="co-mdp-aide" className={cx("mt-1 flex items-center gap-1 text-petit", assezLong ? "text-green-700" : "text-ink-muted")}>
            {assezLong ? <Check aria-hidden size={16} /> : null}
            {assezLong ? "Longueur suffisante" : `Au moins 8 caractères (encore ${8 - motDePasse.length})`}
          </p>
        ) : (
          <p className="mt-1 text-petit">
            <a
              href="https://www.smartbookcm.com/mot-de-passe-oublie"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center font-medium text-green-700 underline"
            >
              Mot de passe oublié
            </a>
          </p>
        )}
      </div>

      {erreur ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
          {erreur}
        </p>
      ) : null}
      {info ? (
        <p role="status" className="rounded-champ bg-green-100 p-3 text-petit text-ink">
          {info}
        </p>
      ) : null}

      <Bouton type="submit" disabled={enCours} className="min-h-[48px] w-full text-[16px]">
        {enCours ? "Un instant" : mode === "connexion" ? "Se connecter" : "Créer mon compte"}
      </Bouton>

      <p className="text-center text-mention text-ink-muted">
        Vous avez déjà un compte Smart Book ? Utilisez le même e-mail et le même mot de passe.
      </p>
    </form>
  );
}
