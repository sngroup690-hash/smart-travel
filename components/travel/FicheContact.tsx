"use client";

// Fiche de contact : le nom et le numéro WhatsApp (avec l'indicatif du pays).
// Ils sont demandés à la création du compte ; un compte qui n'en a pas encore voit une fenêtre
// qui les demande avant de continuer. Le numéro sert à l'équipe pour accompagner la personne.

import { useState } from "react";
import { emailAffiche } from "@/lib/travel/entree";
import { MessageCircle } from "lucide-react";
import { Bouton } from "@/components/ui/base";
import { INDICATIFS, decouperNumero, indicatifDe, nomPropre, nomValide, numeroWhatsApp } from "@/lib/travel/contact";
import { Logo } from "./Coque";
import { useSession } from "./Session";

const CHAMP = "min-h-[48px] w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink placeholder:text-ink-muted";

export type SaisieContact = { nom: string; pays: string; numero: string };

/** Saisie de départ : ce qu'on sait déjà (profil, compte SMART), dans le pays de départ de la personne. */
export function saisieDepuis(nom: string | null | undefined, telephone: string | null | undefined, paysDepart: string | null | undefined): SaisieContact {
  const { code, local } = decouperNumero(telephone, indicatifDe(paysDepart).code);
  return { nom: nomPropre(nom ?? ""), pays: code, numero: local };
}

/** Contrôle la saisie. Rend le nom et le numéro prêts à être gardés, ou le message à afficher. */
export function lireSaisie(s: SaisieContact): { nom: string; telephone: string; erreur: null } | { nom: null; telephone: null; erreur: string } {
  if (!nomValide(s.nom)) return { nom: null, telephone: null, erreur: "Indiquez votre nom." };
  const lu = numeroWhatsApp(s.pays, s.numero);
  if (lu.erreur !== null) return { nom: null, telephone: null, erreur: lu.erreur };
  return { nom: nomPropre(s.nom), telephone: lu.numero, erreur: null };
}

/** Les trois cases : nom, pays du numéro, numéro. `prefixe` rend les identifiants uniques quand deux formulaires cohabitent. */
export function ChampsContact({ valeur, surChangement, prefixe }: { valeur: SaisieContact; surChangement: (v: SaisieContact) => void; prefixe: string }) {
  const pays = indicatifDe(valeur.pays);
  return (
    <>
      <div>
        <label htmlFor={`${prefixe}-nom`} className="mb-1 block text-petit font-medium text-ink">
          Votre nom
        </label>
        <input
          id={`${prefixe}-nom`}
          type="text"
          autoComplete="name"
          autoCapitalize="words"
          maxLength={80}
          value={valeur.nom}
          onChange={(e) => surChangement({ ...valeur, nom: e.target.value })}
          placeholder="Prénom et nom"
          className={CHAMP}
        />
      </div>
      <div>
        <label htmlFor={`${prefixe}-pays`} className="mb-1 block text-petit font-medium text-ink">
          Pays de votre numéro WhatsApp
        </label>
        <select id={`${prefixe}-pays`} value={valeur.pays} onChange={(e) => surChangement({ ...valeur, pays: e.target.value })} className={CHAMP}>
          {INDICATIFS.map((p) => (
            <option key={p.code} value={p.code}>
              {p.nom} (+{p.indicatif})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${prefixe}-numero`} className="mb-1 block text-petit font-medium text-ink">
          Numéro WhatsApp
        </label>
        <div className="flex items-stretch gap-2">
          {/* L'indicatif est rappelé devant la case : la personne voit qu'elle n'a pas à le retaper. */}
          <span aria-hidden className="montant flex min-h-[48px] shrink-0 items-center rounded-champ border border-line px-3 text-[16px] text-ink-muted">
            +{pays.indicatif}
          </span>
          <input
            id={`${prefixe}-numero`}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            maxLength={24}
            value={valeur.numero}
            onChange={(e) => surChangement({ ...valeur, numero: e.target.value })}
            placeholder={pays.code === "CM" ? "6 77 12 34 56" : "Votre numéro"}
            aria-describedby={`${prefixe}-numero-aide`}
            className="min-h-[48px] min-w-0 flex-1 rounded-champ border border-line bg-white px-3 text-[16px] text-ink placeholder:text-ink-muted"
          />
        </div>
        <p id={`${prefixe}-numero-aide`} className="mt-1 text-mention text-ink-muted">
          Votre pays n&apos;est pas dans la liste ? Tapez le numéro complet, avec « + » et l&apos;indicatif.
        </p>
      </div>
    </>
  );
}

/** Le formulaire complet, avec son bouton. Sert à la fenêtre d'arrivée et à la page Profil. */
export function FormulaireContact({ titreBouton, surFini }: { titreBouton: string; surFini?: () => void }) {
  const s = useSession();
  const [saisie, setSaisie] = useState<SaisieContact>(() => saisieDepuis(s.nom || s.nomCompte, s.telephone || s.telephoneCompte, s.reponses.paysDepart));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function envoyer(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur("");
    const lu = lireSaisie(saisie);
    if (lu.erreur !== null) return setErreur(lu.erreur);
    setEnCours(true);
    const refus = await s.enregistrerContact(lu.nom, lu.telephone);
    setEnCours(false);
    if (refus) setErreur(refus);
    else surFini?.();
  }

  return (
    <form onSubmit={envoyer} noValidate className="flex w-full flex-col gap-4 text-left">
      <ChampsContact
        valeur={saisie}
        surChangement={(v) => {
          setSaisie(v);
          setErreur("");
        }}
        prefixe="fc"
      />
      {erreur ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
          {erreur}
        </p>
      ) : null}
      <Bouton type="submit" disabled={enCours} className="min-h-[48px] w-full text-[16px]">
        {enCours ? "Un instant" : titreBouton}
      </Bouton>
    </form>
  );
}

/** Écran affiché à la place de l'espace personnel tant que le nom ou le numéro manque. */
export function FenetreContact() {
  const s = useSession();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo taille={56} />
        <h1 className="titre-lueur text-[24px]">Comment vous joindre ?</h1>
        <p className="text-petit text-ink-muted">
          Avant de continuer, indiquez votre nom et votre numéro WhatsApp. Notre équipe s&apos;en sert pour vous accompagner dans votre projet de départ.
        </p>
      </div>
      <div className="carte rounded-carte p-4">
        <FormulaireContact titreBouton="Continuer" />
      </div>
      <p className="text-center text-mention text-ink-muted">
        <MessageCircle aria-hidden size={14} className="mr-1 inline-block align-[-2px]" />
        Votre numéro n&apos;est ni vendu ni publié.{emailAffiche(s.email) ? ` Compte : ${emailAffiche(s.email)}` : ""}
      </p>
      <button type="button" onClick={() => void s.seDeconnecter()} className="mx-auto min-h-[44px] text-petit font-medium text-green-700 underline">
        Me déconnecter
      </button>
    </main>
  );
}
