"use client";

// Le profil candidat (Frank, 13/12/2026 : « un profil comme dans Smart Job et Smart Foods ») : photo, métier, expérience,
// diplôme, langues, compétences, pays visés, disponibilité, et le lien vers le CV. Barre « profil complété à 70 % ».
// Diplôme, expérience et langues sont ceux du questionnaire : ils s'affichent déjà remplis et se modifient ici.
// Le métier et les compétences servent à classer les offres d'emploi « pour vous ».

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Camera, FileText, Pencil, Plus, UserRound, X } from "lucide-react";
import { Bouton, Carte, Progression, cx } from "@/components/ui/base";
import { Feuille } from "@/components/ui/Feuille";
import { prenom } from "@/lib/travel/admin";
import { DISPONIBILITES, completion, nettoyerCarriere, paysEffectifs, type Carriere, type Disponibilite } from "@/lib/travel/carriere";
import { DESTINATIONS, DIPLOMES, LANGUES, destination as trouverDestination } from "@/lib/travel/pays";
import type { Diplome } from "@/lib/travel/types";
import { Avatar } from "./Avatar";
import { useSession } from "./Session";
import { reduirePhoto, useCarriere } from "./useCarriere";

function useCompletion() {
  const s = useSession();
  const p = useCarriere();
  return { ...p, completion: useMemo(() => completion(p.carriere, p.photo, s.reponses, p.cvAvance), [p.carriere, p.photo, s.reponses, p.cvAvance]) };
}

/** Résumé pour l'accueil : la photo, le pourcentage et ce qui manque. Disparaît quand le profil est complet. */
export function ResumeProfil() {
  const s = useSession();
  const { pret, completion: c, carriere } = useCompletion();
  if (!pret || !s.userId || c.pourcent >= 100) return null;
  return (
    <Link href="/profil#profil-candidat" className="carte touche flex items-center gap-3 rounded-carte p-4 transition hover:border-green-600">
      <Avatar taille={48} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">
          Votre profil est complété à <span className="montant text-green-700">{c.pourcent} %</span>
        </span>
        <span className="mt-1.5 block">
          <Progression valeur={c.pourcent / 100} couleur={c.pourcent >= 70 ? "vert" : "jaune"} libelle="Profil complété" />
        </span>
        <span className="mt-1.5 block text-petit text-ink-muted">
          {carriere.metier ? `Ajoutez ${c.manque.slice(0, 2).join(" et ")} : les offres vous ressembleront davantage.` : "Dites-nous votre métier : nous mettons en avant les offres qui vous correspondent."}
        </span>
      </span>
      <ArrowRight aria-hidden size={18} className="shrink-0 text-ink-muted" />
    </Link>
  );
}

function Ligne({ nom, valeur }: { nom: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
      <dt className="shrink-0 text-petit text-ink-muted">{nom}</dt>
      <dd className={cx("min-w-0 text-right text-[15px]", valeur ? "text-ink" : "text-ink-muted")}>{valeur || "À compléter"}</dd>
    </div>
  );
}

