"use client";

// Paiements : réussis, échoués, abandonnés, en attente. Totaux du jour, de la semaine et du mois,
// recherche, dates, moyen de paiement, export pour un tableur, et un message WhatsApp prêt pour chaque personne.
// Rien ne part tout seul : le bouton ouvre WhatsApp, l'administrateur relit le message et l'envoie lui-même.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Banknote, CalendarDays, ChevronRight, Download, MessageCircle, PhoneOff, RefreshCw, TriangleAlert, Users } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { dateHeure, entier, fcfa, ilYA, lienWhatsApp, messageAdmin, versCsv } from "@/lib/travel/admin";
import { lirePaiements, lireReglages, lireTousLesPaiements, noterRelance } from "@/lib/travel/admin-base";
import {
  ENTETES_PAIEMENTS,
  ETATS,
  FILTRES_PAIEMENTS_VIDES,
  ligneCsvPaiement,
  messagePour,
  messagesPaiement,
  nomOperateur,
  numeroPourEcrire,
  ONGLETS,
  type FiltresPaiements,
  type ListePaiements,
  type OngletPaiements,
  type PaiementLigne,
} from "@/lib/travel/paiements-admin";
import { Attente, Chiffre, Choix, Etiquette, Message, Pages, Recherche, Refus, TitrePage, useChargement } from "./briques";

const PAR_PAGE = 50;

const pluriel = (n: number, un: string, plusieurs: string) => `${entier(n)} ${n > 1 ? plusieurs : un}`;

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

function Periodes({ p }: { p: ListePaiements["periodes"] }) {
  const tuiles = [
    { titre: "Aujourd'hui", c: p.jour },
    { titre: "Cette semaine (depuis lundi)", c: p.semaine },
    { titre: "Ce mois", c: p.mois },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {tuiles.map(({ titre, c }) => (
        <Chiffre
          key={titre}
          titre={titre}
          Icone={Banknote}
          valeur={entier(c?.montant ?? 0)}
          unite="FCFA encaissés"
          detail={`${pluriel(c?.reussis ?? 0, "paiement réussi", "paiements réussis")} · ${pluriel(c?.echoues ?? 0, "échoué", "échoués")} · ${pluriel(c?.abandonnes ?? 0, "abandonné", "abandonnés")}`}
        />
      ))}
    </div>
  );
}

function BoutonMessage({ p, message, noter }: { p: PaiementLigne; message: string; noter: (p: PaiementLigne, message: string) => void }) {
  const { numero, wa } = numeroPourEcrire(p);
  if (!wa) {
    return (
      <span className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-champ border border-line px-3 text-mention leading-4 text-ink-muted">
        <PhoneOff aria-hidden size={16} className="shrink-0" /> {numero ? "Numéro à corriger" : "Pas de numéro"}
      </span>
    );
  }
  const merci = p.etat === "reussi";
  return (
    <a
      href={lienWhatsApp(wa, message)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => noter(p, message)}
      className={cx(
        "inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-champ px-3 text-petit font-semibold",
        merci ? "border border-line bg-white text-ink hover:border-green-600" : "bouton-vert",
      )}
    >
      <MessageCircle aria-hidden size={16} /> {merci ? "Écrire" : "Relancer"}
      <span className="sr-only"> {p.nom || "cette personne"} sur WhatsApp</span>
    </a>
  );
}

function Etat({ p }: { p: PaiementLigne }) {
  const e = ETATS[p.etat] ?? { nom: p.etat, ton: "neutre" as const };
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <span className="flex flex-wrap gap-1">
        <Etiquette ton={e.ton}>{e.nom}</Etiquette>
        {p.etat !== "reussi" && p.paye_ensuite ? <Etiquette ton="vert">A payé ensuite</Etiquette> : null}
      </span>
      {p.motif ? <span className="text-mention leading-4 text-ink-muted">{p.motif}</span> : null}
    </span>
  );
}

