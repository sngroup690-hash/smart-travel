// Académie de langues : échanges avec la base, côté navigateur (clé publique seulement).
// Tout passe par les fonctions tv_lg_* : une bonne réponse n'arrive ici qu'après que la personne a répondu.
// Voir supabase/migrations/004_tv_langues.sql.

import { supabase } from "../../supabase";
import { NIVEAUX, type Bilan, type Catalogue, type Choix, type Compte, type Correction, type Mode, type Niveau, type Passage, type QuestionPassage } from "./types";

type Ligne = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const nombre = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : 0);
const liste = (v: unknown): Ligne[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Ligne[]) : []);
const objet = (v: unknown): Ligne | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Ligne) : null);
const mode = (v: unknown): Mode => (v === "EXAMEN" || v === "REVISION" ? v : "ENTRAINEMENT");
const niveau = (v: unknown): Niveau => ((NIVEAUX as readonly string[]).includes(texte(v)) ? (v as Niveau) : "A1");

function comptes(v: unknown): Record<string, Compte> {
  const o = objet(v);
  const sortie: Record<string, Compte> = {};
  if (!o) return sortie;
  for (const [cle, valeur] of Object.entries(o)) {
    const c = objet(valeur);
    if (c) sortie[cle] = { total: nombre(c.total), justes: nombre(c.justes) };
  }
  return sortie;
}

export function versBilan(v: unknown): Bilan | null {
  const b = objet(v);
  if (!b) return null;
  return {
    total: nombre(b.total),
    repondues: nombre(b.repondues),
    justes: nombre(b.justes),
    parNiveau: comptes(b.parNiveau) as Partial<Record<Niveau, Compte>>,
    parPartie: comptes(b.parPartie),
    parCompetence: comptes(b.parCompetence),
  };
}

export function versCorrection(v: unknown): Correction | null {
  const c = objet(v);
  if (!c || !texte(c.bonne)) return null;
  const autres: Record<string, string> = {};
  for (const [cle, valeur] of Object.entries(objet(c.explications) ?? {})) if (typeof valeur === "string") autres[cle] = valeur;
  return { bonne: texte(c.bonne), juste: c.juste === true, explication: texte(c.explication), explications: autres };
}

function versQuestion(q: Ligne): QuestionPassage {
  return {
    id: texte(q.id),
    numero: nombre(q.numero),
    partie: nombre(q.partie) || 1,
    niveau: niveau(q.niveau),
    competence: texte(q.competence),
    texteId: texte(q.texteId) || null,
    enonce: texte(q.enonce),
    choix: liste(q.choix).map((c): Choix => ({ cle: texte(c.cle), texte: texte(c.texte) })).filter((c) => c.cle),
    reponse: texte(q.reponse) || null,
    correction: versCorrection(q.correction),
  };
}

export function versPassage(v: unknown): Passage | null {
  const p = objet(v);
  if (!p || !texte(p.id)) return null;
  const sujet = objet(p.sujet);
  return {
    id: texte(p.id),
    mode: mode(p.mode),
    examen: texte(p.examen),
    epreuve: texte(p.epreuve),
    partie: typeof p.partie === "number" ? p.partie : null,
    sujet: sujet ? { numero: nombre(sujet.numero), titre: texte(sujet.titre) } : null,
    commenceLe: texte(p.commenceLe),
    limiteLe: texte(p.limiteLe) || null,
    termineLe: texte(p.termineLe) || null,
    maintenant: texte(p.maintenant),
    termine: p.termine === true,
    bilan: versBilan(p.bilan),
    textes: liste(p.textes).map((t) => ({ id: texte(t.id), genre: texte(t.genre), titre: texte(t.titre), contenu: texte(t.contenu) })),
    questions: liste(p.questions).map(versQuestion).sort((a, b) => a.numero - b.numero),
  };
}

export function versCatalogue(v: unknown): Catalogue | null {
  const c = objet(v);
  if (!c) return null;
  return {
    profil: c.profil === true,
    acces: c.acces === "ACTIF" || c.acces === "ESSAI" ? c.acces : "EXPIRE",
    destination: texte(c.destination) || null,
    projet: texte(c.projet) || null,
    testLangue: texte(c.testLangue),
    entrainementJour: nombre(c.entrainementJour),
    examensApresEssai: nombre(c.examensApresEssai),
    faitesAujourdhui: nombre(c.faitesAujourdhui),
    epreuves: liste(c.epreuves).map((e) => ({
      examen: texte(e.examen),
      epreuve: texte(e.epreuve),
      sujets: nombre(e.sujets),
      erreurs: nombre(e.erreurs),
      enCours: liste(e.enCours).map((p) => ({
        id: texte(p.id),
        mode: mode(p.mode),
        partie: typeof p.partie === "number" ? p.partie : null,
        commenceLe: texte(p.commenceLe),
        limiteLe: texte(p.limiteLe) || null,
        total: nombre(p.total),
        repondues: nombre(p.repondues),
      })),
      resultats: liste(e.resultats).map((r) => ({ id: texte(r.id), termineLe: texte(r.termineLe), bilan: versBilan(r.bilan) })),
    })),
  };
}

export async function lireCatalogue(): Promise<Catalogue | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_catalogue");
  if (error) throw error;
  return versCatalogue(data);
}

export async function commencer(examen: string, epreuve: string, leMode: Mode, partie: number | null = null): Promise<Passage | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_commencer", { p_examen: examen, p_epreuve: epreuve, p_mode: leMode, p_partie: partie });
  if (error) throw error;
  return versPassage(data);
}

export async function lirePassage(id: string): Promise<Passage | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_passage", { p_passage: id });
  if (error) throw error;
  return versPassage(data);
}

export type SuiteReponse =
  /** Le passage s'est terminé entre-temps (temps écoulé) : voici son état complet. */
  | { termine: true; passage: Passage | null }
  /** Réponse gardée. La correction n'est là qu'en entraînement et en révision. */
  | { termine: false; question: string; reponse: string; correction: Correction | null };

export async function repondre(passage: string, question: string, choix: string): Promise<SuiteReponse> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_repondre", { p_passage: passage, p_question: question, p_choix: choix });
  if (error) throw error;
  const d = objet(data) ?? {};
  if (d.termine === true) return { termine: true, passage: versPassage(d.etat) };
  return { termine: false, question: texte(d.question), reponse: texte(d.reponse), correction: versCorrection(d.correction) };
}

/** Termine le passage. Pour un examen blanc, on joint toutes les réponses : aucune ne se perd si un envoi a échoué. */
export async function terminer(passage: string, reponses: Record<string, string> | null = null): Promise<Passage | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_terminer", { p_passage: passage, p_reponses: reponses });
  if (error) throw error;
  return versPassage(data);
}

/** Message simple pour une erreur de l'académie : ceux de la base sont déjà en français. */
export function messageLangues(erreur: unknown): string {
  const brut = erreur && typeof erreur === "object" && "message" in erreur ? String((erreur as { message: unknown }).message) : "";
  if (/réservé aux abonnés|questions gratuites|Aucune erreur à revoir|Aucun sujet|introuvable|n'existe pas|Connexion requise/i.test(brut)) return brut;
  return "Pas de connexion. Réessayez dans un instant.";
}

/** Vrai quand la base refuse parce que l'essai est terminé (il faut proposer l'abonnement). */
export function estLimiteAcces(erreur: unknown): boolean {
  const brut = erreur && typeof erreur === "object" && "message" in erreur ? String((erreur as { message: unknown }).message) : "";
  return /réservé aux abonnés|questions gratuites/i.test(brut);
}
