"use client";
// CRM DE RELANCE commun aux sites (Frank, 13/12/2026) — les écrans : à copier tels quels dans chaque dépôt, avec crm.ts.
//   const crm = useCrm("job", prospects, appeler, MESSAGES_PAR_DEFAUT);
//   <ResumeCrm crm={crm} … />  en haut de la liste (compteurs + « à relancer aujourd'hui »)
//   <RelanceCrm crm={crm} p={prospect} />  sur chaque carte (bouton WhatsApp qui note la relance, statut, prochaine date)
//   <ReglagesCrm crm={crm} variables="{metier} {ville}" />  la suite de messages, modifiable
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AIDE_VARIABLES, STATUTS, aRelancer, depuis, messageSuivant, numeroWa, quand,
  type AppelCrm, type FicheCrm, type MessagesCrm, type ProspectCrm, type StatutCrm,
} from "./crm";

export type Crm = ReturnType<typeof useCrm>;

export function useCrm(site: string, prospects: ProspectCrm[], appeler: AppelCrm, parDefaut: string[]) {
  const [fiches, setFiches] = useState<Record<string, FicheCrm>>({});
  const [reglages, setReglages] = useState<MessagesCrm | null>(null);
  const [erreur, setErreur] = useState("");
  const cles = useMemo(() => prospects.map((p) => p.cle).sort().join(","), [prospects]);

  useEffect(() => {
    let vivant = true;
    appeler<FicheCrm[]>("crm_lire", { p_site: site, p_cles: null })
      .then((l) => { if (vivant) setFiches(Object.fromEntries((l ?? []).map((f) => [f.cle, f]))); })
      .catch((e) => vivant && setErreur(String(e?.message ?? e)));
    appeler<MessagesCrm>("crm_messages_lire", { p_site: site })
      .then((m) => vivant && setReglages({ messages: (m?.messages ?? []).filter(Boolean), delai_jours: m?.delai_jours ?? 3 }))
      .catch(() => vivant && setReglages({ messages: [], delai_jours: 3 }));
    return () => { vivant = false; };
  }, [site, cles, appeler]);

  const messages = reglages?.messages.length ? reglages.messages : parDefaut;

  const relancer = useCallback((p: ProspectCrm) => {
    const numero = numeroWa(p.telephone);
    if (!numero) return;
    const { texte } = messageSuivant(messages, fiches[p.cle], p);
    // WhatsApp s'ouvre tout de suite (dans le clic), la relance est notée juste après
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texte)}`, "_blank", "noopener,noreferrer");
    const avant = fiches[p.cle];
    setFiches((f) => ({ ...f, [p.cle]: { ...(avant ?? { site, cle: p.cle, nom: p.nom, telephone: p.telephone, note: "", cree_le: new Date().toISOString(), prochaine_le: null }), statut: avant && ["client", "perdu", "repondu"].includes(avant.statut) ? avant.statut : "relance", relances: (avant?.relances ?? 0) + 1, derniere_le: new Date().toISOString(), maj_le: new Date().toISOString() } as FicheCrm }));
    appeler<FicheCrm>("crm_relancer", { p_site: site, p_cle: p.cle, p_nom: p.nom, p_telephone: p.telephone, p_message: texte })
      .then((r) => r && setFiches((f) => ({ ...f, [p.cle]: r })))
      .catch((e) => setErreur(`Relance non notée : ${String(e?.message ?? e)}`));
  }, [appeler, fiches, messages, site]);

  const modifier = useCallback(async (p: ProspectCrm, champs: { statut?: StatutCrm; note?: string; prochaine?: string | null }) => {
    try {
      const r = await appeler<FicheCrm>("crm_modifier", {
        p_site: site, p_cle: p.cle, p_nom: p.nom, p_telephone: p.telephone,
        p_statut: champs.statut ?? null, p_note: champs.note ?? null, p_prochaine: champs.prochaine ?? null,
      });
      if (r) setFiches((f) => ({ ...f, [p.cle]: r }));
    } catch (e) { setErreur(String((e as Error)?.message ?? e)); }
  }, [appeler, site]);

  const enregistrerMessages = useCallback(async (liste: string[], delai: number) => {
    const propres = liste.map((m) => m.trim()).filter(Boolean);
    await appeler<null>("crm_messages_ecrire", { p_site: site, p_messages: propres, p_delai: delai });
    setReglages({ messages: propres, delai_jours: delai });
  }, [appeler, site]);

  return { site, fiches, messages, parDefaut, delai: reglages?.delai_jours ?? 3, charge: reglages !== null, erreur, relancer, modifier, enregistrerMessages };
}

/** Compteurs par statut + filtre « à relancer aujourd'hui ». `filtre` vaut "" (tous), "a_relancer" ou un statut. */
export function ResumeCrm({ crm, prospects, filtre, setFiltre }: {
  crm: Crm; prospects: ProspectCrm[]; filtre: string; setFiltre: (f: string) => void;
}) {
  const n = (s: string) => prospects.filter((p) => (s === "a_relancer" ? aRelancer(crm.fiches[p.cle]) && !!numeroWa(p.telephone) : (crm.fiches[p.cle]?.statut ?? "nouveau") === s)).length;
  const puce = (id: string, nom: string, couleur: string) => (
    <button key={id} type="button" onClick={() => setFiltre(filtre === id ? "" : id)} aria-pressed={filtre === id}
      className="inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-[13.5px] font-bold"
      style={filtre === id ? { background: couleur, borderColor: couleur, color: "#111" } : { borderColor: "rgba(127,127,127,.35)" }}>
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: couleur }} />{nom} · {n(id)}
    </button>
  );
  return (
    <div className="space-y-2">
      <p className="text-[13px] font-bold uppercase tracking-wider opacity-60">Relances (CRM)</p>
      <div className="flex flex-wrap gap-2">
        {puce("a_relancer", "À relancer aujourd'hui", "#25D366")}
        {STATUTS.map((s) => puce(s.id, s.nom, s.couleur))}
      </div>
      {crm.erreur && <p className="text-[13px] text-red-400">{crm.erreur}</p>}
    </div>
  );
}

export const filtrerCrm = (crm: Crm, p: ProspectCrm, filtre: string) =>
  !filtre || (filtre === "a_relancer" ? aRelancer(crm.fiches[p.cle]) && !!numeroWa(p.telephone) : (crm.fiches[p.cle]?.statut ?? "nouveau") === filtre);

/** Sur chaque carte : où en est la personne, et le bouton qui envoie le bon message puis note la relance. */
export function RelanceCrm({ crm, p, clair = false }: { crm: Crm; p: ProspectCrm; clair?: boolean }) {
  const f = crm.fiches[p.cle];
  const statut = STATUTS.find((s) => s.id === (f?.statut ?? "nouveau")) ?? STATUTS[0];
  const numero = numeroWa(p.telephone);
  const { texte, numero: n } = messageSuivant(crm.messages, f, p);
  const [voir, setVoir] = useState(false);
  const bord = clair ? "rgba(0,0,0,.15)" : "rgba(255,255,255,.2)";
  return (
    <div className="mt-3 space-y-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-extrabold" style={{ background: statut.couleur, color: "#111" }}>{statut.nom}</span>
        {f?.relances ? <span className="opacity-70">{f.relances} relance{f.relances > 1 ? "s" : ""} · dernière {depuis(f.derniere_le)}</span> : null}
        {f?.prochaine_le && f.statut !== "client" && f.statut !== "perdu" ? <span className="font-bold" style={{ color: aRelancer(f) ? "#25D366" : undefined }}>· prochaine {quand(f.prochaine_le)}</span> : null}
      </p>
      {numero ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => crm.relancer(p)} disabled={!texte}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-extrabold disabled:opacity-50" style={{ background: "#25D366", color: "#062b16" }}>
            {f?.relances ? `Relance n° ${n} sur WhatsApp` : "Relancer sur WhatsApp"}
          </button>
          <a href={`tel:+${numero}`} className="inline-flex min-h-11 items-center rounded-full border px-4 text-[14px] font-bold" style={{ borderColor: bord }}>+{numero}</a>
          <select value={f?.statut ?? "nouveau"} onChange={(e) => void crm.modifier(p, { statut: e.target.value as StatutCrm })} aria-label="Statut"
            className="min-h-11 rounded-full border bg-transparent px-3 text-[13.5px] font-bold" style={{ borderColor: bord }}>
            {STATUTS.map((s) => <option key={s.id} value={s.id} className="text-black">{s.nom}</option>)}
          </select>
          <button type="button" onClick={() => setVoir(!voir)} className="min-h-11 px-2 text-[13px] font-bold underline opacity-75">{voir ? "Masquer" : "Voir"} le message</button>
        </div>
      ) : <p className="text-[13px] opacity-60">Pas de numéro WhatsApp</p>}
      {voir && <p className="whitespace-pre-wrap rounded-xl border p-3 text-[13px] leading-relaxed opacity-90" style={{ borderColor: bord }}>{texte || "Aucun message : ajoutez-en dans « Messages de relance »."}</p>}
    </div>
  );
}

/** La suite de messages de relance du site (relance 1, 2, 3…) et le nombre de jours avant la suivante. */
export function ReglagesCrm({ crm, variables, clair = false }: { crm: Crm; variables: string; clair?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [liste, setListe] = useState<string[]>([]);
  const [delai, setDelai] = useState(3);
  const [etat, setEtat] = useState("");
  const bord = clair ? "rgba(0,0,0,.15)" : "rgba(255,255,255,.2)";
  const ouvrir = () => { setListe(crm.messages.length ? [...crm.messages] : [""]); setDelai(crm.delai); setOuvert(true); setEtat(""); };
  if (!ouvert) return <button type="button" onClick={ouvrir} className="min-h-10 text-[14px] font-bold underline">Messages de relance ({crm.messages.length})</button>;
  return (
    <div className="space-y-3 rounded-2xl border p-4" style={{ borderColor: bord }}>
      <p className="text-[15px] font-extrabold">Messages de relance</p>
      <p className="text-[13px] opacity-70">Relance 1 = message 1, relance 2 = message 2… puis on recommence. {AIDE_VARIABLES} Ici : {variables}</p>
      {liste.map((m, i) => (
        <label key={i} className="block">
          <span className="flex items-center justify-between text-[13px] font-bold">Message {i + 1}
            {liste.length > 1 && <button type="button" onClick={() => setListe(liste.filter((_, j) => j !== i))} className="font-bold text-red-400">Retirer</button>}
          </span>
          <textarea value={m} onChange={(e) => setListe(liste.map((x, j) => (j === i ? e.target.value : x)))} rows={4}
            className="mt-1 w-full rounded-xl border bg-transparent p-3 text-[14px]" style={{ borderColor: bord }} />
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setListe([...liste, ""])} className="min-h-10 rounded-full border px-4 text-[14px] font-bold" style={{ borderColor: bord }}>+ Ajouter un message</button>
        <label className="flex items-center gap-2 text-[14px]">Relance suivante après
          <input type="number" min={1} max={60} value={delai} onChange={(e) => setDelai(Number(e.target.value) || 3)} className="w-16 rounded-lg border bg-transparent px-2 py-1" style={{ borderColor: bord }} /> jours
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={async () => { setEtat("…"); try { await crm.enregistrerMessages(liste, delai); setEtat("Enregistré"); setOuvert(false); } catch (e) { setEtat(String((e as Error)?.message ?? e)); } }}
          className="min-h-11 rounded-full px-5 text-[14px] font-extrabold" style={{ background: "#FFD400", color: "#111" }}>Enregistrer</button>
        <button type="button" onClick={() => setListe([...crm.parDefaut])} className="min-h-11 rounded-full border px-4 text-[14px] font-bold" style={{ borderColor: bord }}>Messages proposés</button>
        <button type="button" onClick={() => setOuvert(false)} className="min-h-11 px-3 text-[14px] font-bold opacity-70">Fermer</button>
        {etat && <span className="self-center text-[13px] opacity-75">{etat}</span>}
      </div>
    </div>
  );
}
