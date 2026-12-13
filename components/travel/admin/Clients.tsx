"use client";

// Clients : liste avec recherche et filtres, relance WhatsApp en un geste, export pour un tableur.
// 13/12/2026 (Frank) : CRM de relance commun aux sites (components/crm) : chaque relance est notée « relancé »
// toute seule et la suivante part avec le message suivant ; statut, prochaine date et messages réglables ici.

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, RefreshCw } from "lucide-react";
import { Bouton, Carte, Progression, cx } from "@/components/ui/base";
import {
  dateCourte,
  destinationDansPhrase,
  detailAcces,
  entier,
  ENTETES_CLIENTS,
  FILTRES_VIDES,
  filtresFormules,
  ilYA,
  ligneCsvClient,
  meilleurNumero,
  messageAdmin,
  nomDepart,
  nomDestination,
  nomProjetAdmin,
  numeroWhatsApp,
  prenom,
  versCsv,
  type ClientLigne,
  type FiltresClients,
} from "@/lib/travel/admin";
import { lireClients, lireReglages, lireTousLesClients, noterRelance } from "@/lib/travel/admin-base";
import { DESTINATIONS, PAYS_DEPART, PROJETS } from "@/lib/travel/pays";
import { supabase } from "@/lib/supabase";
import { RelanceCrm, ReglagesCrm, ResumeCrm, filtrerCrm, useCrm, type Crm } from "@/components/crm/Crm";
import { messageSuivant, type AppelCrm, type ProspectCrm } from "@/components/crm/crm";
import { DonnerAcces } from "./DonnerAcces";
import { Attente, BadgeAcces, Choix, Message, Pages, Recherche, Refus, TitrePage, useChargement } from "./briques";

const PAR_PAGE = 50;

/** Les fonctions crm_* de la base vérifient elles-mêmes que le compte connecté est administrateur. */
const appelerCrm: AppelCrm = async <T,>(fonction: string, parametres: Record<string, unknown>) => {
  const base = await supabase();
  const { data, error } = await base.rpc(fonction, parametres).abortSignal(AbortSignal.timeout(30_000));
  if (error) throw error;
  return data as T;
};

/** Relance 1, 2, 3 (puis on recommence) : modifiables dans « Messages de relance » au-dessus de la liste. */
const MESSAGES_TRAVEL = [
  "Bonjour {prenom}, c'est Frank Simo de Smart TRAVEL. Vous avez commencé à préparer votre projet pour {destination}. Votre feuille de route, étape par étape, vous attend ici : https://travel.smartbookcm.com/parcours. Où en êtes-vous aujourd'hui ? Dites-moi ce qui vous bloque, je vous réponds.",
  "Bonjour {prenom}, c'est encore Frank de Smart TRAVEL. Beaucoup de personnes qui visent {destination} ne savent pas par quoi commencer, alors elles repoussent. Votre première étape est déjà prête : https://travel.smartbookcm.com/parcours. Vous pouvez aussi poser vos questions au conseiller, il vous répond en français. Qu'est-ce qui vous aiderait le plus en ce moment ?",
  "Bonjour {prenom}, je reviens vers vous une dernière fois. Si votre projet pour {destination} est toujours d'actualité, tout est réuni sur https://travel.smartbookcm.com : la feuille de route, les offres d'emploi et les guides pratiques. Et si ce n'est pas le moment, répondez simplement « plus tard », je ne vous dérangerai plus.",
];

function prospectDe(c: ClientLigne): ProspectCrm {
  return {
    cle: c.id,
    nom: c.nom || "",
    telephone: numeroWhatsApp(meilleurNumero(c).numero, c.pays_depart) ?? "",
    vars: {
      prenom: prenom(c.nom),
      destination: destinationDansPhrase(c.destination),
      projet: nomProjetAdmin(c.projet).toLocaleLowerCase("fr-FR"),
      ville: c.ville_depart,
      pays: nomDepart(c.pays_depart),
    },
  };
}

function telecharger(nom: string, contenu: string) {
  const adresse = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 2000);
}

