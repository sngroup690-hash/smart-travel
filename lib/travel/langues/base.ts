// Académie de langues : échanges avec la base, côté navigateur (clé publique seulement).
// Tout passe par les fonctions tv_lg_* : une bonne réponse n'arrive ici qu'après que la personne a répondu.
// Écoutes, correction de l'écrit et de l'oral, examinateur : par le relais, à travers /api/langues (aucune clé ici).
// Voir supabase/migrations/004_tv_langues.sql et 017_tv_langues_epreuves.sql.

import { supabase } from "../../supabase";
import type { CorrectionTache } from "./production";
import {
  NIVEAUX,
  type Bilan,
  type Catalogue,
  type Choix,
  type Compte,
  type Correction,
  type Mode,
  type Niveau,
  type Passage,
  type ProductionPassage,
  type QuestionPassage,
  type TachePassage,
  type TourOral,
} from "./types";

type Ligne = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const nombre = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : 0);
const liste = (v: unknown): Ligne[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Ligne[]) : []);
const textes = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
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

/** La correction d'une tâche d'expression, telle que le relais l'a rangée. */
export function versCorrectionTache(v: unknown): CorrectionTache | null {
  const c = objet(v);
  if (!c) return null;
  return {
    note: typeof c.note === "number" ? c.note : undefined,
    niveau: texte(c.niveau) || null,
    criteres: liste(c.criteres).map((x) => ({ nom: texte(x.nom), niveau: texte(x.niveau) || undefined, note: texte(x.note) || undefined, commentaire: texte(x.commentaire) || undefined })),
    consigne: objet(c.consigne) ? { respectee: objet(c.consigne)!.respectee !== false, commentaire: texte(objet(c.consigne)!.commentaire) || undefined } : undefined,
    erreurs: liste(c.erreurs).map((e) => ({ extrait: texte(e.extrait), correction: texte(e.correction), explication: texte(e.explication) || undefined })).filter((e) => e.extrait && e.correction),
    pointsForts: textes(c.pointsForts),
    aAmeliorer: textes(c.aAmeliorer),
    versionAmelioree: texte(c.versionAmelioree) || undefined,
    formulaire: liste(c.formulaire).map((f) => ({ champ: texte(f.champ), reponse: texte(f.reponse), attendu: texte(f.attendu), juste: f.juste === true })),
    mots: typeof c.mots === "number" ? c.mots : undefined,
    par: texte(c.par) || undefined,
  };
}

function versTours(v: unknown): TourOral[] {
  return liste(v)
    .map((t) => ({ qui: t.qui === "candidat" ? ("candidat" as const) : ("examinateur" as const), texte: texte(t.texte), secondes: typeof t.secondes === "number" ? t.secondes : undefined }))
    .filter((t) => t.texte);
}

function versProduction(v: unknown): ProductionPassage | null {
  const p = objet(v);
  if (!p) return null;
  const formulaire = objet(p.formulaire);
  return {
    texte: texte(p.texte),
    formulaire: formulaire ? Object.fromEntries(Object.entries(formulaire).map(([k, x]) => [k, texte(x)])) : null,
    transcription: texte(p.transcription),
    tours: versTours(p.tours),
    secondes: typeof p.secondes === "number" ? p.secondes : null,
    etat: p.etat === "envoye" || p.etat === "corrige" || p.etat === "erreur" ? p.etat : "brouillon",
    correction: versCorrectionTache(p.correction),
  };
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

function versTache(t: Ligne): TachePassage {
  return {
    id: texte(t.id),
    numero: nombre(t.numero),
    partie: nombre(t.partie) || 1,
    titre: texte(t.titre),
    consigne: texte(t.consigne),
    documents: liste(t.documents).map((d) => ({ titre: texte(d.titre) || undefined, texte: texte(d.texte) })).filter((d) => d.texte),
    points: textes(t.points),
    formulaire: Array.isArray(t.formulaire) ? textes(t.formulaire) : null,
    dialogue: t.dialogue === true,
    production: versProduction(t.production),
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
    textes: liste(p.textes).map((t) => ({
      id: texte(t.id),
      genre: texte(t.genre),
      titre: texte(t.titre),
      contenu: typeof t.contenu === "string" ? t.contenu : null,
      ecoute: t.ecoute === true,
      ecoutes: typeof t.ecoutes === "number" ? t.ecoutes : null,
      audioUrl: texte(t.audioUrl) || null,
    })),
    questions: liste(p.questions).map(versQuestion).sort((a, b) => a.numero - b.numero),
    taches: liste(p.taches).map(versTache).sort((a, b) => a.numero - b.numero),
  };
}

export function versCatalogue(v: unknown): Catalogue | null {
  const c = objet(v);
  if (!c) return null;
  return {
    profil: c.profil === true,
    acces: c.acces === "ACTIF" || c.acces === "ESSAI" ? c.acces : "EXPIRE",
    complet: c.complet === true,
    correctionsJour: nombre(c.correctionsJour),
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
      resultats: liste(e.resultats).map((r) => ({ id: texte(r.id), termineLe: texte(r.termineLe), bilan: versBilan(r.bilan), mode: mode(r.mode) })),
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
  /** Réponse gardée. La correction (et la transcription d'une écoute) n'est là qu'en entraînement et en révision. */
  | { termine: false; question: string; reponse: string; correction: Correction | null; transcription: string | null };

export async function repondre(passage: string, question: string, choix: string): Promise<SuiteReponse> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_repondre", { p_passage: passage, p_question: question, p_choix: choix });
  if (error) throw error;
  const d = objet(data) ?? {};
  if (d.termine === true) return { termine: true, passage: versPassage(d.etat) };
  return { termine: false, question: texte(d.question), reponse: texte(d.reponse), correction: versCorrection(d.correction), transcription: texte(d.transcription) || null };
}

/** Termine le passage. Pour un examen blanc, on joint toutes les réponses : aucune ne se perd si un envoi a échoué. */
export async function terminer(passage: string, reponses: Record<string, string> | null = null): Promise<Passage | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_terminer", { p_passage: passage, p_reponses: reponses });
  if (error) throw error;
  return versPassage(data);
}

/** Garde le texte (et les cases du formulaire) d'une tâche d'expression écrite. Rend vrai si l'épreuve est terminée. */
export async function ecrire(passage: string, tache: string, contenu: string, formulaire: Record<string, string> | null = null): Promise<{ termine: boolean }> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_ecrire", { p_passage: passage, p_tache: tache, p_texte: contenu, p_formulaire: formulaire });
  if (error) throw error;
  return { termine: objet(data)?.termine === true };
}

