"use client";

// Admin → Prospection : les compagnies de transport à contacter, en tête celles dont les tarifs ne sont pas affichés
// et qui ont un numéro. Un bouton crée leur lien personnel et ouvre WhatsApp avec le message déjà écrit.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, ExternalLink, MessageCircle, Phone } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { Drapeau } from "@/components/travel/Drapeau";
import { nomPays } from "@/lib/travel/continents";
import { lienAppel, lienWhatsApp, premierNumero } from "@/lib/travel/voyage";
import { changerStatut, commissionPayee, creerLien, fcfa, lireConditions, lireProspection, messageProspection, SITE, STATUTS, type Conditions, type Prospect, type StatutProspection } from "@/lib/travel/transporteurs";
import { Attente, Message, TitrePage } from "./briques";

export function ProspectionTransport() {
  const [liste, setListe] = useState<Prospect[] | null>(null);
  const [cond, setCond] = useState<Conditions | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [avis, setAvis] = useState<string | null>(null);
  const [pays, setPays] = useState("tous");
  const [statut, setStatut] = useState<StatutProspection | "tous">("tous");

  const charger = useCallback(async () => {
    try {
      const [l, c] = await Promise.all([lireProspection(), lireConditions()]);
      setListe(l);
      setCond(c);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Lecture impossible");
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  const visibles = useMemo(() => (liste ?? []).filter((p) => (pays === "tous" || p.pays === pays) && (statut === "tous" || p.statut === statut)), [liste, pays, statut]);
  const listePays = useMemo(() => [...new Set((liste ?? []).map((p) => p.pays))].sort((a, b) => nomPays(a).localeCompare(nomPays(b), "fr")), [liste]);
  const compte = (s: StatutProspection) => (liste ?? []).filter((p) => p.statut === s).length;

  async function contacter(p: Prospect) {
    if (!cond) return;
    try {
      const jeton = await creerLien(p.id);
      const lien = `${SITE}/transporteur/${jeton}`;
      const texte = messageProspection(p, cond, lien);
      const numero = premierNumero(p.whatsapp ?? p.contact_telephone ?? p.telephone);
      const wa = numero ? lienWhatsApp(numero, texte) : null;
      if (wa) window.open(wa, "_blank", "noopener");
      else {
        await navigator.clipboard.writeText(texte).catch(() => undefined);
        setAvis(`Pas de numéro WhatsApp pour ${p.nom} : le message est copié, envoyez-le par e-mail ou par SMS.`);
      }
      if (p.statut === "a_contacter") await changerStatut(p.id, "contacte");
      void charger();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Action impossible");
    }
  }

  async function copierLien(p: Prospect) {
    const jeton = await creerLien(p.id);
    await navigator.clipboard.writeText(`${SITE}/transporteur/${jeton}`).catch(() => undefined);
    setAvis(`Lien de l'espace de ${p.nom} copié.`);
    void charger();
  }

  return (
    <div className="flex flex-col gap-5">
      <TitrePage sur="Compagnies de car, train et bateau" titre="Prospection" />
      {erreur ? <Message ton="refus">{erreur}</Message> : null}
      {avis ? <Message ton="bon">{avis}</Message> : null}
      <Carte>
        <p className="text-petit text-ink-muted">
          Proposition faite à chaque compagnie : un espace gratuit pour mettre ses tarifs et horaires à jour ; en échange, {cond ? fcfa(cond.commission_fcfa) : "500 F"} de commission par passager réservé par Smart TRAVEL
          et une réduction de son choix pour nos voyageurs. Montants réglables dans Réglages (transport_commission_fcfa, transport_reduction_minimum_fcfa). Page de présentation :{" "}
          <a href="/transporteurs" target="_blank" className="font-semibold text-green-700 underline">
            /transporteurs
          </a>
          .
        </p>
      </Carte>

      {!liste ? (
        <Attente />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {[{ code: "tous" as const, nom: `Toutes (${liste.length})` }, ...STATUTS.map((s) => ({ code: s.code, nom: `${s.nom} (${compte(s.code)})` }))].map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setStatut(s.code)}
                className={cx("inline-flex min-h-[40px] items-center rounded-full border px-3 text-mention font-semibold", statut === s.code ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted")}
              >
                {s.nom}
              </button>
            ))}
            <select className="champ min-h-[40px] rounded-champ px-3 text-petit" value={pays} onChange={(e) => setPays(e.target.value)} aria-label="Pays">
              <option value="tous">Tous les pays</option>
              {listePays.map((c) => (
                <option key={c} value={c}>
                  {nomPays(c)}
                </option>
              ))}
            </select>
          </div>

          <ul className="flex flex-col gap-3">
            {visibles.map((p) => {
              const tel = premierNumero(p.contact_telephone ?? p.telephone);
              return (
                <li key={p.id}>
                  <Carte className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Drapeau code={p.pays} taille={18} />
                      <p className="font-semibold text-ink">{p.nom}</p>
                      <span className="text-mention text-ink-muted">
                        {nomPays(p.pays)} · {p.mode}
                      </span>
                      <span className="ml-auto rounded-full bg-yellow-100 px-2 py-0.5 text-mention font-semibold text-ink">{STATUTS.find((s) => s.code === p.statut)?.nom}</span>
                    </div>
                    <p className="text-petit text-ink-muted">
                      {p.lignes} trajet{p.lignes > 1 ? "s" : ""} affiché{p.lignes > 1 ? "s" : ""}, dont {p.sans_tarif} sans tarif. {tel ? `Téléphone : ${tel}.` : "Aucun numéro connu."}
                      {p.partenaire ? ` Partenaire : réduction ${fcfa(p.reduction_fcfa)}, ${p.reservations} réservation(s), commission due ${fcfa(p.commission_due)}.` : ""}
                    </p>
                    {p.note ? <p className="text-mention text-ink-muted">Note : {p.note}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      <Bouton onClick={() => void contacter(p)}>
                        <MessageCircle size={16} aria-hidden /> Écrire sur WhatsApp
                      </Bouton>
                      {tel ? (
                        <a href={lienAppel(tel)} className="inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-4 text-[15px] font-semibold text-ink">
                          <Phone size={16} aria-hidden /> Appeler
                        </a>
                      ) : null}
                      <Bouton variante="secondaire" onClick={() => void copierLien(p)}>
                        <Copy size={16} aria-hidden /> Lien de son espace
                      </Bouton>
                      {p.site ? (
                        <a href={p.site} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-4 text-[15px] font-semibold text-ink">
                          <ExternalLink size={16} aria-hidden /> Site
                        </a>
                      ) : null}
                      <select
                        aria-label="Changer le statut"
                        className="champ min-h-[48px] rounded-champ px-3 text-petit"
                        value={p.statut}
                        onChange={async (e) => {
                          await changerStatut(p.id, e.target.value as StatutProspection);
                          void charger();
                        }}
                      >
                        {STATUTS.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.nom}
                          </option>
                        ))}
                      </select>
                      {p.commission_due > 0 ? (
                        <Bouton
                          variante="or"
                          onClick={async () => {
                            const n = await commissionPayee(p.id);
                            setAvis(`${n} réservation(s) de ${p.nom} notée(s) « commission réglée ».`);
                            void charger();
                          }}
                        >
                          Commission reçue
                        </Bouton>
                      ) : null}
                    </div>
                  </Carte>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
