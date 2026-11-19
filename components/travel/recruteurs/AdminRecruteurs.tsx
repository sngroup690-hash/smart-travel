"use client";

// Administration : les offres d'emploi déposées par les entreprises (payées 1 000 FCFA). L'administrateur les relit et
// les publie (elles entrent dans « Dans mon pays », source « entreprise-directe ») ou les refuse avec un motif.
// La vraie barrière est dans la base : tv_recruteurs_liste et tv_recruteur_decider revérifient le compte administrateur.
import { useCallback, useEffect, useState } from "react";
import { Bouton, Carte } from "@/components/ui/base";
import { Attente, Etiquette, Refus, TitrePage } from "@/components/travel/admin/briques";
import { messageErreur, supabase } from "@/lib/supabase";

type Offre = {
  id: string; entreprise: string; contact_nom: string; telephone: string; email: string; pays: string; ville: string; titre: string; description: string;
  postuler: string; site: string; affiche: string; date_limite: string | null; montant_fcfa: number; statut: string; motif: string; cree_le: string; paye_le: string | null;
};
const STATUTS: Record<string, [string, "vert" | "jaune" | "neutre" | "rouge"]> = {
  payee: ["À relire", "jaune"], publiee: ["Publiée", "vert"], refusee: ["Refusée", "rouge"], echouee: ["Paiement échoué", "neutre"],
};

export function AdminRecruteurs() {
  const [offres, setOffres] = useState<Offre[] | null>(null);
  const [erreur, setErreur] = useState("");
  const [filtre, setFiltre] = useState("payee");
  const [enCours, setEnCours] = useState("");
  const charger = useCallback(async () => {
    setErreur("");
    try {
      const { data, error } = await (await supabase()).rpc("tv_recruteurs_liste", { p_statut: filtre });
      if (error) throw error;
      setOffres((data as Offre[]) ?? []);
    } catch (e) { setErreur(messageErreur(e)); }
  }, [filtre]);
  useEffect(() => { void charger(); }, [charger]);

  async function decider(o: Offre, publier: boolean) {
    const motif = publier ? "" : window.prompt("Pourquoi refuser cette offre ? (gardé pour vous)", "Offre suspecte") ?? null;
    if (motif === null) return;
    setEnCours(o.id);
    try {
      const { error } = await (await supabase()).rpc("tv_recruteur_decider", { p_id: o.id, p_publier: publier, p_motif: motif });
      if (error) throw error;
      await charger();
    } catch (e) { setErreur(messageErreur(e)); }
    setEnCours("");
  }

  return (
    <div className="flex flex-col gap-4">
      <TitrePage sur="Entreprises qui recrutent · travel.smartbookcm.com/recruteurs" titre="Offres des recruteurs" />
      <div className="flex flex-wrap gap-2">
        {[["payee", "À relire"], ["publiee", "Publiées"], ["refusee", "Refusées"], ["", "Toutes"]].map(([v, l]) => (
          <Bouton key={v} variante={filtre === v ? "principal" : "secondaire"} onClick={() => setFiltre(v)}>{l}</Bouton>
        ))}
      </div>
      {erreur && <Refus message={erreur} reessayer={charger} />}
      {!offres && !erreur && <Attente />}
      {offres && !offres.length && <Carte className="p-5 text-ink-muted">Aucune offre ici pour l&apos;instant.</Carte>}
      {offres?.map((o) => {
        const [nom, ton] = STATUTS[o.statut] ?? [o.statut, "neutre"];
        return (
          <Carte key={o.id} className="flex flex-col gap-2 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-titre text-[17px] font-semibold text-ink">{o.titre}</p>
                <p className="text-petit text-ink-muted">{o.entreprise} · {[o.ville, o.pays].filter(Boolean).join(", ")} · {o.montant_fcfa.toLocaleString("fr-FR")} FCFA · {new Date(o.cree_le).toLocaleString("fr-FR")}</p>
              </div>
              <Etiquette ton={ton}>{nom}</Etiquette>
            </div>
            <p className="whitespace-pre-line text-[15px] text-ink">{o.description}</p>
            <p className="text-petit text-ink-muted">
              Contact : +{o.telephone.replace(/^\+/, "")}{o.email ? ` · ${o.email}` : ""}{o.contact_nom ? ` · ${o.contact_nom}` : ""}
              {o.postuler ? ` · Pour postuler : ${o.postuler}` : ""}{o.date_limite ? ` · Avant le ${o.date_limite}` : ""}
            </p>
            {(o.site || o.affiche) && (
              <p className="flex flex-wrap gap-3 text-petit">
                {o.site && <a className="font-semibold text-green-700 underline" href={o.site} target="_blank" rel="noopener noreferrer">Site</a>}
                {o.affiche && <a className="font-semibold text-green-700 underline" href={o.affiche} target="_blank" rel="noopener noreferrer">Affiche</a>}
              </p>
            )}
            {o.motif && <p className="text-petit text-red-700">Motif : {o.motif}</p>}
            {o.statut === "payee" && (
              <div className="flex flex-wrap gap-2">
                <Bouton disabled={enCours === o.id} onClick={() => decider(o, true)}>Publier</Bouton>
                <Bouton variante="secondaire" disabled={enCours === o.id} onClick={() => decider(o, false)}>Refuser</Bouton>
              </div>
            )}
          </Carte>
        );
      })}
    </div>
  );
}
