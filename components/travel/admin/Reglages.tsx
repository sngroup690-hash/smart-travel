"use client";

// Réglages : toutes les lignes de tv_reglages et de tv_formules, modifiables ici, chacune avec sa note.
// La base garde le dernier mot : un réglage ne change pas de genre (nombre entier, texte, oui ou non),
// et les règles de la table des formules (prix supérieur à zéro, durée de 1 à 400 jours) sont rendues en clair.

import { useMemo, useState } from "react";
import { Check, Save } from "lucide-react";
import { Bouton, Carte, Puce, TitreCarte } from "@/components/ui/base";
import {
  composerRelance,
  entier,
  genreChamp,
  groupeReglage,
  GROUPES_REGLAGES,
  messageAdmin,
  texte,
  titreColonneFormule,
  titreReglage,
  type ColonneFormule,
  type Reglage,
} from "@/lib/travel/admin";
import { lireReglages, modifierFormule, modifierReglage } from "@/lib/travel/admin-base";
import { PARITE_CFA } from "@/lib/travel/devises";
import { Attente, Message, Refus, TitrePage, useChargement } from "./briques";

type Avis = { ton: "bon" | "refus"; texte: string } | null;

const versSaisie = (v: unknown): string => (typeof v === "string" ? v : v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v, null, 2) : String(v));

