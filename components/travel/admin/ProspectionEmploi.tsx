"use client";

// Admin → Prospection emploi : la fiche de prospection des entreprises qui publient en ce moment des offres d'emploi ailleurs
// (FNE, Emploi.cm, Emploi.ci, Africarrières, Cameroon Desk, GoAfrica, affiches). But : qu'elles viennent publier leurs offres
// directement sur Smart Travel (1 000 FCFA par offre). La liste se met à jour seule à chaque collecte ; le suivi est gardé.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Mail, MessageCircle, Phone } from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { Drapeau } from "@/components/travel/Drapeau";
import { lienWhatsApp, numeroComplet, PAYS_LOCAUX, SOURCES } from "@/lib/travel/emploi";
import { csvSmartRadar, LIEN_RECRUTEURS, lienEmail, lireProspectsEmploi, messageWhatsApp, PRIX_OFFRE, STATUTS_PROSPECT, suivreProspect, type ProspectEmploi, type StatutProspect } from "@/lib/travel/prospection-emploi";
import { Attente, Message, TitrePage } from "./briques";

export function ProspectionEmploi() {
  const [liste, setListe] = useState<ProspectEmploi[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [avis, setAvis] = useState<string | null>(null);
  const [pays, setPays] = useState("tous");
  const [statut, setStatut] = useState<StatutProspect | "tous">("tous");
  const [avecContact, setAvecContact] = useState(true);

  const charger = useCallback(async () => {
    try {
      setListe(await lireProspectsEmploi());
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Lecture impossible");
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  const visibles = useMemo(
    () => (liste ?? []).filter((p) => (pays === "tous" || p.pays === pays) && (statut === "tous" || p.statut === statut) && (!avecContact || p.emails.length + p.telephones.length > 0)),
    [liste, pays, statut, avecContact],
  );
  const listePays = useMemo(() => [...new Set((liste ?? []).map((p) => p.pays))].sort(), [liste]);
  const compte = (s: StatutProspect) => (liste ?? []).filter((p) => p.statut === s).length;

  async function marquer(p: ProspectEmploi, s: StatutProspect) {
    try {
      await suivreProspect(p.cle, s);
      setListe((l) => (l ?? []).map((x) => (x.cle === p.cle ? { ...x, statut: s } : x)));
    } catch (e) {
      setAvis(e instanceof Error ? e.message : "Enregistrement impossible");
    }
  }
  async function copier(p: ProspectEmploi) {
    try {
      await navigator.clipboard.writeText(messageWhatsApp(p));
      setAvis(`Message pour ${p.entreprise} copié.`);
    } catch {
      setAvis("Copie impossible : sélectionnez le message à la main.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <TitrePage sur="Smart Travel · Admin" titre="Prospection emploi" />
      <Carte className="flex flex-col gap-2">
        <p className="text-petit text-ink">
          Les entreprises qui publient en ce moment des offres d&apos;emploi ailleurs. Invitez-les à publier directement sur Smart Travel ({PRIX_OFFRE} par offre). Lien à leur envoyer :
        </p>
        <a href={LIEN_RECRUTEURS} target="_blank" rel="noopener noreferrer" className="break-all text-petit font-semibold text-green-700 underline">
          {LIEN_RECRUTEURS}
        </a>
        <p className="text-mention text-ink-muted">La liste se met à jour toute seule à chaque collecte des offres. Les contacts sont ceux écrits dans leurs annonces.</p>
      </Carte>

      {erreur ? <Message ton="refus">{erreur}</Message> : null}
      {avis ? <Message ton="bon">{avis}</Message> : null}
      {!liste && !erreur ? <Attente lignes={5} /> : null}

      {liste ? (
        <>
          <div className="flex flex-wrap gap-2 text-petit">
            <span className="rounded-full border border-line px-3 py-1">{liste.length} entreprises</span>
            {STATUTS_PROSPECT.map((s) => (
              <span key={s.code} className="rounded-full border border-line px-3 py-1">
                {s.nom} : {compte(s.code)}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={pays} onChange={(e) => setPays(e.target.value)} className="min-h-[44px] rounded-champ border border-line bg-white px-3 text-petit text-ink" aria-label="Pays">
              <option value="tous">Tous les pays</option>
              {listePays.map((c) => (
                <option key={c} value={c}>
                  {PAYS_LOCAUX[c] ?? c}
                </option>
              ))}
            </select>
            <select value={statut} onChange={(e) => setStatut(e.target.value as StatutProspect | "tous")} className="min-h-[44px] rounded-champ border border-line bg-white px-3 text-petit text-ink" aria-label="Statut">
              <option value="tous">Tous les statuts</option>
              {STATUTS_PROSPECT.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.nom}
                </option>
              ))}
            </select>
            <label className="flex min-h-[44px] items-center gap-2 text-petit text-ink">
              <input type="checkbox" checked={avecContact} onChange={(e) => setAvecContact(e.target.checked)} /> Seulement avec un contact
            </label>
            <span className="text-petit text-ink-muted">{visibles.length} affichées</span>
            <button
              type="button"
              onClick={() => {
                const url = URL.createObjectURL(new Blob([csvSmartRadar(visibles)], { type: "text/csv;charset=utf-8" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = `prospects-emploi-smart-travel-${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 2000);
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-green-600 bg-white px-3 text-petit font-semibold text-green-700"
            >
              <Download aria-hidden size={16} /> Télécharger pour Smart Radar ({visibles.length})
            </button>
          </div>

          <ul className="flex flex-col gap-3">
            {visibles.map((p) => (
              <li key={p.cle} className="carte flex flex-col gap-2 rounded-carte p-4">
                <div className="flex gap-3">
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-champ border border-line bg-white object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[16px] font-semibold text-ink">
                      <Drapeau code={p.pays} /> {p.entreprise}
                    </p>
                    <p className="text-petit text-ink-muted">
                      {p.offres} offre{p.offres > 1 ? "s" : ""} en ce moment · {p.postes.join(" · ")}
                    </p>
                    <p className="text-mention text-ink-muted">Vue sur : {p.sources.split(",").map((s) => SOURCES[s] ?? s).join(", ")}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.telephones.map((t) => (
                    <a key={t} href={lienWhatsApp(t) + `?text=${encodeURIComponent(messageWhatsApp(p))}`} target="_blank" rel="noopener noreferrer" onClick={() => void marquer(p, p.statut === "a_contacter" ? "contacte" : p.statut)} className="bouton-vert inline-flex min-h-[44px] items-center gap-1 rounded-champ px-3 text-petit font-semibold">
                      <MessageCircle aria-hidden size={16} /> WhatsApp {t}
                    </a>
                  ))}
                  {p.telephones.map((t) => (
                    <a key={`appel-${t}`} href={`tel:+${numeroComplet(t)}`} className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit text-ink">
                      <Phone aria-hidden size={16} /> Appeler
                    </a>
                  ))}
                  {p.emails.length ? (
                    <a href={lienEmail(p)} onClick={() => void marquer(p, p.statut === "a_contacter" ? "contacte" : p.statut)} className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-green-600 bg-white px-3 text-petit font-semibold text-green-700">
                      <Mail aria-hidden size={16} /> E-mail ({p.emails.join(", ")})
                    </a>
                  ) : null}
                  <button type="button" onClick={() => void copier(p)} className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit text-ink">
                    <Copy aria-hidden size={16} /> Copier le message
                  </button>
                  {p.lien ? (
                    <a href={p.lien} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit text-ink">
                      <ExternalLink aria-hidden size={16} /> Son annonce
                    </a>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Suivi de ${p.entreprise}`}>
                  {STATUTS_PROSPECT.map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      aria-pressed={p.statut === s.code}
                      onClick={() => void marquer(p, s.code)}
                      className={cx("min-h-[36px] rounded-full border px-3 text-mention", p.statut === s.code ? "border-green-600 bg-green-600 text-white" : "border-line bg-white text-ink")}
                    >
                      {s.nom}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