// ---------------------------------------------------------------- Par le relais (/api/langues)

/** Erreur venue du relais, avec son message en français et l'indication « réservé à la formule Complet ». */
export class ErreurRelais extends Error {
  constructor(
    message: string,
    readonly statut: number,
    readonly abonnement = false,
    readonly reste: Ligne | null = null,
  ) {
    super(message);
  }
}

async function jeton(): Promise<string> {
  const base = await supabase();
  const { data } = await base.auth.getSession();
  const j = data.session?.access_token;
  if (!j) throw new ErreurRelais("Connectez-vous à votre compte.", 401);
  return j;
}

async function relais(action: "audio" | "corriger" | "oral" | "examinateur", corps: Record<string, unknown>): Promise<Ligne> {
  const avecJeton = action === "audio" ? corps : { ...corps, jeton: await jeton() };
  let r: Response;
  try {
    r = await fetch(`/api/langues/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(avecJeton), cache: "no-store" });
  } catch {
    throw new ErreurRelais("Pas de connexion. Vérifiez votre réseau puis réessayez.", 0);
  }
  const d = (await r.json().catch(() => null)) as Ligne | null;
  if (!r.ok || !d) throw new ErreurRelais(texte(d?.erreur) || "Le service n'a pas pu répondre. Réessayez.", r.status, d?.abonnement === true, d);
  return d;
}

/** L'adresse d'une écoute (fabriquée par le relais la première fois). */
export async function adresseEcoute(texteId: string): Promise<string> {
  const d = await relais("audio", { texte: texteId });
  const url = texte(d.url);
  if (!url) throw new ErreurRelais("L'écoute se prépare. Réessayez dans une minute.", 503);
  return url;
}

export async function corriger(passage: string, tache: string): Promise<CorrectionTache> {
  const d = await relais("corriger", { passage, tache });
  const c = versCorrectionTache(d.correction);
  if (!c) throw new ErreurRelais("La correction n'a pas pu être lue. Réessayez.", 502);
  return c;
}

/** Parole seule : l'enregistrement est mis en texte et s'ajoute à la transcription de la tâche. */
export async function envoyerParole(passage: string, tache: string, audio: string, secondes: number): Promise<{ transcription: string; phrase: string }> {
  const d = await relais("oral", { passage, tache, audio, secondes });
  return { transcription: texte(d.transcription), phrase: texte(d.phrase) };
}

/** Échange : sans audio = la première phrase de l'examinateur ; fin = il conclut. */
export async function echanger(passage: string, tache: string, audio: string | null, secondes: number, fin = false): Promise<{ phrase: string; reponse: string; audio: string | null; tours: TourOral[] }> {
  const d = await relais("examinateur", { passage, tache, ...(audio ? { audio, secondes } : {}), ...(fin ? { fin: true } : {}) });
  return { phrase: texte(d.phrase), reponse: texte(d.reponse), audio: texte(d.audio) || null, tours: versTours(d.tours) };
}

/** Message simple pour une erreur de l'académie : ceux de la base et du relais sont déjà en français. */
export function messageLangues(erreur: unknown): string {
  if (erreur instanceof ErreurRelais) return erreur.message;
  const brut = erreur && typeof erreur === "object" && "message" in erreur ? String((erreur as { message: unknown }).message) : "";
  if (/réservé|formule Complet|questions du jour|Aucune erreur à revoir|Aucun sujet|introuvable|n'existe pas|Connexion requise|déjà partie|révision des erreurs/i.test(brut)) return brut;
  return "Pas de connexion. Réessayez dans un instant.";
}

/** Vrai quand la base ou le relais refuse parce qu'il faut la formule Complet. */
export function estLimiteAcces(erreur: unknown): boolean {
  if (erreur instanceof ErreurRelais) return erreur.abonnement;
  const brut = erreur && typeof erreur === "object" && "message" in erreur ? String((erreur as { message: unknown }).message) : "";
  return /réservé|formule Complet|questions du jour/i.test(brut);
}
