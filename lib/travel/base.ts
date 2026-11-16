// Lecture et écriture dans la base, côté navigateur (clé publique seulement).
// Les règles de la base font la sécurité : voir supabase/migrations/001_tv_socle.sql.

import { supabase } from "@/lib/supabase";
import { TAUX_FIXES, type Taux } from "./devises";
import type { Apercu, Demarche, Feuille, Montant, Point, Projet, Reponses } from "./types";

type Ligne = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const liste = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

function montant(v: unknown): Montant | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Ligne;
  if (!texte(m.devise)) return null;
  return {
    montant: nombre(m.montant),
    devise: texte(m.devise),
    detail: texte(m.detail) || undefined,
    source: texte(m.source) || undefined,
    libelle: texte(m.libelle) || undefined,
    unite: m.unite === "jour" || m.unite === "mois" ? m.unite : undefined,
    nonExige: m.non_exige === true ? true : undefined,
    sansMontantFixe: m.sans_montant_fixe === true ? true : undefined,
    dureeDefaut: nombre(m.duree_defaut) ?? undefined,
    dureeMax: nombre(m.duree_max) ?? undefined,
  };
}

export async function lireTaux(): Promise<{ taux: Taux; date: string | null }> {
  try {
    const r = await fetch("/api/taux", { cache: "no-store" });
    const j = (await r.json()) as { taux?: Taux; date?: string | null };
    if (j.taux && typeof j.taux === "object") return { taux: { ...j.taux, ...TAUX_FIXES }, date: j.date ?? null };
  } catch {
    // Hors connexion : il reste la parité fixe du franc CFA.
  }
  return { taux: TAUX_FIXES, date: null };
}

export type DestinationEnLigne = { code: string; nom: string; devise: string };

export async function lireDestinations(): Promise<DestinationEnLigne[]> {
  const base = await supabase();
  const { data, error } = await base.from("tv_destinations").select("code, nom, devise").eq("actif", true).order("ordre");
  if (error) throw error;
  return (data ?? []) as DestinationEnLigne[];
}

export async function lireApercu(depart: string, destination: string, projet: Projet): Promise<(Apercu & { departExact: boolean }) | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_apercu", { p_depart: depart, p_destination: destination, p_projet: projet });
  if (error) throw error;
  if (!data) return null;
  const d = data as Ligne;
  const vol = d.vol && typeof d.vol === "object" ? (d.vol as Ligne) : null;
  const delai = d.delai && typeof d.delai === "object" ? (d.delai as Ligne) : null;
  return {
    id: texte(d.id),
    depart: texte(d.depart),
    departExact: d.departExact === true,
    destination: texte(d.destination),
    projet: d.projet as Projet,
    nomVisa: texte(d.nomVisa),
    resume: texte(d.resume),
    preuveFonds: montant(d.preuveFonds),
    fraisVisa: montant(d.fraisVisa),
    autresFrais: liste<unknown>(d.autresFrais).map(montant).filter((m): m is Montant => m !== null),
    delai: delai ? { officiel: nombre(delai.officiel), terrain: nombre(delai.terrain), detail: texte(delai.detail) || undefined, source: texte(delai.source) || undefined } : null,
    testLangue: texte(d.testLangue),
    verifieLe: texte(d.verifieLe) || null,
    vol: vol && texte(vol.devise) ? { min: nombre(vol.min), max: nombre(vol.max), devise: texte(vol.devise), depuis: texte(vol.depuis) || undefined, note: texte(vol.note) || undefined, source: texte(vol.source) || undefined } : null,
    etapes: liste<Ligne>(d.etapes).map((e) => ({ ordre: nombre(e.ordre) ?? 0, titre: texte(e.titre) })),
  };
}