function Personne({ p }: { p: PaiementLigne }) {
  const { numero } = numeroPourEcrire(p);
  return (
    <Link href={`/admin/clients/${p.user_id}`} className="block min-w-0 hover:underline">
      <span className="block truncate text-[15px] font-semibold text-ink">{p.nom || "Sans nom"}</span>
      <span className="block truncate text-mention text-ink-muted">{p.email ?? "E-mail inconnu"}</span>
      <span className="montant block truncate text-mention text-ink-muted">{numero || "Pas de numéro"}</span>
    </Link>
  );
}

function Relance({ p, maintenant }: { p: PaiementLigne; maintenant: Date }) {
  return p.derniere_relance ? <span className="block text-mention text-ink-muted">écrit {ilYA(p.derniere_relance, maintenant)}</span> : null;
}

export function Paiements() {
  const [filtres, setFiltres] = useState<FiltresPaiements>(FILTRES_PAIEMENTS_VIDES);
  const [decalage, setDecalage] = useState(0);
  const [exportEnCours, setExportEnCours] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);
  const maintenant = useMemo(() => new Date(), []);

  // Lien direct : /admin/paiements?etat=a_relancer (depuis la vue d'ensemble ou un favori).
  useEffect(() => {
    const etat = new URLSearchParams(window.location.search).get("etat") ?? "";
    if (ONGLETS.some((o) => o.code === etat)) setFiltres((f) => ({ ...f, etat: etat as OngletPaiements }));
  }, []);

  const cle = JSON.stringify([filtres, decalage]);
  const { donnees, erreur, enCours, recharger, setDonnees } = useChargement(() => lirePaiements(filtres, PAR_PAGE, decalage), cle);
  const { donnees: reglages } = useChargement(lireReglages, "reglages");
  const messages = useMemo(() => messagesPaiement(reglages?.reglages), [reglages]);

  function changer(morceau: Partial<FiltresPaiements>) {
    setDecalage(0);
    setFiltres((f) => ({ ...f, ...morceau }));
  }

  function noter(p: PaiementLigne, message: string) {
    noterRelance(p.user_id, message)
      .then((r) => setDonnees((d) => (d ? { ...d, lignes: d.lignes.map((l) => (l.user_id === p.user_id ? { ...l, derniere_relance: r.cree_le } : l)) } : d)))
      .catch((e) => setAvis({ ton: "refus", texte: `WhatsApp s'est ouvert, mais le message n'a pas pu être noté dans la fiche. ${messageAdmin(e)}` }));
  }

  async function exporter() {
    setExportEnCours(true);
    setAvis(null);
    try {
      const tout = await lireTousLesPaiements(filtres);
      const jour = new Date().toISOString().slice(0, 10);
      const onglet = ONGLETS.find((o) => o.code === filtres.etat)?.nom ?? "tous";
      telecharger(`smart-travel-paiements-${onglet.toLowerCase().replace(/[^a-z]+/g, "-")}-${jour}.csv`, versCsv(ENTETES_PAIEMENTS, tout.map(ligneCsvPaiement)));
      setAvis({ ton: "bon", texte: `Fichier prêt : ${pluriel(tout.length, "paiement", "paiements")}. Il s'ouvre dans Excel ou Google Sheets.` });
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAdmin(e) });
    } finally {
      setExportEnCours(false);
    }
  }

  const lignes = donnees?.lignes ?? [];
  const total = donnees?.total ?? 0;
  const onglets = donnees?.onglets;
  const filtresActifs = filtres.recherche || filtres.du || filtres.au || filtres.operateur;
  const ongletActif = ONGLETS.find((o) => o.code === filtres.etat) ?? ONGLETS[ONGLETS.length - 1];

  return (
    <div className="flex flex-col gap-4">
      <TitrePage
        sur="Administration"
        titre="Paiements"
        droite={
          <Bouton variante="secondaire" className="min-h-[44px]" onClick={exporter} disabled={exportEnCours || total === 0}>
            <Download aria-hidden size={16} /> {exportEnCours ? "Préparation" : "Exporter (CSV)"}
          </Bouton>
        }
      />

      {donnees ? <Periodes p={donnees.periodes} /> : null}

      {/* Onglets : défilent de côté sur téléphone */}
      <div role="tablist" aria-label="État des paiements" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ONGLETS.map((o) => {
          const actif = o.code === filtres.etat;
          const n = onglets ? onglets[o.cle] : null;
          return (
            <button
              key={o.code || "tous"}
              type="button"
              role="tab"
              aria-selected={actif}
              onClick={() => changer({ etat: o.code })}
              className={cx(
                "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-petit font-semibold transition-colors",
                actif ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted hover:text-ink",
              )}
            >
              {o.nom}
              {typeof n === "number" ? (
                <span className={cx("montant rounded-full px-2 text-mention", actif ? "bg-white" : "bg-green-100", o.code === "a_relancer" && n > 0 && "text-danger")}>{entier(n)}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <Carte className="flex flex-col gap-3">
        <Recherche nom="Chercher un paiement" exemple="Nom, e-mail, numéro, formule ou référence" valeur={filtres.recherche} changer={(v) => changer({ recherche: v })} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="flex min-w-0 flex-col gap-1 text-mention text-ink-muted">
            Du
            <input type="date" className="champ" value={filtres.du} max={filtres.au || undefined} onChange={(e) => changer({ du: e.target.value })} />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-mention text-ink-muted">
            Au
            <input type="date" className="champ" value={filtres.au} min={filtres.du || undefined} onChange={(e) => changer({ au: e.target.value })} />
          </label>
          <Choix
            nom="Moyen de paiement"
            valeur={filtres.operateur}
            changer={(v) => changer({ operateur: v })}
            options={[{ valeur: "", nom: "Tous" }, ...(donnees?.operateurs ?? []).map((o) => ({ valeur: o, nom: nomOperateur(o) || o }))]}
          />
          <div className="flex items-end gap-2">
            <Bouton variante="secondaire" className="min-h-[44px] flex-1" onClick={() => {
              const j = new Date();
              const iso = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, "0")}-${String(j.getDate()).padStart(2, "0")}`;
              changer({ du: iso, au: iso });
            }}>
              <CalendarDays aria-hidden size={16} /> Aujourd&apos;hui
            </Bouton>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="montant text-petit text-ink-muted" aria-live="polite">
            {enCours && !donnees
              ? "Lecture"
              : `${pluriel(total, "paiement", "paiements")}${filtres.etat === "reussi" || filtres.etat === "" ? ` · ${fcfa(onglets?.montant_reussi ?? 0)} encaissés` : ""}`}
          </p>
          <div className="flex items-center gap-3">
            {filtresActifs ? (
              <button type="button" className="min-h-[44px] text-petit font-medium text-green-700 underline" onClick={() => changer({ recherche: "", du: "", au: "", operateur: "" })}>
                Retirer les filtres
              </button>
            ) : null}
            <button type="button" aria-label="Actualiser la liste" onClick={recharger} className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
              <RefreshCw aria-hidden size={18} className={enCours ? "animate-spin" : undefined} />
            </button>
          </div>
        </div>
      </Carte>

      {filtres.etat === "a_relancer" ? (
        <p className="flex items-start gap-2 text-petit text-ink-muted">
          <TriangleAlert aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
          Paiements échoués ou abandonnés de personnes qui n&apos;ont pas payé depuis. « Relancer » ouvre WhatsApp avec un message à leur prénom et le lien pour réessayer.
        </p>
      ) : filtres.etat ? (
        <p className="text-petit text-ink-muted">{ETATS[filtres.etat].aide}</p>
      ) : null}

      {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
      {erreur && <Refus message={erreur} reessayer={recharger} />}
      {!donnees && enCours ? <Attente lignes={4} /> : null}

      {donnees && lignes.length === 0 ? (
        <Carte>
          <p className="text-[15px] text-ink">{filtresActifs ? "Aucun paiement ne correspond à ces filtres." : `Aucun paiement dans « ${ongletActif.nom} ».`}</p>
          <p className="mt-1 text-petit text-ink-muted">{filtresActifs ? "Retirez un filtre ou changez la recherche." : "Les paiements apparaissent ici dès qu'une personne lance un paiement depuis la page Abonnement."}</p>
        </Carte>
      ) : null}

      {lignes.length > 0 ? (
        <>
          {/* Téléphone et tablette : une carte par paiement */}
          <ul className={cx("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden", enCours && "opacity-60")}>
            {lignes.map((p) => (
              <li key={p.id} className="min-w-0">
                <Carte className="flex h-full min-w-0 flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <Personne p={p} />
                    <span className="shrink-0 text-right">
                      <span className="montant block text-[16px] font-semibold text-ink">{fcfa(p.montant_fcfa)}</span>
                      <span className="block text-mention text-ink-muted">{p.formule}</span>
                    </span>
                  </div>
                  <Etat p={p} />
                  <p className="text-mention text-ink-muted">
                    {dateHeure(p.cree_le)}
                    {p.operateur ? ` · ${nomOperateur(p.operateur)}` : ""}
                    {p.telephone_paiement ? <span className="montant"> · {p.telephone_paiement}</span> : null}
                  </p>
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <Link href={`/admin/clients/${p.user_id}`} className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-champ border border-line bg-white px-3 text-petit font-semibold text-ink hover:border-green-600">
                      <Users aria-hidden size={16} /> Fiche <ChevronRight aria-hidden size={16} />
                    </Link>
                    <BoutonMessage p={p} message={messagePour(p, messages)} noter={noter} />
                  </div>
                  <Relance p={p} maintenant={maintenant} />
                </Carte>
              </li>
            ))}
          </ul>

          {/* Ordinateur : un tableau qui tient dans la largeur */}
          <Carte className={cx("hidden p-0 lg:block", enCours && "opacity-60")}>
            <table className="w-full table-fixed text-left text-petit">
              <colgroup>
                <col className="w-[130px]" />
                <col />
                <col className="w-[170px]" />
                <col className="w-[150px]" />
                <col />
                <col className="w-[130px]" />
              </colgroup>
              <thead className="text-mention text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Date</th>
                  <th scope="col" className="px-3 py-3 font-medium">Personne</th>
                  <th scope="col" className="px-3 py-3 font-medium">Formule et montant</th>
                  <th scope="col" className="px-3 py-3 font-medium">Moyen</th>
                  <th scope="col" className="px-3 py-3 font-medium">État</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Message</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((p) => (
                  <tr key={p.id} className="border-t border-line align-top">
                    <td className="montant px-4 py-3 text-ink">
                      <span className="block">{dateHeure(p.cree_le).split(" à ")[0]}</span>
                      <span className="block text-mention text-ink-muted">{dateHeure(p.cree_le).split(" à ")[1]}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Personne p={p} />
                    </td>
                    <td className="px-3 py-3">
                      <span className="montant block font-semibold text-ink">{fcfa(p.montant_fcfa)}</span>
                      <span className="block truncate text-mention text-ink-muted">
                        {p.formule}
                        {p.jours ? ` · ${p.jours} jours` : ""}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block truncate text-ink">{nomOperateur(p.operateur) || "Inconnu"}</span>
                      {p.telephone_paiement ? <span className="montant block truncate text-mention text-ink-muted">{p.telephone_paiement}</span> : null}
                    </td>
                    <td className="px-3 py-3">
                      <Etat p={p} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <BoutonMessage p={p} message={messagePour(p, messages)} noter={noter} />
                      <Relance p={p} maintenant={maintenant} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Carte>

          <Pages total={total} limite={PAR_PAGE} decalage={decalage} changer={setDecalage} />
          <p className="text-mention text-ink-muted">
            « Relancer » et « Écrire » ouvrent WhatsApp avec un message déjà écrit au prénom de la personne, avec sa formule et son montant. Rien ne part tout seul : vous le relisez avant de l&apos;envoyer. Les deux messages se changent dans l&apos;onglet Réglages (« Messages de relance WhatsApp »).
          </p>
        </>
      ) : null}
    </div>
  );
}
