"use client";

// Contenu : les opportunités « En attendant les offres » (espace emploi, onglet « En attendant »).
//   * Nos formations (toujours en premier) : lues en direct dans Smart Book (atelier Smart Gain IA et fo_formations) ;
//     on les modifie là-bas, l'aperçu montre ce que voit une personne de tel pays.
//   * Les opportunités par pays : ajouter, modifier, retirer. Une ligne modifiée ici n'est plus écrasée par un import.

import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { entier, messageAdmin } from "@/lib/travel/admin";
import { dateCourte, ETATS, nomType, prix, quand, TYPES } from "@/lib/travel/opportunites";
import { enregistrerOpportunite, FICHE_VIDE, ficheDe, lireNosFormations, lireOpportunitesAdmin, retirerOpportunite, type Fiche } from "@/lib/travel/opportunites-admin";
import { PAYS_DEPART } from "@/lib/travel/pays";
import { Attente, Choix, Etiquette, Message, Pages, Recherche, Refus, useChargement } from "./briques";

const PAR_PAGE = 50;
const AFRIQUE = "AF";
const PAYS = [...PAYS_DEPART.map((p) => ({ valeur: p.code, nom: p.nom })), { valeur: AFRIQUE, nom: "Toute l'Afrique / en ligne" }];
const nomPays = (code: string) => PAYS.find((p) => p.valeur === code)?.nom ?? code;