function versFeuille(data: unknown): (Feuille & { profil: boolean; departExact: boolean }) | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Ligne;
  if (d.profil !== true) return { profil: false, departExact: true, acces: "EXPIRE", essaiFin: null, abonnementFin: null, etapesGratuites: 2, procedure: null, etapes: [] };
  const p = d.procedure && typeof d.procedure === "object" ? (d.procedure as Ligne) : null;
  return {
    profil: true,
    departExact: p ? p.departExact === true : true,
    acces: d.acces === "ACTIF" || d.acces === "ESSAI" ? d.acces : "EXPIRE",
    essaiFin: texte(d.essaiFin) || null,
    abonnementFin: texte(d.abonnementFin) || null,
    etapesGratuites: nombre(d.etapesGratuites) ?? 2,
    procedure: p
      ? {
          id: texte(p.id),
          nomVisa: texte(p.nomVisa),
          resume: texte(p.resume),
          conditions: liste<string>(p.conditions).filter((x) => typeof x === "string"),
          testLangue: texte(p.testLangue),
          arnaques: liste<string>(p.arnaques).filter((x) => typeof x === "string"),
          motifsRefus: liste<string>(p.motifsRefus).filter((x) => typeof x === "string"),
          conseils: liste<Ligne>(p.conseils).map((c) => ({ texte: texte(c.texte), source: texte(c.source) || undefined })).filter((c) => c.texte),
          sources: liste<string>(p.sources).filter((x) => typeof x === "string"),
          verifieLe: texte(p.verifieLe) || null,
        }
      : null,
    etapes: liste<Ligne>(d.etapes).map((e) => ({
      id: texte(e.id),
      ordre: nombre(e.ordre) ?? 0,
      titre: texte(e.titre),
      description: typeof e.description === "string" ? e.description : null,
      documents: liste<string>(e.documents).filter((x) => typeof x === "string"),
      ou: typeof e.ou === "string" && e.ou ? e.ou : null,
      cout: montant(e.cout),
      reservee: e.reservee === true,
      faite: e.faite === true,
    })),
  };
}

export async function lireFeuille() {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_feuille");
  if (error) throw error;
  return versFeuille(data);
}

export async function validerEtape(etape: string, fait: boolean) {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_valider_etape", { p_etape: etape, p_fait: fait });
  if (error) throw error;
  return versFeuille(data);
}

export type ProfilEnLigne = { reponses: Reponses; essaiFin: string; nom: string; telephone: string };

export async function lireProfil(userId: string): Promise<ProfilEnLigne | null> {
  const base = await supabase();
  const { data, error } = await base.from("tv_profils").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const d = data as Ligne;
  return {
    essaiFin: texte(d.essai_fin),
    nom: texte(d.nom),
    telephone: texte(d.telephone),
    reponses: {
      projet: d.projet as Projet,
      paysDepart: texte(d.pays_depart),
      villeDepart: texte(d.ville_depart),
      destination: texte(d.destination),
      diplome: d.diplome as Reponses["diplome"],
      domaine: texte(d.domaine),
      experienceAns: nombre(d.experience_ans),
      langues: liste<string>(d.langues).filter((x) => typeof x === "string"),
      passeport: d.passeport === true,
      passeportExpire: texte(d.passeport_expire) || null,
      situation: d.situation as Reponses["situation"],
      enfants: nombre(d.enfants) ?? 0,
      capital: nombre(d.capital),
      devise: texte(d.devise) || null,
      duree: nombre(d.duree_sejour),
    },
  };
}

/**
 * Crée le profil (l'essai de 7 jours démarre à ce moment) ou le met à jour.
 * À la création, la base exige le nom et le numéro WhatsApp au format international (`contact`).
 */