/** La carte « Mon profil » de la page Profil, avec la fenêtre pour le modifier. */
export function CarteProfilCandidat() {
  const s = useSession();
  const p = useCompletion();
  const [edition, setEdition] = useState(false);
  const r = s.reponses;
  const c = p.completion;
  const pays = paysEffectifs(p.carriere, r.destination).map((code) => trouverDestination(code)?.nom ?? code);
  const dispo = DISPONIBILITES.find((d) => d.code === p.carriere.disponibilite)?.nom ?? "";

  // Arrivée par « Compléter mon profil » (accueil, emploi) : la fenêtre s'ouvre directement.
  useEffect(() => {
    if (window.location.hash === "#modifier-profil") setEdition(true);
  }, []);

  return (
    <Carte phare id="profil-candidat" className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar taille={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-titre text-[18px] font-semibold text-ink">{s.nom || "Mon profil"}</p>
          <p className="truncate text-petit text-ink-muted">{p.carriere.metier || "Métier à préciser"}</p>
        </div>
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <p className="text-[15px] font-semibold text-ink">Profil complété à {c.pourcent} %</p>
          {c.pourcent < 100 ? <span className="text-mention text-ink-muted">{c.manque.length} point{c.manque.length > 1 ? "s" : ""} à ajouter</span> : null}
        </div>
        <Progression valeur={c.pourcent / 100} couleur={c.pourcent >= 70 ? "vert" : "jaune"} libelle="Profil complété" />
        {c.manque.length ? (
          <p className="mt-2 text-petit text-ink-muted">
            Il manque : {c.manque.slice(0, 3).join(", ")}
            {c.manque.length > 3 ? "…" : "."} Plus votre profil est complet, plus les offres d&apos;emploi vous ressemblent.
          </p>
        ) : (
          <p className="mt-2 text-petit text-ink-muted">Votre profil est complet : les offres « pour vous » sont classées d&apos;après lui.</p>
        )}
      </div>
      <dl>
        <Ligne nom="Métier" valeur={p.carriere.metier} />
        <Ligne nom="Expérience" valeur={r.experienceAns === null ? "" : r.experienceAns === 0 ? "Débutant" : `${r.experienceAns} an${r.experienceAns > 1 ? "s" : ""}`} />
        <Ligne nom="Diplôme" valeur={DIPLOMES.find((d) => d.code === r.diplome)?.nom ?? ""} />
        <Ligne nom="Langues" valeur={r.langues.join(", ")} />
        <Ligne nom="Compétences" valeur={p.carriere.competences.join(", ")} />
        <Ligne nom="Pays visés" valeur={pays.join(", ")} />
        <Ligne nom="Disponible" valeur={dispo} />
      </dl>
      <div className="grid gap-2 sm:grid-cols-2">
        <Bouton onClick={() => setEdition(true)}>
          <Pencil aria-hidden size={18} /> {c.pourcent < 100 ? "Compléter mon profil" : "Modifier mon profil"}
        </Bouton>
        <Link href="/emploi/cv" className="touche inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
          <FileText aria-hidden size={18} /> Mon CV{p.cvAvance !== null ? ` · ${Math.round(p.cvAvance * 100)} %` : ""}
        </Link>
      </div>
      <Feuille ouverte={edition} surFermeture={() => setEdition(false)} titre="Mon profil" description="Ce que vous avez déjà dit dans le questionnaire est rempli. Complétez le reste à votre rythme.">
        {edition ? <FormulaireProfil surFini={() => setEdition(false)} /> : null}
      </Feuille>
    </Carte>
  );
}

function Puces<T extends string>({ choix, actifs, surChoix, legende }: { choix: { code: T; nom: string }[]; actifs: T[]; surChoix: (code: T) => void; legende: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-petit font-semibold text-ink">{legende}</legend>
      <div className="flex flex-wrap gap-2">
        {choix.map((x) => {
          const actif = actifs.includes(x.code);
          return (
            <button
              key={x.code}
              type="button"
              aria-pressed={actif}
              onClick={() => surChoix(x.code)}
              className={cx("touche inline-flex min-h-[48px] items-center rounded-full border px-4 text-petit font-medium transition-colors", actif ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted hover:border-green-600")}
            >
              {x.nom}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function FormulaireProfil({ surFini }: { surFini: () => void }) {
  const s = useSession();
  const p = useCarriere();
  const id = useId();
  const entree = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(p.photo);
  const [metier, setMetier] = useState(p.carriere.metier);
  const [competences, setCompetences] = useState<string[]>(p.carriere.competences);
  const [nouvelle, setNouvelle] = useState("");
  const [paysVises, setPaysVises] = useState<string[]>(paysEffectifs(p.carriere, s.reponses.destination));
  const [dispo, setDispo] = useState<Disponibilite>(p.carriere.disponibilite);
  const [diplome, setDiplome] = useState<Diplome | null>(s.reponses.diplome);
  const [experience, setExperience] = useState<number | null>(s.reponses.experienceAns);
  const [langues, setLangues] = useState<string[]>(s.reponses.langues);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  async function choisirPhoto(f: File | undefined) {
    if (!f) return;
    setErreur("");
    try {
      setPhoto(await reduirePhoto(f));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Cette image ne s'ouvre pas.");
    }
  }

  function ajouterCompetence() {
    const t = nouvelle.replace(/\s+/g, " ").trim().slice(0, 40);
    if (t.length < 2) return;
    setCompetences((avant) => nettoyerCarriere({ competences: [...avant, ...t.split(/\s*[,;]\s*/)] }).competences);
    setNouvelle("");
  }

  async function enregistrer() {
    setErreur("");
    setEnvoi(true);
    const carriere: Carriere = nettoyerCarriere({ metier, competences, paysVises, disponibilite: dispo });
    // Les pays visés ne sont gardés que s'ils disent autre chose que la seule destination du questionnaire.
    if (carriere.paysVises.length === 1 && carriere.paysVises[0] === s.reponses.destination) carriere.paysVises = [];
    const metierAvant = p.carriere.metier;
    const probleme = await p.enregistrer(carriere, photo);
    if (probleme) {
      setEnvoi(false);
      setErreur(probleme);
      return;
    }
    const r = s.reponses;
    if (diplome !== r.diplome || experience !== r.experienceAns || langues.join("|") !== r.langues.join("|")) {
      const suite = { ...r, diplome, experienceAns: experience, langues };
      s.changer({ diplome, experienceAns: experience, langues });
      const e2 = await s.enregistrer(suite);
      if (e2) {
        setEnvoi(false);
        setErreur(e2);
        return;
      }
    }
    // Le métier règle aussi la recherche d'offres (le relais le traduit dans la langue du pays visé).
    if (carriere.metier.length >= 3 && carriere.metier !== metierAvant) {
      void import("@/lib/travel/emploi").then(({ reglerRecherche }) => reglerRecherche({ metier: carriere.metier })).catch(() => undefined);
    }
    setEnvoi(false);
    surFini();
  }

  return (
    <form
      className="flex flex-col gap-5 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        void enregistrer();
      }}
    >
      <div className="flex items-center gap-4">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 text-green-700">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Votre photo" className="h-full w-full object-cover" />
          ) : (
            <UserRound aria-hidden size={36} />
          )}
        </span>
        <div className="flex flex-col items-start gap-1">
          <input ref={entree} type="file" accept="image/*" className="sr-only" id={`${id}-photo`} onChange={(e) => void choisirPhoto(e.target.files?.[0])} />
          <label htmlFor={`${id}-photo`} className="touche inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
            <Camera aria-hidden size={18} /> {photo ? "Changer la photo" : "Ajouter une photo"}
          </label>
          {photo ? (
            <button type="button" onClick={() => setPhoto("")} className="min-h-[40px] text-petit text-ink-muted underline">
              Retirer la photo
            </button>
          ) : (
            <p className="text-mention text-ink-muted">Une photo nette, de face, comme pour un CV.</p>
          )}
        </div>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-petit font-semibold text-ink">Le métier que vous cherchez</span>
        <input value={metier} onChange={(e) => setMetier(e.target.value)} maxLength={60} placeholder="Par exemple : électricien, aide-soignante, cuisinier" className="h-12 rounded-champ border border-line bg-white px-3 text-[16px] text-ink outline-none focus:border-green-600" />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-petit font-semibold text-ink">Années d&apos;expérience</span>
          <select value={experience ?? ""} onChange={(e) => setExperience(e.target.value === "" ? null : Number(e.target.value))} className="h-12 rounded-champ border border-line bg-white px-3 text-[16px] text-ink">
            <option value="">À choisir</option>
            <option value={0}>Débutant</option>
            {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} an{n > 1 ? "s" : ""}
                {n === 30 ? " et plus" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-petit font-semibold text-ink">Diplôme</span>
          <select value={diplome ?? ""} onChange={(e) => setDiplome((e.target.value || null) as Diplome | null)} className="h-12 rounded-champ border border-line bg-white px-3 text-[16px] text-ink">
            <option value="">À choisir</option>
            {DIPLOMES.map((d) => (
              <option key={d.code} value={d.code}>
                {d.nom}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Puces legende="Langues que vous parlez" choix={LANGUES.map((l) => ({ code: l, nom: l }))} actifs={langues} surChoix={(l) => setLangues((a) => (a.includes(l) ? a.filter((x) => x !== l) : [...a, l].slice(0, 12)))} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-competence`} className="text-petit font-semibold text-ink">
          Vos compétences <span className="font-normal text-ink-muted">(3 au moins)</span>
        </label>
        {competences.length ? (
          <ul className="flex flex-wrap gap-2">
            {competences.map((c) => (
              <li key={c} className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-green-100 pl-3 text-petit font-medium text-ink">
                {c}
                <button type="button" aria-label={`Retirer ${c}`} onClick={() => setCompetences((a) => a.filter((x) => x !== c))} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted hover:text-ink">
                  <X aria-hidden size={16} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex gap-2">
          <input
            id={`${id}-competence`}
            value={nouvelle}
            onChange={(e) => setNouvelle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                ajouterCompetence();
              }
            }}
            maxLength={40}
            enterKeyHint="done"
            placeholder="Par exemple : soudure, Excel, service en salle"
            className="h-12 min-w-0 flex-1 rounded-champ border border-line bg-white px-3 text-[16px] text-ink outline-none focus:border-green-600"
          />
          <button type="button" onClick={ajouterCompetence} disabled={nouvelle.trim().length < 2} aria-label="Ajouter la compétence" className="bouton-vert flex h-12 w-12 shrink-0 items-center justify-center rounded-champ disabled:opacity-45">
            <Plus aria-hidden size={20} />
          </button>
        </div>
      </div>

      <Puces
        legende="Pays où vous voulez travailler (5 au plus)"
        choix={DESTINATIONS.map((d) => ({ code: d.code, nom: d.nom }))}
        actifs={paysVises}
        surChoix={(code) => setPaysVises((a) => (a.includes(code) ? a.filter((x) => x !== code) : [...a, code].slice(0, 5)))}
      />

      <Puces legende="Quand pouvez-vous commencer ?" choix={DISPONIBILITES} actifs={dispo ? [dispo] : []} surChoix={(code) => setDispo((a) => (a === code ? "" : code))} />

      {erreur ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
          {erreur}
        </p>
      ) : null}
      <div className="sticky bottom-0 -mx-4 border-t border-line bg-white px-4 pt-3">
        <Bouton type="submit" disabled={envoi} className="w-full">
          {envoi ? "Enregistrement…" : "Enregistrer mon profil"}
        </Bouton>
      </div>
      <p className="text-mention text-ink-muted">
        {prenom(s.nom) ? `${prenom(s.nom)}, votre` : "Votre"} profil reste privé : il sert à vous montrer les offres qui vous correspondent. Le diplôme, l&apos;expérience et les langues mettent aussi à jour votre feuille de route.
      </p>
    </form>
  );
}