function Trajet({ c }: { c: ClientLigne }) {
  if (c.questionnaire === false) {
    return <span className="block min-w-0 truncate text-mention text-ink-muted">Inscrit · questionnaire pas encore rempli</span>;
  }
  return (
    <span className="block min-w-0">
      <span className="block truncate text-ink">
        {nomDepart(c.pays_depart)} → {nomDestination(c.destination)}
      </span>
      <span className="block truncate text-mention text-ink-muted">
        {nomProjetAdmin(c.projet)}
        {c.ville_depart ? ` · ${c.ville_depart}` : ""}
      </span>
    </span>
  );
}

function Avancement({ c }: { c: ClientLigne }) {
  if (c.etapes_total === 0) return <span className="text-mention text-ink-muted">Pas de parcours publié</span>;
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="montant text-mention text-ink-muted">
        {c.etapes_faites} étape{c.etapes_faites > 1 ? "s" : ""} sur {c.etapes_total}
      </span>
      <Progression valeur={c.etapes_faites / c.etapes_total} couleur={c.etapes_faites > 0 ? "vert" : "jaune"} libelle={`Avancement de ${c.nom || "cette personne"}`} />
    </span>
  );
}

export function Clients() {
  const [filtres, setFiltres] = useState<FiltresClients>(FILTRES_VIDES);
  const [decalage, setDecalage] = useState(0);
  const [exportEnCours, setExportEnCours] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);
  const maintenant = useMemo(() => new Date(), []);

  // Lien venu de la vue d'ensemble : /admin/clients?sans=1 ouvre la liste des personnes sans numéro.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const acces = p.get("acces") ?? "";
    if (p.get("sans") === "1" || acces) setFiltres((f) => ({ ...f, sansTel: p.get("sans") === "1", acces: ["ACTIF", "ESSAI", "EXPIRE", "ESSENTIEL", "COMPLET"].includes(acces) ? acces : "" }));
  }, []);

  const cle = JSON.stringify([filtres, decalage]);
  const { donnees, erreur, enCours, recharger, setDonnees } = useChargement(() => lireClients(filtres, PAR_PAGE, decalage), cle);
  const { donnees: reglages } = useChargement(lireReglages, "reglages");
  const [filtreCrm, setFiltreCrm] = useState("");
  const prospects = useMemo(() => (donnees?.lignes ?? []).map(prospectDe), [donnees]);
  const crmBase = useCrm("travel", prospects, appelerCrm, MESSAGES_TRAVEL);

  function changer(morceau: Partial<FiltresClients>) {
    setDecalage(0);
    setFiltres((f) => ({ ...f, ...morceau }));
  }

  // La relance est aussi notée dans l'historique Travel (fiche client, compteurs de la vue d'ensemble), comme avant.
  const noter = useCallback((id: string, message: string) => {
    noterRelance(id, message)
      .then((r) => setDonnees((d) => (d ? { ...d, lignes: d.lignes.map((l) => (l.id === id ? { ...l, derniere_relance: r.cree_le } : l)) } : d)))
      .catch((e) => setAvis({ ton: "refus", texte: `WhatsApp s'est ouvert, mais la relance n'a pas pu être notée dans la fiche. ${messageAdmin(e)}` }));
  }, [setDonnees]);
  const crm: Crm = useMemo(
    () => ({
      ...crmBase,
      relancer: (p: ProspectCrm) => {
        const { texte } = messageSuivant(crmBase.messages, crmBase.fiches[p.cle], p);
        crmBase.relancer(p);
        if (texte && p.telephone) noter(p.cle, texte);
      },
    }),
    [crmBase, noter],
  );

  async function exporter() {
    setExportEnCours(true);
    setAvis(null);
    try {
      const tout = await lireTousLesClients(filtres);
      const jour = new Date().toISOString().slice(0, 10);
      telecharger(`smart-travel-clients-${jour}.csv`, versCsv(ENTETES_CLIENTS, tout.map(ligneCsvClient)));
      setAvis({ ton: "bon", texte: `Fichier prêt : ${entier(tout.length)} personne${tout.length > 1 ? "s" : ""}. Il s'ouvre dans Excel ou Google Sheets.` });
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAdmin(e) });
    } finally {
      setExportEnCours(false);
    }
  }

  const lignes = (donnees?.lignes ?? []).filter((c) => filtrerCrm(crm, prospectDe(c), filtreCrm));
  const total = donnees?.total ?? 0;
  const filtresActifs = filtres.recherche || filtres.depart || filtres.destination || filtres.projet || filtres.acces || filtres.sansTel || filtreCrm;

  return (
    <div className="flex flex-col gap-4">
      <TitrePage
        sur="Administration"
        titre="Clients"
        droite={
          <Bouton variante="secondaire" className="min-h-[44px]" onClick={exporter} disabled={exportEnCours || total === 0}>
            <Download aria-hidden size={16} /> {exportEnCours ? "Préparation" : "Exporter (CSV)"}
          </Bouton>
        }
      />

      <DonnerAcces surDonne={recharger} />

      <Carte className="flex flex-col gap-3">
        <Recherche nom="Chercher une personne" exemple="Nom, e-mail, numéro ou ville" valeur={filtres.recherche} changer={(v) => changer({ recherche: v })} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Choix nom="Pays de départ" valeur={filtres.depart} changer={(v) => changer({ depart: v })} options={[{ valeur: "", nom: "Tous" }, ...PAYS_DEPART.map((p) => ({ valeur: p.code, nom: p.nom }))]} />
          <Choix nom="Destination" valeur={filtres.destination} changer={(v) => changer({ destination: v })} options={[{ valeur: "", nom: "Toutes" }, ...DESTINATIONS.map((d) => ({ valeur: d.code, nom: d.nom }))]} />
          <Choix nom="Projet" valeur={filtres.projet} changer={(v) => changer({ projet: v })} options={[{ valeur: "", nom: "Tous" }, ...PROJETS.map((p) => ({ valeur: p.code, nom: p.nom }))]} />
          <Choix
            nom="Accès"
            valeur={filtres.acces}
            changer={(v) => changer({ acces: v })}
            options={[
              { valeur: "", nom: "Tous" },
              { valeur: "ESSAI", nom: "Essai en cours" },
              { valeur: "ACTIF", nom: "Abonné (toutes formules)" },
              ...filtresFormules(reglages?.formules),
              { valeur: "EXPIRE", nom: "Essai terminé" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-petit text-ink">
            <input type="checkbox" className="h-5 w-5 accent-[var(--green-600)]" checked={filtres.sansTel} onChange={(e) => changer({ sansTel: e.target.checked })} />
            Sans numéro de téléphone
          </label>
          <div className="flex items-center gap-3">
            <p className="montant text-petit text-ink-muted" aria-live="polite">
              {enCours && !donnees ? "Lecture" : `${entier(total)} personne${total > 1 ? "s" : ""}`}
            </p>
            {filtresActifs ? (
              <button type="button" className="min-h-[44px] text-petit font-medium text-green-700 underline" onClick={() => { setFiltreCrm(""); changer(FILTRES_VIDES); }}>
                Tout afficher
              </button>
            ) : null}
            <button type="button" aria-label="Actualiser la liste" onClick={recharger} className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
              <RefreshCw aria-hidden size={18} className={enCours ? "animate-spin" : undefined} />
            </button>
          </div>
        </div>
      </Carte>

      <Carte className="flex flex-col gap-3 text-ink">
        <ResumeCrm crm={crm} prospects={prospects} filtre={filtreCrm} setFiltre={setFiltreCrm} />
        <p className="text-mention text-ink-muted">Compté sur les {entier(prospects.length)} personne{prospects.length > 1 ? "s" : ""} de cette page.</p>
        <ReglagesCrm crm={crm} variables="{prenom} {nom} {destination} {projet} {ville} {pays}" clair />
      </Carte>

      {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
      {erreur && <Refus message={erreur} reessayer={recharger} />}
      {!donnees && enCours ? <Attente lignes={4} /> : null}

      {donnees && lignes.length === 0 ? (
        <Carte>
          <p className="text-[15px] text-ink">{filtresActifs ? "Personne ne correspond à ces filtres." : "Personne n'est encore inscrit."}</p>
          <p className="mt-1 text-petit text-ink-muted">{filtresActifs ? "Retirez un filtre ou changez la recherche." : "Les personnes apparaissent ici dès qu'elles ont rempli leur questionnaire et créé leur compte."}</p>
        </Carte>
      ) : null}

      {lignes.length > 0 ? (
        <>
          {/* Téléphone et tablette : une carte par personne */}
          <ul className={cx("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden", enCours && "opacity-60")}>
            {lignes.map((c) => {
              const { numero } = meilleurNumero(c);
              return (
                <li key={c.id} className="min-w-0">
                  <Carte className="flex h-full min-w-0 flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/admin/clients/${c.id}`} className="min-w-0">
                        <span className="block truncate text-[16px] font-semibold text-ink">{c.nom || "Sans nom"}</span>
                        <span className="block truncate text-mention text-ink-muted">{c.email ?? "E-mail inconnu"}</span>
                        <span className="montant block truncate text-mention text-ink-muted">{numero || "Pas de numéro"}</span>
                      </Link>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <BadgeAcces acces={c.acces} />
                        <span className="text-mention text-ink-muted">{detailAcces(c, maintenant)}</span>
                      </span>
                    </div>
                    <div className="text-petit">
                      <Trajet c={c} />
                    </div>
                    <Avancement c={c} />
                    <p className="text-mention text-ink-muted">
                      Inscrit le {dateCourte(c.cree_le)}
                      {c.derniere_relance ? ` · relancé ${ilYA(c.derniere_relance, maintenant)}` : ""}
                    </p>
                    <div className="mt-auto">
                      <Link href={`/admin/clients/${c.id}`} className="inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-champ border border-line bg-white px-3 text-petit font-semibold text-ink hover:border-green-600">
                        Fiche <ChevronRight aria-hidden size={16} />
                      </Link>
                      <RelanceCrm crm={crm} p={prospectDe(c)} clair />
                    </div>
                  </Carte>
                </li>
              );
            })}
          </ul>

          {/* Ordinateur : un tableau qui tient dans la largeur (colonnes fixes, textes longs coupés) */}
          <Carte className={cx("hidden p-0 lg:block", enCours && "opacity-60")}>
            <table className="w-full table-fixed text-left text-petit">
              <colgroup>
                <col />
                <col />
                <col className="w-[190px]" />
                <col className="w-[150px]" />
              </colgroup>
              <thead className="text-mention text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Personne</th>
                  <th scope="col" className="px-3 py-3 font-medium">Projet</th>
                  <th scope="col" className="px-3 py-3 font-medium">Accès</th>
                  <th scope="col" className="px-4 py-3 font-medium">Avancement</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((c) => {
                  const { numero } = meilleurNumero(c);
                  return (
                    <Fragment key={c.id}>
                    <tr className="border-t border-line align-top">
                      <td className="px-4 py-3">
                        <Link href={`/admin/clients/${c.id}`} className="block min-w-0 hover:underline">
                          <span className="block truncate text-[15px] font-semibold text-ink">{c.nom || "Sans nom"}</span>
                          <span className="block truncate text-mention text-ink-muted">{c.email ?? "E-mail inconnu"}</span>
                          <span className="montant block truncate text-mention text-ink-muted">{numero || "Pas de numéro"}</span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <Trajet c={c} />
                        <span className="montant block truncate text-mention text-ink-muted">Inscrit le {dateCourte(c.cree_le)}</span>
                      </td>
                      <td className="px-3 py-3">
                        <BadgeAcces acces={c.acces} />
                        <span className="mt-1 block text-mention text-ink-muted">{detailAcces(c, maintenant)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Avancement c={c} />
                        {c.derniere_relance ? <span className="mt-1 block text-mention text-ink-muted">relancé {ilYA(c.derniere_relance, maintenant)}</span> : null}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td colSpan={4} className="px-4 pb-3 text-ink">
                        <div className="-mt-3">
                          <RelanceCrm crm={crm} p={prospectDe(c)} clair />
                        </div>
                      </td>
                    </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </Carte>

          <Pages total={total} limite={PAR_PAGE} decalage={decalage} changer={setDecalage} />
          <p className="text-mention text-ink-muted">
            « Relancer sur WhatsApp » ouvre WhatsApp avec le message suivant de la suite (relance 1, 2, 3…), déjà écrit au prénom et à la destination de la personne. Vous le relisez avant de l&apos;envoyer. La relance est notée toute seule ; les messages se règlent dans « Messages de relance » en haut de la liste.
          </p>
        </>
      ) : null}
    </div>
  );
}
