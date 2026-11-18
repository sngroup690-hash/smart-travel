"use client";

// Admin → Voyage : la file des règles de visa « à revérifier » (changement repéré par la tâche mensuelle,
// ou vérification de plus de 90 jours), avec le lien de la source et le bouton « Vérifié aujourd'hui ».
// Pour changer une règle : relire la source officielle, corriger data/voyage/visas-officiels.json, relancer le générateur.

import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Bouton, Carte } from "@/components/ui/base";
import { supabase } from "@/lib/supabase";
import { nomPays } from "@/lib/travel/continents";
import { dateFr, lireRegle, nomRegime, type RegleVisa } from "@/lib/travel/voyage";
import { Attente, Message, TitrePage } from "./briques";

type Journal = { id: number; quand: string; quoi: string; detail: Record<string, unknown> };
type Etat = { regles: RegleVisa[]; journal: Journal[]; total: number; officiels: number; ops: number; lignes: number };

export function AdminVoyage() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const b = await supabase();
      const [a, j, t, o, ops, lignes] = await Promise.all([
        b.from("tv_visa_regles").select("*").eq("a_reverifier", true).order("depart").limit(300),
        b.from("tv_maj_journal").select("*").order("quand", { ascending: false }).limit(10),
        b.from("tv_visa_regles").select("depart", { count: "exact", head: true }),
        b.from("tv_visa_regles").select("depart", { count: "exact", head: true }).eq("officiel", true),
        b.from("tv_transport_operateurs").select("id", { count: "exact", head: true }),
        b.from("tv_transport_lignes").select("id", { count: "exact", head: true }),
      ]);
      if (a.error) throw a.error;
      setEtat({
        regles: (a.data ?? []).map((x) => lireRegle(x as Record<string, unknown>)).filter((x): x is RegleVisa => x !== null),
        journal: (j.data ?? []) as Journal[],
        total: t.count ?? 0,
        officiels: o.count ?? 0,
        ops: ops.count ?? 0,
        lignes: lignes.count ?? 0,
      });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Lecture impossible");
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  async function verifie(r: RegleVisa) {
    const b = await supabase();
    const { error } = await b.rpc("tv_admin_visa_verifie", { p_depart: r.depart, p_arrivee: r.arrivee });
    if (error) setErreur(error.message);
    else {
      setFait(`${nomPays(r.arrivee)} depuis ${nomPays(r.depart)} : vérifié aujourd'hui.`);
      void charger();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <TitrePage sur="Sans visa et transports" titre="Voyage" />
      {erreur ? <Message ton="refus">{erreur}</Message> : null}
      {fait ? <Message ton="bon">{fait}</Message> : null}
      {!etat ? (
        <Attente />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Règles de visa", etat.total],
              ["Dont source officielle", etat.officiels],
              ["Compagnies de transport", etat.ops],
              ["Trajets", etat.lignes],
            ].map(([nom, n]) => (
              <Carte key={String(nom)}>
                <p className="text-mention text-ink-muted">{nom}</p>
                <p className="font-titre text-[24px] font-bold text-ink">{n}</p>
              </Carte>
            ))}
          </div>

          <Carte>
            <h2 className="mb-2 text-[16px] text-ink">À revérifier ({etat.regles.length})</h2>
            <p className="mb-3 text-petit text-ink-muted">
              Chaque 1er du mois, la liste ouverte est relue : un pays dont la règle a changé, ou vérifié il y a plus de 90 jours, arrive ici. Ouvrez la source, vérifiez, puis touchez « Vérifié aujourd&apos;hui ». Si la
              règle a changé, corrigez le fichier data/voyage/visas-officiels.json et relancez le générateur.
            </p>
            {etat.regles.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {etat.regles.map((r) => (
                  <li key={`${r.depart}-${r.arrivee}`} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">
                        {nomPays(r.depart)} → {r.nom} : {nomRegime(r.regime)}
                        {r.dureeJours ? `, ${r.dureeJours} jours` : ""}
                      </p>
                      <p className="text-mention text-ink-muted">Vérifié le {dateFr(r.verifieLe)}. {r.note ?? ""}</p>
                    </div>
                    <div className="flex gap-2">
                      <a href={r.portailUrl ?? r.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-line px-3 text-petit font-semibold text-ink">
                        <ExternalLink size={15} aria-hidden /> Source
                      </a>
                      <Bouton onClick={() => void verifie(r)}>
                        <Check size={16} aria-hidden /> Vérifié aujourd&apos;hui
                      </Bouton>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-petit text-ink-muted">Rien à revérifier.</p>
            )}
          </Carte>

          <Carte>
            <h2 className="mb-2 text-[16px] text-ink">Dernières mises à jour</h2>
            <ul className="flex flex-col gap-1 text-petit text-ink-muted">
              {etat.journal.map((j) => (
                <li key={j.id}>
                  {new Date(j.quand).toLocaleString("fr-FR")} · {j.quoi} · {JSON.stringify(j.detail)}
                </li>
              ))}
            </ul>
          </Carte>
        </>
      )}
    </div>
  );
}
