// Administration des opportunités « En attendant les offres » (migration 020). Chaque fonction de la base vérifie
// elle-même que le compte est administrateur (tv_admin_exiger).

import { supabase } from "@/lib/supabase";
import type { NotreFormation } from "./opportunites";
import { lireReponse } from "./opportunites";

export type LigneAdmin = {
  id: string;
  cle: string;
  pays: string;
  type: string;
  titre: string;
  organisme: string;
  texte: string;
  public: string;
  gratuit: boolean | null;
  lieu: string;
  etat: string;
  periode: string;
  date_limite: string | null;
  url: string;
  source: string;
  preuve: string;
  nous: boolean;
  ordre: number;
  publie: boolean;
  origine: string;
  retouche: boolean;
  passee: boolean;
  verifie_le: string | null;
};

export type ListeAdmin = {
  total: number;
  compte: { total: number; enLigne: number; retirees: number; passees: number; nous: number; pays: Record<string, number>; verifieLe: string | null };
  lignes: LigneAdmin[];
};

export type Fiche = {
  id?: string;
  pays: string;
  type: string;
  titre: string;
  organisme: string;
  texte: string;
  public: string;
  gratuit: boolean | null;
  lieu: string;
  etat: string;
  periode: string;
  date_limite: string;
  url: string;
  source: string;
  nous: boolean;
  ordre: number;
};

export const FICHE_VIDE: Fiche = {
  pays: "CM",
  type: "formation",
  titre: "",
  organisme: "",
  texte: "",
  public: "",
  gratuit: null,
  lieu: "",
  etat: "recurrent",
  periode: "",
  date_limite: "",
  url: "https://",
  source: "",
  nous: false,
  ordre: 100,
};

export function ficheDe(l: LigneAdmin): Fiche {
  return {
    id: l.id,
    pays: l.pays,
    type: l.type,
    titre: l.titre,
    organisme: l.organisme,
    texte: l.texte,
    public: l.public,
    gratuit: l.gratuit,
    lieu: l.lieu,
    etat: l.etat,
    periode: l.periode,
    date_limite: l.date_limite ?? "",
    url: l.url,
    source: l.source,
    nous: l.nous,
    ordre: l.ordre,
  };
}

async function appeler<T>(fonction: string, parametres?: Record<string, unknown>): Promise<T> {
  const base = await supabase();
  const { data, error } = await base.rpc(fonction, parametres);
  if (error) throw error;
  return data as T;
}

export function lireOpportunitesAdmin(f: { recherche: string; pays: string; type: string; etat: string }, limite: number, decalage: number) {
  return appeler<ListeAdmin>("tv_admin_opportunites", { p_recherche: f.recherche, p_pays: f.pays, p_type: f.type, p_etat: f.etat, p_limite: limite, p_decalage: decalage });
}

/** Ce que voit une personne de ce pays dans « Nos formations ». */
export async function lireNosFormations(pays: string): Promise<NotreFormation[]> {
  const nous = await appeler<unknown>("tv_admin_opportunites_nous", { p_pays: pays });
  return lireReponse({ nous }).nous;
}

export const enregistrerOpportunite = (f: Fiche) => appeler<LigneAdmin>("tv_admin_opportunite_enregistrer", { p: { ...f, date_limite: f.date_limite || null } });

export const retirerOpportunite = (id: string, retirer: boolean) => appeler<{ id: string; publie: boolean }>("tv_admin_opportunite_retirer", { p_id: id, p_retirer: retirer });
