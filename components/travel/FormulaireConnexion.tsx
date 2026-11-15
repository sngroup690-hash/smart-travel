"use client";

// Connexion et création de compte par e-mail + mot de passe .
// Les comptes sont les mêmes que ceux de Smart Book : un seul compte pour tous les Smart.

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Bouton, cx } from "@/components/ui/base";

// La liaison avec la base est chargée après le premier affichage :
// l'écran de connexion apparaît plus vite sur un petit téléphone.
const liaison = () => import("@/lib/supabase");

type Mode = "connexion" | "creation";

const CHAMP =
  "min-h-[48px] w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink placeholder:text-ink-muted";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function FormulaireConnexion({ surConnecte }: { surConnecte: () => void }) {
  const [mode, setMode] = useState<Mode>("connexion");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");

  const assezLong = motDePasse.length >= 8;

  async function envoyer(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur("");
    setInfo("");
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
        const { data, error } = await base.auth.signUp({ email: adresse, password: motDePasse });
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
