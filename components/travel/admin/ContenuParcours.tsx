"use client";

// Contenu, lecture seule : les parcours (tv_procedures et leurs étapes) et les démarches locales (tv_demarches).
// Ces textes viennent des recherches vérifiées (import avec sources) : ils se lisent ici, ils ne se modifient pas à la main.

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { dateCourte, entier, liste, nomDepart, nomDestination, nomProjetAdmin, nombre, texte, type Contenu, type ParcoursLigne } from "@/lib/travel/admin";
import { lireParcours } from "@/lib/travel/admin-base";
import { ecrire } from "@/lib/travel/devises";
import { PROJETS } from "@/lib/travel/pays";
import { Choix, Etiquette, Refus, useChargement } from "./briques";

type Champs = Record<string, unknown>;

/** Un montant de la base, écrit en clair (« 2 500 CAD par mois », « Non exigée », « À confirmer »). */
function montantLisible(v: unknown): string {
  if (!v || typeof v !== "object") return "";
  const m = v as Champs;
  const devise = texte(m.devise);
  const n = nombre(m.montant);
  let ecrit: string;
  if (m.non_exige === true) ecrit = "Non exigée";
  else if (m.sans_montant_fixe === true) ecrit = "Pas de montant fixe publié";
  else if (n === null) ecrit = "À confirmer";
  else ecrit = `${ecrire(n, devise)}${m.unite === "jour" ? " par jour" : m.unite === "mois" ? " par mois" : ""}`;
  const libelle = texte(m.libelle);
  const detail = texte(m.detail);
  return `${libelle ? `${libelle} : ` : ""}${ecrit}${detail ? ` (${detail})` : ""}`;
}

function Source({ s }: { s: unknown }) {
  const t = typeof s === "string" ? s : s && typeof s === "object" ? texte((s as Champs).url) || texte((s as Champs).titre) || texte((s as Champs).nom) : "";
  if (!t) return null;
  if (/^https?:\/\//.test(t)) {
    let hote = t;
    try {
      hote = new URL(t).hostname.replace(/^www\./, "");
    } catch {
      // Adresse mal écrite : on l'affiche telle quelle.
    }
    return (
      <a href={t} target="_blank" rel="noopener noreferrer" className="break-all text-green-700 underline" title={t}>
        {hote}
      </a>
    );
  }
  return <span>{t}</span>;
}