export function ListeOpportunites() {
  const [filtres, setFiltres] = useState({ recherche: "", pays: "", type: "", etat: "" });
  const [decalage, setDecalage] = useState(0);
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [enCoursId, setEnCoursId] = useState<string | null>(null);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);
  const { donnees, erreur, enCours, recharger } = useChargement(() => lireOpportunitesAdmin(filtres, PAR_PAGE, decalage), JSON.stringify([filtres, decalage]));

  function changer(morceau: Partial<typeof filtres>) {
    setDecalage(0);
    setFiltres((f) => ({ ...f, ...morceau }));
  }

  async function basculer(id: string, titre: string, retirer: boolean) {
    setEnCoursId(id);
    setAvis(null);
    try {
      await retirerOpportunite(id, retirer);
      setAvis({ ton: "bon", texte: retirer ? `« ${titre} » est retirée : plus personne ne la voit.` : `« ${titre} » est de nouveau en ligne.` });
      recharger();
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAdmin(e) });
    } finally {
      setEnCoursId(null);
    }
  }

  const lignes = donnees?.lignes ?? [];
  const compte = donnees?.compte;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-petit text-ink-muted">
        Ce que chaque personne voit dans Emploi → « En attendant » : nos formations d&apos;abord, puis les formations, bourses, programmes pour les jeunes, stages, concours et aides à la création d&apos;activité de son pays de départ, et
        ce qui est ouvert à toute l&apos;Afrique. Une opportunité dont la date limite est passée disparaît toute seule.
      </p>

      <NosFormations />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-petit text-ink-muted">
          {compte
            ? `${entier(compte.total)} opportunité${compte.total > 1 ? "s" : ""}, ${entier(compte.enLigne)} en ligne, ${entier(compte.retirees)} retirée${compte.retirees > 1 ? "s" : ""}, ${entier(compte.passees)} dont la date est passée.${compte.verifieLe ? ` Dernière vérification : ${dateCourte(compte.verifieLe)}.` : ""}`
            : ""}
        </p>
        {!fiche ? (
          <Bouton className="min-h-[44px] px-3 text-petit" onClick={() => setFiche({ ...FICHE_VIDE })}>
            <Plus aria-hidden size={16} /> Ajouter une opportunité
          </Bouton>
        ) : null}
      </div>

      {fiche ? (
        <Formulaire
          depart={fiche}
          fermer={() => setFiche(null)}
          fini={(titre, nouvelle) => {
            setFiche(null);
            setAvis({ ton: "bon", texte: nouvelle ? `« ${titre} » est ajoutée et en ligne.` : `« ${titre} » est enregistrée. Un nouvel import ne l'écrasera plus.` });
            recharger();
          }}
        />
      ) : null}

      <Carte className="flex flex-col gap-3">
        <Recherche nom="Chercher une opportunité" exemple="Titre, organisme, ville" valeur={filtres.recherche} changer={(v) => changer({ recherche: v })} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-[760px]">
          <Choix nom="Pays" valeur={filtres.pays} changer={(v) => changer({ pays: v })} options={[{ valeur: "", nom: "Tous" }, ...PAYS.map((p) => ({ ...p, nom: `${p.nom}${compte?.pays?.[p.valeur] ? ` (${compte.pays[p.valeur]})` : ""}` }))]} />
          <Choix nom="Type" valeur={filtres.type} changer={(v) => changer({ type: v })} options={[{ valeur: "", nom: "Tous" }, ...TYPES.map((t) => ({ valeur: t.code, nom: t.pluriel }))]} />
          <Choix
            nom="État"
            valeur={filtres.etat}
            changer={(v) => changer({ etat: v })}
            options={[
              { valeur: "", nom: "Toutes" },
              { valeur: "en_ligne", nom: "En ligne" },
              { valeur: "retiree", nom: "Retirées" },
              { valeur: "passee", nom: "Date limite passée" },
              { valeur: "nous", nom: "Nos formations" },
              { valeur: "retouchee", nom: "Modifiées ici" },
            ]}
          />
        </div>
      </Carte>

      {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
      {erreur && <Refus message={erreur} reessayer={recharger} />}
      {!donnees && enCours ? <Attente lignes={3} /> : null}

      {donnees && lignes.length === 0 ? (
        <Carte>
          <p className="text-[15px] text-ink">{compte && compte.total === 0 ? "Aucune opportunité pour l'instant." : "Aucune opportunité ne correspond à ces filtres."}</p>
        </Carte>
      ) : null}

      {lignes.length > 0 ? (
        <ul className={cx("flex flex-col gap-3", enCours && "opacity-60")}>
          {lignes.map((o) => (
            <li key={o.id}>
              <Carte className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Etiquette ton={!o.publie ? "rouge" : o.passee ? "neutre" : "vert"}>{!o.publie ? "Retirée" : o.passee ? "Date passée" : "En ligne"}</Etiquette>
                    {o.nous ? <Etiquette ton="jaune">Nos formations</Etiquette> : null}
                    <Etiquette ton="neutre">{nomType(o.type)}</Etiquette>
                    <Etiquette ton="neutre">{nomPays(o.pays)}</Etiquette>
                    {o.etat === "ouvert" ? <Etiquette ton="jaune">{ETATS.ouvert}</Etiquette> : null}
                    {o.retouche ? <Etiquette ton="neutre">Modifiée ici</Etiquette> : null}
                  </div>
                  <p className="mt-1 break-words text-[15px] font-semibold text-ink">{o.titre}</p>
                  <p className="text-petit text-ink-muted">{[o.organisme, o.lieu].filter(Boolean).join(" · ")}</p>
                  {o.texte ? <p className="mt-1 line-clamp-2 text-mention text-ink-muted">{o.texte}</p> : null}
                  <p className="mt-1 text-mention text-ink-muted">
                    {o.date_limite ? `Date limite : ${dateCourte(o.date_limite)} · ` : ""}
                    {o.verifie_le ? `vérifiée le ${dateCourte(o.verifie_le)}` : "jamais vérifiée"}
                    {o.origine === "admin" ? " · ajoutée à la main" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-champ border border-line bg-white px-3 text-petit font-semibold text-ink hover:border-green-600">
                    <ExternalLink aria-hidden size={16} /> Page
                  </a>
                  <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" onClick={() => setFiche(ficheDe(o))}>
                    <Pencil aria-hidden size={16} /> Modifier
                  </Bouton>
                  {o.publie ? (
                    <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" disabled={enCoursId === o.id} onClick={() => basculer(o.id, o.titre, true)}>
                      <Trash2 aria-hidden size={16} /> Retirer
                    </Bouton>
                  ) : (
                    <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" disabled={enCoursId === o.id} onClick={() => basculer(o.id, o.titre, false)}>
                      <Undo2 aria-hidden size={16} /> Remettre
                    </Bouton>
                  )}
                </div>
              </Carte>
            </li>
          ))}
        </ul>
      ) : null}

      <Pages total={donnees?.total ?? 0} limite={PAR_PAGE} decalage={decalage} changer={setDecalage} />
    </div>
  );
}