export async function enregistrerProfil(userId: string, r: Reponses, capitalEur: number | null, existe: boolean, contact?: { nom: string; telephone: string }): Promise<void> {
  const base = await supabase();
  const ligne = {
    ...(contact ? { nom: contact.nom.slice(0, 80), telephone: contact.telephone } : {}),
    projet: r.projet,
    pays_depart: r.paysDepart,
    ville_depart: (r.villeDepart ?? "").slice(0, 60),
    destination: r.destination,
    diplome: r.diplome ?? "AUCUN",
    domaine: r.domaine.slice(0, 60),
    experience_ans: r.experienceAns,
    langues: r.langues.slice(0, 12),
    passeport: r.passeport === true,
    passeport_expire: r.passeport === true ? r.passeportExpire : null,
    situation: r.situation ?? "CELIBATAIRE",
    enfants: r.enfants,
    capital: r.capital,
    devise: r.devise,
    duree_sejour: r.duree,
    capital_eur: capitalEur === null ? null : Math.round(capitalEur * 100) / 100,
  };
  const { error } = existe ? await base.from("tv_profils").update(ligne).eq("user_id", userId) : await base.from("tv_profils").insert({ user_id: userId, ...ligne });
  if (error) throw error;
}

/** Garde le nom et le numéro WhatsApp d'un profil qui existe déjà. La base refuse un numéro sans indicatif. */
export async function enregistrerContact(userId: string, nom: string, telephone: string): Promise<void> {
  const base = await supabase();
  const { error } = await base.from("tv_profils").update({ nom: nom.slice(0, 80), telephone }).eq("user_id", userId);
  if (error) throw error;
}

export async function lirePoints(pays: string): Promise<Point[]> {
  const base = await supabase();
  const { data, error } = await base.from("tv_points").select("*").eq("pays", pays).eq("publie", true).order("categorie").order("ville").order("nom");
  if (error) throw error;
  return ((data ?? []) as Ligne[]).map((d) => ({
    id: texte(d.id),
    categorie: texte(d.categorie),
    nom: texte(d.nom),
    ville: texte(d.ville),
    adresse: texte(d.adresse),
    latitude: nombre(d.latitude),
    longitude: nombre(d.longitude),
    telephone: texte(d.telephone),
    site: texte(d.site),
    horaires: texte(d.horaires),
    note: texte(d.note),
    paysConcernes: liste<string>(d.pays_concernes),
    source: texte(d.source),
  }));
}

/** Ce que tout le monde voit des démarches locales : les titres et le nombre de lieux. `ouvert` = le détail est lisible. */
export type TitresDemarches = { ouvert: boolean; demarches: { code: string; titre: string }[]; lieux: number };

/**
 * Les démarches locales et l'annuaire sont réservés à l'essai et aux formules payantes (Essentiel, Complet).
 * La base dit si le détail est ouvert pour la personne connectée ; sinon elle ne rend que les titres.
 */
export async function lireTitresDemarches(pays: string): Promise<TitresDemarches> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_demarches_titres", { p_pays: pays });
  if (error) throw error;
  const d = (data && typeof data === "object" ? data : {}) as Ligne;
  return {
    ouvert: d.ouvert === true,
    demarches: liste<Ligne>(d.demarches).map((x) => ({ code: texte(x.code), titre: texte(x.titre) })).filter((x) => x.titre),
    lieux: nombre(d.lieux) ?? 0,
  };
}

export async function lireDemarches(pays: string): Promise<Demarche[]> {
  const base = await supabase();
  const { data, error } = await base.from("tv_demarches").select("*").eq("pays", pays).eq("publie", true).order("ordre");
  if (error) throw error;
  return ((data ?? []) as Ligne[]).map((d) => ({
    code: texte(d.code),
    titre: texte(d.titre),
    description: texte(d.description),
    cout: montant(d.cout),
    delai: texte(d.delai),
    pieces: liste<string>(d.pieces).filter((x) => typeof x === "string"),
    ou: texte(d.ou),
    enLigne: texte(d.en_ligne),
    pieges: liste<string>(d.pieges).filter((x) => typeof x === "string"),
    sources: liste<string>(d.sources).filter((x) => typeof x === "string"),
  }));
}

// Les formules (Essentiel, Complet) et la situation de la personne se lisent dans lib/travel/paiement-base.ts.