function Liste({ titre, valeurs }: { titre: string; valeurs: unknown }) {
  const lignes = liste<unknown>(valeurs)
    .map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? texte((x as Champs).texte) || texte((x as Champs).titre) : ""))
    .filter(Boolean);
  if (lignes.length === 0) return null;
  return (
    <div>
      <p className="text-petit font-semibold text-ink">{titre}</p>
      <ul className="mt-1 list-disc pl-5 text-petit text-ink-muted">
        {lignes.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function DetailParcours({ id }: { id: string }) {
  const { donnees: detail, erreur, recharger } = useChargement(() => lireParcours(id), `parcours:${id}`);

  if (!detail && erreur) return <Refus message={erreur} reessayer={recharger} />;
  if (!detail) return <p aria-busy className="text-petit text-ink-muted">Lecture du parcours</p>;

  const delai = detail.delai && typeof detail.delai === "object" ? (detail.delai as Champs) : null;
  const etapes = liste<Champs>(detail.etapes);
  const autres = liste<unknown>(detail.autres_frais).map(montantLisible).filter(Boolean);
  const sources = liste<unknown>(detail.sources);
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      {texte(detail.resume) ? <p className="text-petit text-ink">{texte(detail.resume)}</p> : null}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-petit sm:grid-cols-2">
        <div>
          <dt className="text-mention text-ink-muted">Preuve de fonds</dt>
          <dd className="text-ink">{montantLisible(detail.preuve_fonds) || "À confirmer"}</dd>
        </div>
        <div>
          <dt className="text-mention text-ink-muted">Frais de visa</dt>
          <dd className="text-ink">{montantLisible(detail.frais_visa) || "À confirmer"}</dd>
        </div>
        <div>
          <dt className="text-mention text-ink-muted">Délai</dt>
          <dd className="text-ink">
            {delai
              ? [nombre(delai.officiel) !== null ? `officiel : ${nombre(delai.officiel)} jours` : "", nombre(delai.terrain) !== null ? `constaté : ${nombre(delai.terrain)} jours` : "", texte(delai.detail)].filter(Boolean).join(" · ") || "Non précisé"
              : "Non précisé"}
          </dd>
        </div>
        <div>
          <dt className="text-mention text-ink-muted">Test de langue</dt>
          <dd className="text-ink">{texte(detail.test_langue) || "Non précisé"}</dd>
        </div>
      </dl>
      {autres.length > 0 ? <Liste titre="Autres frais" valeurs={autres} /> : null}
      <Liste titre="Conditions" valeurs={detail.conditions} />
      {etapes.length > 0 ? (
        <div>
          <p className="text-petit font-semibold text-ink">Étapes ({etapes.length})</p>
          <ol className="mt-1 flex flex-col">
            {etapes.map((e) => (
              <li key={texte(e.id)} className="border-b border-line py-2 text-petit last:border-b-0">
                <p className="text-ink">
                  {nombre(e.ordre)}. {texte(e.titre)}
                </p>
                {texte(e.description) ? <p className="mt-0.5 text-mention text-ink-muted">{texte(e.description)}</p> : null}
                {texte(e.ou) || montantLisible(e.cout) ? (
                  <p className="mt-0.5 text-mention text-ink-muted">{[texte(e.ou) ? `Où : ${texte(e.ou)}` : "", montantLisible(e.cout) ? `Coût : ${montantLisible(e.cout)}` : ""].filter(Boolean).join(" · ")}</p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      <Liste titre="Motifs de refus fréquents" valeurs={detail.motifs_refus} />
      <Liste titre="Arnaques à éviter" valeurs={detail.arnaques} />
      <Liste titre="Conseils du terrain" valeurs={detail.conseils} />
      {sources.length > 0 ? (
        <div>
          <p className="text-petit font-semibold text-ink">Sources ({sources.length})</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-petit">
            {sources.map((s, i) => (
              <li key={i}>
                <Source s={s} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function ListeParcours({ contenu }: { contenu: Contenu }) {
  const [destination, setDestination] = useState("");
  const [projet, setProjet] = useState("");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const lignes = contenu.parcours.filter((p) => (!destination || p.destination === destination) && (!projet || p.projet === projet));
  const nonPublies = contenu.parcours.filter((p) => !p.publie).length;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-petit text-ink-muted">
        {entier(contenu.parcours.length)} parcours, {entier(contenu.compte.etapes)} étapes{nonPublies > 0 ? `, dont ${entier(nonPublies)} parcours non publié${nonPublies > 1 ? "s" : ""}` : ""}. Ces textes viennent des recherches vérifiées, avec leurs sources : ils se lisent
        ici et se mettent à jour par un nouvel import, jamais à la main.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:max-w-[520px]">
        <Choix nom="Destination" valeur={destination} changer={setDestination} options={[{ valeur: "", nom: "Toutes" }, ...contenu.destinations.map((d) => ({ valeur: d.code, nom: d.nom }))]} />
        <Choix nom="Projet" valeur={projet} changer={setProjet} options={[{ valeur: "", nom: "Tous" }, ...PROJETS.map((p) => ({ valeur: p.code, nom: p.nom }))]} />
      </div>
      {lignes.length === 0 ? (
        <Carte>
          <p className="text-petit text-ink-muted">Aucun parcours pour ce choix.</p>
        </Carte>
      ) : (
        <ul className="flex flex-col gap-3">
          {lignes.map((p: ParcoursLigne) => {
            const estOuvert = ouvert === p.id;
            return (
              <li key={p.id}>
                <Carte className="flex flex-col gap-3">
                  <button type="button" aria-expanded={estOuvert} onClick={() => setOuvert(estOuvert ? null : p.id)} className="flex w-full items-start justify-between gap-3 text-left">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold text-ink">
                        {nomDestination(p.destination)} · {nomProjetAdmin(p.projet)}
                      </span>
                      <span className="block text-petit text-ink-muted">{p.nom_visa}</span>
                      <span className="mt-1 block text-mention text-ink-muted">
                        Départ : {nomDepart(p.depart)} · {p.etapes} étapes · {p.sources} sources · {p.verifie_le ? `vérifié le ${dateCourte(p.verifie_le)}` : "vérification non datée"} · {entier(p.personnes)} inscrit{p.personnes > 1 ? "s" : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Etiquette ton={p.publie ? "vert" : "neutre"}>{p.publie ? "Publié" : "Non publié"}</Etiquette>
                      <ChevronDown aria-hidden size={18} className={cx("text-ink-muted transition-transform", estOuvert && "rotate-180")} />
                    </span>
                  </button>
                  {estOuvert ? <DetailParcours id={p.id} /> : null}
                </Carte>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ListeDemarches({ contenu }: { contenu: Contenu }) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const demarches = contenu.demarches;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-petit text-ink-muted">
        {entier(demarches.length)} démarches locales, {entier(contenu.compte.lieux)} lieux sur la carte, {entier(contenu.compte.vols)} estimations de vols. Lecture seule : ces fiches se mettent à jour par un nouvel import vérifié.
      </p>
      {demarches.length === 0 ? (
        <Carte>
          <p className="text-petit text-ink-muted">Aucune démarche en base.</p>
        </Carte>
      ) : (
        <ul className="flex flex-col gap-3">
          {demarches.map((d) => {
            const id = texte(d.id);
            const estOuvert = ouvert === id;
            const cout = montantLisible(d.cout);
            const sources = liste<unknown>(d.sources);
            return (
              <li key={id}>
                <Carte className="flex flex-col gap-3">
                  <button type="button" aria-expanded={estOuvert} onClick={() => setOuvert(estOuvert ? null : id)} className="flex w-full items-start justify-between gap-3 text-left">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold text-ink">{texte(d.titre)}</span>
                      <span className="mt-1 block text-mention text-ink-muted">{[nomDepart(texte(d.pays)), texte(d.delai) ? `Délai : ${texte(d.delai)}` : "", cout ? `Coût : ${cout}` : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Etiquette ton={d.publie === true ? "vert" : "neutre"}>{d.publie === true ? "Publiée" : "Non publiée"}</Etiquette>
                      <ChevronDown aria-hidden size={18} className={cx("text-ink-muted transition-transform", estOuvert && "rotate-180")} />
                    </span>
                  </button>
                  {estOuvert ? (
                    <div className="flex flex-col gap-3 border-t border-line pt-3">
                      {texte(d.description) ? <p className="text-petit text-ink">{texte(d.description)}</p> : null}
                      {texte(d.ou) ? (
                        <p className="text-petit text-ink-muted">
                          <span className="font-semibold text-ink">Où : </span>
                          {texte(d.ou)}
                        </p>
                      ) : null}
                      {texte(d.en_ligne) ? (
                        <p className="text-petit text-ink-muted">
                          <span className="font-semibold text-ink">En ligne : </span>
                          <Source s={texte(d.en_ligne)} />
                        </p>
                      ) : null}
                      <Liste titre="Pièces à fournir" valeurs={d.pieces} />
                      <Liste titre="Pièges" valeurs={d.pieges} />
                      {sources.length > 0 ? (
                        <div>
                          <p className="text-petit font-semibold text-ink">Sources ({sources.length})</p>
                          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-petit">
                            {sources.map((s, i) => (
                              <li key={i}>
                                <Source s={s} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </Carte>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