/** Aperçu de « Nos formations » tel qu'une personne de ce pays le voit, avec où les modifier. */
function NosFormations() {
  const [pays, setPays] = useState("CM");
  const { donnees, erreur, enCours, recharger } = useChargement(() => lireNosFormations(pays), pays);
  return (
    <Carte phare className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold text-ink">Nos formations : toujours en premier</h2>
          <p className="text-petit text-ink-muted">Lues en direct dans Smart Book : rien à retaper ici.</p>
        </div>
        <div className="w-full sm:w-[240px]">
          <Choix nom="Vu par une personne de" valeur={pays} changer={setPays} options={PAYS_DEPART.map((p) => ({ valeur: p.code, nom: p.nom }))} />
        </div>
      </div>
      {erreur ? <Refus message={erreur} reessayer={recharger} /> : null}
      {!donnees && enCours ? <Attente lignes={2} /> : null}
      {donnees && donnees.length === 0 ? <p className="text-petit text-ink-muted">Aucune de nos formations à venir pour l&apos;instant.</p> : null}
      {donnees && donnees.length ? (
        <ol className="flex flex-col gap-2">
          {donnees.map((f, i) => (
            <li key={f.url} className="flex items-start gap-3 rounded-champ border border-line p-3">
              <span className="montant font-titre text-[15px] font-bold text-green-700">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-petit font-semibold text-ink">{f.genre === "atelier" ? `${f.nomCourt} : « ${f.titre} »` : f.titre}</p>
                <p className="text-mention text-ink-muted">{[quand(f), f.lieu, f.genre === "presentiel" ? prix(f.prixFcfa) : f.gratuit ? "Gratuit" : ""].filter(Boolean).join(" · ")}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      <ul className="flex flex-col gap-1 text-mention text-ink-muted">
        <li>
          Atelier Smart Gain IA (dates, nom) :{" "}
          <a className="font-medium text-green-700 underline" href="https://www.smartbookcm.com/admin/gainia" target="_blank" rel="noopener noreferrer">
            Smart Book → Admin → Smart Gain IA
          </a>
        </li>
        <li>
          Formations en présentiel (date, prix, places, actif) :{" "}
          <a className="font-medium text-green-700 underline" href="https://www.smartbookcm.com/admin/formations" target="_blank" rel="noopener noreferrer">
            Smart Book → Admin → Formations
          </a>
          . Une formation dont la date de début est passée n&apos;apparaît plus.
        </li>
        <li>
          Qui voit quoi : réglages <span className="text-ink">opportunites_atelier</span> et <span className="text-ink">opportunites_presentiel_pays</span> dans{" "}
          <a className="font-medium text-green-700 underline" href="/admin/reglages">
            Réglages
          </a>
          . Une autre formation à nous : « Ajouter une opportunité » et cochez « Nos formations ».
        </li>
      </ul>
    </Carte>
  );
}

function Formulaire({ depart, fermer, fini }: { depart: Fiche; fermer: () => void; fini: (titre: string, nouvelle: boolean) => void }) {
  const [f, setF] = useState<Fiche>(depart);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = <K extends keyof Fiche>(cle: K) => (v: Fiche[K]) => setF((x) => ({ ...x, [cle]: v }));

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      await enregistrerOpportunite(f);
      fini(f.titre, !f.id);
    } catch (err) {
      setErreur(messageAdmin(err));
    } finally {
      setEnCours(false);
    }
  }

  const zone = "champ min-h-[96px] py-2";
  return (
    <Carte phare>
      <form onSubmit={envoyer} className="flex flex-col gap-3" noValidate>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-ink">{f.id ? "Modifier l'opportunité" : "Nouvelle opportunité"}</h2>
          <button type="button" onClick={fermer} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-champ border border-line bg-white text-ink-muted hover:border-green-600">
            <X aria-hidden size={18} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Choix nom="Pays" valeur={f.pays} changer={champ("pays")} options={PAYS} />
          <Choix nom="Type" valeur={f.type} changer={champ("type")} options={TYPES.map((t) => ({ valeur: t.code, nom: t.nom }))} />
          <Choix nom="État" valeur={f.etat} changer={champ("etat")} options={[{ valeur: "ouvert", nom: ETATS.ouvert }, { valeur: "permanent", nom: ETATS.permanent }, { valeur: "recurrent", nom: ETATS.recurrent }]} />
        </div>
        <Texte nom="Titre" valeur={f.titre} changer={champ("titre")} max={120} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Texte nom="Organisme" valeur={f.organisme} changer={champ("organisme")} max={160} />
          <Texte nom="Lieu (ville, « Tout le pays », « En ligne »)" valeur={f.lieu} changer={champ("lieu")} max={160} />
        </div>
        <label className="flex flex-col gap-1 text-petit text-ink-muted">
          Ce que c&apos;est (2 ou 3 phrases simples, en vouvoyant)
          <textarea className={zone} value={f.texte} maxLength={700} onChange={(e) => champ("texte")(e.target.value)} />
        </label>
        <Texte nom="Pour qui" valeur={f.public} changer={champ("public")} max={300} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Choix nom="Gratuit ?" valeur={f.gratuit === null ? "" : f.gratuit ? "oui" : "non"} changer={(v) => champ("gratuit")(v === "" ? null : v === "oui")} options={[{ valeur: "", nom: "Pas précisé" }, { valeur: "oui", nom: "Oui" }, { valeur: "non", nom: "Non" }]} />
          <label className="flex flex-col gap-1 text-petit text-ink-muted">
            Date limite
            <input type="date" className="champ" value={f.date_limite} onChange={(e) => champ("date_limite")(e.target.value)} />
          </label>
          <Texte nom="Période (comme publiée)" valeur={f.periode} changer={champ("periode")} max={200} />
        </div>
        <Texte nom="Lien de la page officielle (https://…)" valeur={f.url} changer={champ("url")} max={500} type="url" />
        <Texte nom="Page où l'info a été vérifiée (facultatif)" valeur={f.source} changer={champ("source")} max={500} type="url" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex min-h-[48px] items-center gap-3 rounded-champ border border-line bg-white px-3 text-petit text-ink">
            <input type="checkbox" className="h-5 w-5 accent-[var(--green-600)]" checked={f.nous} onChange={(e) => champ("nous")(e.target.checked)} />
            Nos formations (toujours en premier)
          </label>
          <Texte nom="Ordre (plus petit = plus haut)" valeur={String(f.ordre)} changer={(v) => champ("ordre")(Number.parseInt(v, 10) || 0)} max={5} type="number" />
        </div>
        {erreur ? (
          <p role="alert" className="rounded-champ border border-danger px-3 py-2 text-petit text-ink">
            {erreur}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Bouton type="submit" disabled={enCours || f.titre.trim().length < 3 || !/^https:\/\/\S+\.\S+/.test(f.url.trim())}>
            {enCours ? "Un instant" : f.id ? "Enregistrer" : "Ajouter et mettre en ligne"}
          </Bouton>
          <Bouton variante="secondaire" onClick={fermer}>
            Annuler
          </Bouton>
        </div>
      </form>
    </Carte>
  );
}

function Texte({ nom, valeur, changer, max, type = "text" }: { nom: string; valeur: string; changer: (v: string) => void; max: number; type?: string }) {
  return (
    <label className="flex flex-col gap-1 text-petit text-ink-muted">
      {nom}
      <input type={type} className="champ" value={valeur} maxLength={max} onChange={(e) => changer(e.target.value)} />
    </label>
  );
}
