"use client";

// Liste de prospection à cocher (lien secret /prospection/<jeton>, ouvert depuis Telegram sur le téléphone de Frank).
// Pour chaque compagnie : « Envoyer le message » ouvre WhatsApp avec le message prêt (et le lien personnel de la
// compagnie), puis la case « Validé » note que le message est parti. Tout est enregistré dans la base.

import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { cx } from "@/components/ui/base";
import { Drapeau } from "@/components/travel/Drapeau";
import { supabase } from "@/lib/supabase";
import { nomPays } from "@/lib/travel/continents";
import { messageProspection, SITE, STATUTS, type Conditions, type StatutProspection } from "@/lib/travel/transporteurs";
import { lienAppel, lienWhatsApp, premierNumero } from "@/lib/travel/voyage";

type Compagnie = {
  id: string;
  pays: string;
  nom: string;
  mode: string;
  telephone: string | null;
  whatsapp: string | null;
  partenaire: boolean;
  lignes: number;
  sans_tarif: number;
  statut: StatutProspection;
  contact_nom: string | null;
  contact_telephone: string | null;
  contacte_le: string | null;
};

const fait = (s: StatutProspection) => s !== "a_contacter";

export function ListeACocher({ jeton }: { jeton: string }) {
  const [liste, setListe] = useState<Compagnie[] | null>(null);
  const [cond, setCond] = useState<Conditions | null>(null);
  const [erreur, setErreur] = useState("");
  const [filtre, setFiltre] = useState<"a_faire" | "valides" | "toutes">("a_faire");
  const [enCours, setEnCours] = useState<string | null>(null);

  const appeler = useCallback(async <T,>(f: string, p: Record<string, unknown>) => {
    const b = await supabase();
    const { data, error } = await b.rpc(f, { p_jeton: jeton, ...p });
    if (error) throw new Error(error.message);
    return data as T;
  }, [jeton]);

  const charger = useCallback(async () => {
    try {
      const d = await appeler<{ conditions: Conditions; compagnies: Compagnie[] }>("tv_prospection_liste", {});
      setListe(d.compagnies);
      setCond(d.conditions);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Lien non valable");
    }
  }, [appeler]);
  useEffect(() => {
    void charger();
  }, [charger]);

  async function cocher(c: Compagnie, valeur: boolean) {
    setEnCours(c.id);
    try {
      const statut = await appeler<StatutProspection>("tv_prospection_cocher", { p_op: c.id, p_fait: valeur });
      setListe((l) => l?.map((x) => (x.id === c.id ? { ...x, statut } : x)) ?? l);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Enregistrement impossible");
    } finally {
      setEnCours(null);
    }
  }

  async function envoyer(c: Compagnie) {
    if (!cond) return;
    // La fenêtre est ouverte tout de suite (sinon le téléphone la bloque), puis on y met l'adresse WhatsApp.
    const fenetre = window.open("", "_blank");
    try {
      const j = await appeler<string>("tv_prospection_lien", { p_op: c.id });
      const texte = messageProspection(c, cond, `${SITE}/transporteur/${j}`);
      const numero = premierNumero(c.whatsapp ?? c.contact_telephone ?? c.telephone);
      const wa = numero ? lienWhatsApp(numero, texte) : null;
      if (wa && fenetre) fenetre.location.href = wa;
      else if (wa) window.location.href = wa;
      else fenetre?.close();
    } catch (e) {
      fenetre?.close();
      setErreur(e instanceof Error ? e.message : "Envoi impossible");
    }
  }

  const visibles = useMemo(() => (liste ?? []).filter((c) => (filtre === "toutes" ? true : filtre === "valides" ? fait(c.statut) : !fait(c.statut))), [liste, filtre]);
  const groupes = useMemo(() => {
    const m = new Map<string, Compagnie[]>();
    for (const c of visibles) m.set(c.pays, [...(m.get(c.pays) ?? []), c]);
    return [...m.entries()].sort((a, b) => nomPays(a[0]).localeCompare(nomPays(b[0]), "fr"));
  }, [visibles]);

  if (erreur && !liste) return <p className="carte rounded-carte p-4 text-ink">{erreur}</p>;
  if (!liste) return <p className="text-ink-muted">Chargement…</p>;
  const valides = liste.filter((c) => fait(c.statut)).length;

  return (
    <div className="flex flex-col gap-4" data-pas-traduire>
      <div className="carte-phare sticky top-2 z-10 flex flex-col gap-2 rounded-carte p-4">
        <p className="font-titre text-[20px] font-bold text-ink">
          {valides} / {liste.length} compagnies validées
        </p>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-[#FFD400] transition-[width] duration-500" style={{ width: `${Math.round((valides / Math.max(liste.length, 1)) * 100)}%` }} />
        </div>
        <div className="flex gap-2">
          {(
            [
              ["a_faire", `À faire (${liste.length - valides})`],
              ["valides", `Validées (${valides})`],
              ["toutes", "Toutes"],
            ] as const
          ).map(([k, nom]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFiltre(k)}
              className={cx("inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full border px-2 text-mention font-semibold", filtre === k ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted")}
            >
              {nom}
            </button>
          ))}
        </div>
      </div>
      {erreur ? <p className="text-petit text-danger">{erreur}</p> : null}

      {groupes.map(([pays, cs]) => (
        <section key={pays} className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-petit font-bold uppercase tracking-wide text-[#FFD400]">
            <Drapeau code={pays} taille={16} /> {nomPays(pays)}
          </h2>
          <ul className="flex flex-col gap-2">
            {cs.map((c) => {
              const tel = premierNumero(c.contact_telephone ?? c.telephone ?? c.whatsapp);
              const coche = fait(c.statut);
              return (
                <li key={c.id} className={cx("carte flex flex-col gap-2 rounded-carte p-3 transition-opacity", coche && "opacity-70")}>
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-6 w-6 shrink-0 accent-[#2bd47d]"
                      checked={coche}
                      disabled={enCours === c.id}
                      onChange={(e) => void cocher(c, e.target.checked)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={cx("block font-semibold text-ink", coche && "line-through decoration-2")}>{c.nom}</span>
                      <span className="block text-mention text-ink-muted">
                        {c.mode} · {tel ?? "sans numéro"}
                        {c.sans_tarif ? ` · ${c.sans_tarif} trajet(s) sans tarif` : ""}
                      </span>
                      <span className="mt-0.5 inline-block rounded-full bg-yellow-100 px-2 text-mention font-semibold text-ink">{coche ? "Validé" : "À contacter"}{c.statut !== "contacte" && c.statut !== "a_contacter" ? ` · ${STATUTS.find((s) => s.code === c.statut)?.nom}` : ""}</span>
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void envoyer(c)} className="bouton-vert inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-champ px-3 text-petit font-semibold">
                      <MessageCircle size={16} aria-hidden /> Envoyer le message
                    </button>
                    {tel ? (
                      <a href={lienAppel(tel)} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink">
                        <Phone size={16} aria-hidden /> Appeler
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {!visibles.length ? <p className="carte rounded-carte p-4 text-petit text-ink-muted">Rien dans ce choix.</p> : null}
    </div>
  );
}
