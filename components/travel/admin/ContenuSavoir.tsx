"use client";

// Contenu : les conseils tirés des livres (tv_savoir), lus par le conseiller IA.
// On peut corriger une phrase ou la retirer. La base refuse toute phrase qui porte un chiffre
// (un montant ou un délai sorti d'un livre peut être faux ou périmé) : ce refus est affiché en clair.

import { useState } from "react";
import { Pencil, Save, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { entier, messageAdmin, nomDestination, nomProjetAdmin, porteUnChiffre, type Contenu, type PhraseSavoir } from "@/lib/travel/admin";
import { lireSavoir, modifierPhrase, retirerPhrase } from "@/lib/travel/admin-base";
import { Attente, Choix, Etiquette, Message, Pages, Recherche, Refus, useChargement } from "./briques";

const PAR_PAGE = 50;
const TYPES: Record<PhraseSavoir["type"], { nom: string; ton: "vert" | "jaune" | "rouge" }> = {
  conseil: { nom: "Conseil", ton: "vert" },
  erreur: { nom: "Erreur à éviter", ton: "jaune" },
  arnaque: { nom: "Arnaque", ton: "rouge" },
};

function Phrase({ phrase, surChange }: { phrase: PhraseSavoir; surChange: () => void }) {
  const [edition, setEdition] = useState(false);
  const [saisie, setSaisie] = useState(phrase.texte);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [bon, setBon] = useState<string | null>(null);
  const type = TYPES[phrase.type] ?? { nom: phrase.type, ton: "vert" as const };
  const longueur = saisie.trim().length;
  const chiffre = porteUnChiffre(saisie);
  const identifiant = `phrase-${phrase.id}`;

  async function enregistrer() {
    setEnCours(true);
    setRefus(null);
    setBon(null);
    try {
      const r = await modifierPhrase(phrase.id, saisie);
      setEdition(false);
      setBon(r.change ? "Phrase corrigée. Le conseiller lira la nouvelle version (sous dix minutes)." : "Rien n'a changé.");
      surChange();
    } catch (e) {
      // Le refus vient de la base (règle de la table tv_savoir) : on le montre tel qu'elle l'a écrit.
      setRefus(messageAdmin(e));
    } finally {
      setEnCours(false);
    }
  }

  async function basculer(retirer: boolean) {
    setEnCours(true);
    setRefus(null);
    setBon(null);
    try {
      await retirerPhrase(phrase.id, retirer);
      setBon(retirer ? "Phrase retirée : le conseiller ne la lira plus." : "Phrase remise : le conseiller la lira de nouveau.");
      surChange();
    } catch (e) {
      setRefus(messageAdmin(e));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Carte className={cx("flex flex-col gap-2", !phrase.publie && "opacity-80")}>
      <div className="flex flex-wrap items-center gap-2">
        <Etiquette ton={type.ton}>{type.nom}</Etiquette>
        <Etiquette ton="neutre">{phrase.destination ? nomDestination(phrase.destination) : "Toutes destinations"}</Etiquette>
        {phrase.projets.length > 0 ? <span className="text-mention text-ink-muted">{phrase.projets.map(nomProjetAdmin).join(", ")}</span> : null}
        {!phrase.publie ? <Etiquette ton="rouge">Retirée</Etiquette> : null}
        {phrase.corrigee ? <Etiquette ton="jaune">Corrigée</Etiquette> : null}
      </div>

      {edition ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={identifiant} className="sr-only">
            Texte de la phrase
          </label>
          <textarea id={identifiant} className="champ min-h-[110px] py-3 leading-6" value={saisie} onChange={(e) => setSaisie(e.target.value)} aria-describedby={`${identifiant}-aide`} />
          <p id={`${identifiant}-aide`} className={cx("montant text-mention", longueur < 20 || longueur > 400 ? "text-danger" : "text-ink-muted")}>
            {longueur} caractères (entre 20 et 400).
          </p>
          {chiffre ? (
            <p className="flex items-start gap-2 rounded-champ border border-danger px-3 py-2 text-petit text-ink">
              <TriangleAlert aria-hidden size={16} className="mt-0.5 shrink-0 text-danger" />
              <span>Cette phrase contient un chiffre : la base la refusera. Écrivez-la sans chiffre (ni montant, ni délai, ni date).</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Bouton className="min-h-[44px]" disabled={enCours || saisie.trim() === phrase.texte} onClick={enregistrer}>
              <Save aria-hidden size={16} /> {enCours ? "Un instant" : "Enregistrer"}
            </Bouton>
            <Bouton
              variante="secondaire"
              className="min-h-[44px]"
              disabled={enCours}
              onClick={() => {
                setEdition(false);
                setSaisie(phrase.texte);
                setRefus(null);
              }}
            >
              Annuler
            </Bouton>
          </div>
        </div>
      ) : (
        <p className="text-[15px] leading-6 text-ink">{phrase.texte}</p>
      )}

      {refus ? (
        <p role="alert" className="flex items-start gap-2 rounded-champ border border-danger px-3 py-2 text-petit text-ink">
          <TriangleAlert aria-hidden size={16} className="mt-0.5 shrink-0 text-danger" />
          <span>
            <strong>Refusé. </strong>
            {refus}
          </span>
        </p>
      ) : null}
      {bon ? <Message ton="bon">{bon}</Message> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate text-mention text-ink-muted" title={phrase.livre}>
          Livre : {phrase.livre || "non précisé"}
        </p>
        {!edition ? (
          <div className="flex gap-2">
            <Bouton
              variante="secondaire"
              className="min-h-[44px] px-3 text-petit"
              disabled={enCours}
              onClick={() => {
                setSaisie(phrase.texte);
                setEdition(true);
                setBon(null);
              }}
            >
              <Pencil aria-hidden size={16} /> Corriger
            </Bouton>
            {phrase.publie ? (
              <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" disabled={enCours} onClick={() => basculer(true)}>
                <Trash2 aria-hidden size={16} /> Retirer
              </Bouton>
            ) : (
              <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" disabled={enCours} onClick={() => basculer(false)}>
                <Undo2 aria-hidden size={16} /> Remettre
              </Bouton>
            )}
          </div>
        ) : null}
      </div>
    </Carte>
  );
}

export function ListeSavoir({ contenu }: { contenu: Contenu | null }) {
  const [filtres, setFiltres] = useState({ recherche: "", type: "", destination: "", etat: "" });
  const [decalage, setDecalage] = useState(0);
  const { donnees, erreur, enCours, recharger } = useChargement(() => lireSavoir(filtres, PAR_PAGE, decalage), JSON.stringify([filtres, decalage]));

  function changer(morceau: Partial<typeof filtres>) {
    setDecalage(0);
    setFiltres((f) => ({ ...f, ...morceau }));
  }

  const lignes = donnees?.lignes ?? [];
  const compte = donnees?.compte;
  const destinations = contenu?.destinations ?? [];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-petit text-ink-muted">
        {compte ? `${entier(compte.total)} phrases, ${entier(compte.publies)} lues par le conseiller, ${entier(compte.retires)} retirée${compte.retires > 1 ? "s" : ""}, ${entier(donnees?.corrigees ?? 0)} corrigée${(donnees?.corrigees ?? 0) > 1 ? "s" : ""}. ` : ""}
        Ces phrases viennent de vos livres : des gestes, des erreurs et des arnaques. Aucune ne porte de chiffre : la base le refuse, parce qu&apos;un montant ou un délai tiré d&apos;un livre peut être faux ou périmé. Une correction ou un retrait est gardé, même après
        un nouvel import des livres.
      </p>
      <Carte className="flex flex-col gap-3">
        <Recherche nom="Chercher une phrase" exemple="Un mot de la phrase ou du titre du livre" valeur={filtres.recherche} changer={(v) => changer({ recherche: v })} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Choix
            nom="Genre"
            valeur={filtres.type}
            changer={(v) => changer({ type: v })}
            options={[
              { valeur: "", nom: "Tous" },
              { valeur: "conseil", nom: "Conseils" },
              { valeur: "erreur", nom: "Erreurs à éviter" },
              { valeur: "arnaque", nom: "Arnaques" },
            ]}
          />
          <Choix
            nom="Destination"
            valeur={filtres.destination}
            changer={(v) => changer({ destination: v })}
            options={[{ valeur: "", nom: "Toutes" }, { valeur: "--", nom: "Phrases générales" }, ...destinations.map((d) => ({ valeur: d.code, nom: d.nom }))]}
          />
          <Choix
            nom="État"
            valeur={filtres.etat}
            changer={(v) => changer({ etat: v })}
            options={[
              { valeur: "", nom: "Toutes" },
              { valeur: "publie", nom: "Lues par le conseiller" },
              { valeur: "retire", nom: "Retirées" },
            ]}
          />
        </div>
        <p className="montant text-petit text-ink-muted" aria-live="polite">
          {donnees ? `${entier(donnees.total)} phrase${donnees.total > 1 ? "s" : ""} affichée${donnees.total > 1 ? "s" : ""} par ces filtres` : "Lecture"}
        </p>
      </Carte>

      {erreur && <Refus message={erreur} reessayer={recharger} />}
      {!donnees && enCours ? <Attente lignes={3} /> : null}
      {donnees && lignes.length === 0 ? (
        <Carte>
          <p className="text-petit text-ink-muted">Aucune phrase ne correspond à ces filtres.</p>
        </Carte>
      ) : null}

      {lignes.length > 0 ? (
        <ul className={cx("flex flex-col gap-3", enCours && "opacity-60")}>
          {lignes.map((p) => (
            <li key={p.id}>
              <Phrase phrase={p} surChange={recharger} />
            </li>
          ))}
        </ul>
      ) : null}

      <Pages total={donnees?.total ?? 0} limite={PAR_PAGE} decalage={decalage} changer={setDecalage} />
    </div>
  );
}