function LigneReglage({ reglage, surChange }: { reglage: Reglage; surChange: (r: Reglage) => void }) {
  const genre = genreChamp(reglage.valeur);
  const [saisie, setSaisie] = useState(versSaisie(reglage.valeur));
  const [ouiNon, setOuiNon] = useState(reglage.valeur === true);
  const [enCours, setEnCours] = useState(false);
  const [avis, setAvis] = useState<Avis>(null);
  const identifiant = `reglage-${reglage.cle}`;
  const change = genre === "ouinon" ? ouiNon !== (reglage.valeur === true) : saisie !== versSaisie(reglage.valeur);
  const estRelance = reglage.cle.startsWith("relance_");

  async function enregistrer() {
    let valeur: unknown;
    if (genre === "ouinon") valeur = ouiNon;
    else if (genre === "nombre") {
      const n = Number(saisie.replace(",", ".").trim());
      if (saisie.trim() === "" || !Number.isFinite(n)) {
        setAvis({ ton: "refus", texte: "Écrivez un nombre." });
        return;
      }
      valeur = n;
    } else if (genre === "texte") valeur = saisie;
    else {
      try {
        valeur = JSON.parse(saisie);
      } catch {
        setAvis({ ton: "refus", texte: "Cette valeur n'est pas lisible (format JSON attendu)." });
        return;
      }
    }
    setEnCours(true);
    setAvis(null);
    try {
      const r = await modifierReglage(reglage.cle, valeur);
      surChange(r);
      setSaisie(versSaisie(r.valeur));
      setOuiNon(r.valeur === true);
      setAvis({ ton: "bon", texte: "Enregistré. Le site en tient compte tout de suite." });
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAdmin(e) });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-6">
        <div className="min-w-0 lg:w-[46%]">
          <label htmlFor={identifiant} className="block text-[15px] font-semibold text-ink">
            {titreReglage(reglage.cle)}
          </label>
          <p className="mt-0.5 text-petit text-ink-muted">{reglage.note}</p>
          <p className="mt-0.5 text-mention text-ink-muted">
            Nom dans la base : <code className="montant">{reglage.cle}</code>
          </p>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {genre === "ouinon" ? (
            <div className="flex gap-2" role="group" aria-label={titreReglage(reglage.cle)}>
              <Puce active={ouiNon} onClick={() => setOuiNon(true)}>
                Oui
              </Puce>
              <Puce active={!ouiNon} onClick={() => setOuiNon(false)}>
                Non
              </Puce>
            </div>
          ) : genre === "nombre" ? (
            <input id={identifiant} type="number" inputMode="numeric" min={0} step={1} className="champ montant max-w-[220px]" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
          ) : (
            <textarea id={identifiant} className="champ min-h-[120px] py-3 leading-6" value={saisie} onChange={(e) => setSaisie(e.target.value)} spellCheck={genre === "texte"} />
          )}
          {estRelance && genre === "texte" ? (
            <p className="rounded-champ border border-line px-3 py-2 text-mention text-ink-muted">
              <span className="font-semibold text-ink">Aperçu : </span>
              {composerRelance(saisie, { nom: "Aline Ngono", destination: "CA", projet: "ETUDES", joursRestants: 3 })}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Bouton className="min-h-[44px]" onClick={enregistrer} disabled={!change || enCours}>
              <Save aria-hidden size={16} /> {enCours ? "Un instant" : "Enregistrer"}
            </Bouton>
            {change && !enCours ? (
              <button
                type="button"
                className="min-h-[44px] text-petit font-medium text-green-700 underline"
                onClick={() => {
                  setSaisie(versSaisie(reglage.valeur));
                  setOuiNon(reglage.valeur === true);
                  setAvis(null);
                }}
              >
                Annuler
              </button>
            ) : null}
          </div>
          {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
        </div>
      </div>
    </div>
  );
}

type Champs = Record<string, unknown>;

function CarteFormule({ formule, colonnes, surChange }: { formule: Champs; colonnes: ColonneFormule[]; surChange: (f: Champs) => void }) {
  const code = texte(formule.code);
  const noms = useMemo(() => {
    const connus = colonnes.map((c) => c.nom).filter((n) => n in formule);
    return [...connus, ...Object.keys(formule).filter((n) => !connus.includes(n))].filter((n) => n !== "code");
  }, [colonnes, formule]);
  const typeDe = (nom: string) => colonnes.find((c) => c.nom === nom)?.type;
  const [saisies, setSaisies] = useState<Record<string, string | boolean>>({});
  const [enCours, setEnCours] = useState(false);
  const [avis, setAvis] = useState<Avis>(null);

  const valeurDe = (nom: string): string | boolean => (nom in saisies ? saisies[nom] : genreChamp(formule[nom], typeDe(nom)) === "ouinon" ? formule[nom] === true : versSaisie(formule[nom]));
  const changes = Object.keys(saisies).filter((nom) => {
    const genre = genreChamp(formule[nom], typeDe(nom));
    return genre === "ouinon" ? saisies[nom] !== (formule[nom] === true) : saisies[nom] !== versSaisie(formule[nom]);
  });

  async function enregistrer() {
    const champs: Champs = {};
    for (const nom of changes) {
      const genre = genreChamp(formule[nom], typeDe(nom));
      const v = saisies[nom];
      if (genre === "ouinon") champs[nom] = v === true;
      else if (genre === "nombre") {
        const brut = String(v).replace(",", ".").trim();
        if (brut !== "" && !Number.isFinite(Number(brut))) {
          setAvis({ ton: "refus", texte: `« ${titreColonneFormule(nom)} » attend un nombre.` });
          return;
        }
        champs[nom] = brut === "" ? null : Number(brut);
      } else if (genre === "texte") champs[nom] = String(v);
      else {
        try {
          champs[nom] = JSON.parse(String(v));
        } catch {
          setAvis({ ton: "refus", texte: `« ${titreColonneFormule(nom)} » n'est pas lisible (format JSON attendu).` });
          return;
        }
      }
    }
    setEnCours(true);
    setAvis(null);
    try {
      const f = await modifierFormule(code, champs);
      surChange(f);
      setSaisies({});
      setAvis({ ton: "bon", texte: "Formule enregistrée." });
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAdmin(e) });
    } finally {
      setEnCours(false);
    }
  }

  const prixEuros = "prix_eur" in formule && !("prix_fcfa" in formule) ? Number(String(valeurDe("prix_eur")).replace(",", ".")) : NaN;

  return (
    <Carte className="flex flex-col gap-3">
      <TitreCarte
        droite={
          <span className="shrink-0 text-mention text-ink-muted">
            Code : <code className="montant">{code}</code>
          </span>
        }
      >
        {texte(formule.nom) || code}
      </TitreCarte>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {noms.map((nom) => {
          const genre = genreChamp(formule[nom], typeDe(nom));
          const identifiant = `formule-${code}-${nom}`;
          const v = valeurDe(nom);
          const long = genre === "autre" || (genre === "texte" && (nom === "description" || String(v).length > 60));
          if (genre === "ouinon") {
            return (
              <div key={nom} className="flex flex-col gap-1 text-petit text-ink-muted" role="group" aria-label={titreColonneFormule(nom)}>
                {titreColonneFormule(nom)}
                <div className="flex gap-2">
                  <Puce active={v === true} onClick={() => setSaisies((s) => ({ ...s, [nom]: true }))}>
                    Oui
                  </Puce>
                  <Puce active={v !== true} onClick={() => setSaisies((s) => ({ ...s, [nom]: false }))}>
                    Non
                  </Puce>
                </div>
              </div>
            );
          }
          return (
            <label key={nom} htmlFor={identifiant} className={`flex flex-col gap-1 text-petit text-ink-muted ${long ? "sm:col-span-2" : ""}`}>
              {titreColonneFormule(nom)}
              {long ? (
                <textarea id={identifiant} className="champ min-h-[96px] py-3 leading-6" value={String(v)} onChange={(e) => setSaisies((s) => ({ ...s, [nom]: e.target.value }))} />
              ) : (
                <input
                  id={identifiant}
                  type={genre === "nombre" ? "number" : "text"}
                  inputMode={genre === "nombre" ? "decimal" : undefined}
                  step={genre === "nombre" ? "any" : undefined}
                  className={`champ ${genre === "nombre" ? "montant" : ""}`}
                  value={String(v)}
                  onChange={(e) => setSaisies((s) => ({ ...s, [nom]: e.target.value }))}
                />
              )}
              {nom === "prix_eur" && Number.isFinite(prixEuros) && prixEuros > 0 ? <span className="montant text-mention">Soit environ {entier(Math.round(prixEuros * PARITE_CFA))} FCFA.</span> : null}
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Bouton className="min-h-[44px]" onClick={enregistrer} disabled={changes.length === 0 || enCours}>
          <Save aria-hidden size={16} /> {enCours ? "Un instant" : "Enregistrer la formule"}
        </Bouton>
        {changes.length > 0 && !enCours ? (
          <button
            type="button"
            className="min-h-[44px] text-petit font-medium text-green-700 underline"
            onClick={() => {
              setSaisies({});
              setAvis(null);
            }}
          >
            Annuler
          </button>
        ) : null}
      </div>
      {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
    </Carte>
  );
}

export function Reglages() {
  const { donnees, erreur, enCours, recharger, setDonnees } = useChargement(lireReglages, "reglages");

  if (!donnees && enCours) {
    return (
      <div className="flex flex-col gap-4">
        <TitrePage sur="Administration" titre="Réglages" />
        <Attente lignes={4} />
      </div>
    );
  }
  if (!donnees) {
    return (
      <div className="flex flex-col gap-4">
        <TitrePage sur="Administration" titre="Réglages" />
        <Refus message={erreur ?? "Les réglages n'ont pas pu être lus."} reessayer={recharger} />
      </div>
    );
  }

  const reglages = donnees.reglages ?? [];
  const formules = donnees.formules ?? [];

  return (
    <div className="flex flex-col gap-4">
      <TitrePage sur="Administration" titre="Réglages" />
      <p className="flex items-start gap-2 text-petit text-ink-muted">
        <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
        Chaque changement s&apos;applique tout de suite, sans mise en ligne. La base refuse une valeur qui casserait le site (un texte à la place d&apos;un nombre, un prix à zéro).
      </p>

      <section className="flex flex-col gap-3">
        <h2 className="text-[18px] text-ink">Formules d&apos;abonnement</h2>
        {formules.length === 0 ? (
          <Carte>
            <p className="text-petit text-ink-muted">Aucune formule en base.</p>
          </Carte>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {formules.map((f) => (
              <CarteFormule
                key={texte(f.code)}
                formule={f}
                colonnes={donnees.colonnes_formules ?? []}
                surChange={(nouvelle) => setDonnees((d) => (d ? { ...d, formules: d.formules.map((x) => (texte(x.code) === texte(nouvelle.code) ? nouvelle : x)) } : d))}
              />
            ))}
          </div>
        )}
      </section>

      {GROUPES_REGLAGES.map((groupe) => {
        const lignes = reglages.filter((r) => groupeReglage(r.cle) === groupe);
        if (lignes.length === 0) return null;
        return (
          <section key={groupe} className="flex flex-col gap-3">
            <h2 className="text-[18px] text-ink">{groupe}</h2>
            <Carte>
              {lignes.map((r) => (
                <LigneReglage key={r.cle} reglage={r} surChange={(nouveau) => setDonnees((d) => (d ? { ...d, reglages: d.reglages.map((x) => (x.cle === nouveau.cle ? nouveau : x)) } : d))} />
              ))}
            </Carte>
          </section>
        );
      })}
    </div>
  );
}
