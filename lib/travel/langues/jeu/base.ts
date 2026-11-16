// Apprendre en jouant : échanges avec la base, côté navigateur (clé publique seulement).
// Tout passe par les fonctions tv_lg_jeu_* : voir supabase/migrations/009_tv_langues_jeu.sql.

import { supabase } from "../../../supabase";
import { GENRES, LANGUES_JEU, MINUTES, NIVEAUX_RESSENTIS, type EtatJeu, type Genre, type Gouts, type LangueJeu, type Minutes, type NiveauRessenti, type Resultat, type Suite } from "./types";

type Ligne = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const nombre = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : 0);
const liste = (v: unknown): Ligne[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Ligne[]) : []);
const textes = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const objet = (v: unknown): Ligne | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Ligne) : null);
const jour = (v: unknown): string => texte(v).slice(0, 10);
const quota = (v: unknown): number | null => (v === null || v === undefined ? null : nombre(v));

function versGouts(v: unknown): Gouts | null {
  const g = objet(v);
  if (!g) return null;
  const langue = texte(g.langue) as LangueJeu;
  const niveau = texte(g.niveau) as NiveauRessenti;
  const minutes = nombre(g.minutes) as Minutes;
  if (!LANGUES_JEU.includes(langue) || !NIVEAUX_RESSENTIS.includes(niveau) || !MINUTES.includes(minutes)) return null;
  return { langue, niveau, minutes, gouts: textes(g.gouts) };
}

export function versEtat(v: unknown): EtatJeu | null {
  const e = objet(v);
  if (!e || !jour(e.jour)) return null;
  const aujourdhui = objet(e.aujourdhui) ?? {};
  return {
    profil: e.profil === true,
    complet: e.complet === true,
    destination: texte(e.destination) || null,
    projet: texte(e.projet) || null,
    jour: jour(e.jour),
    gouts: versGouts(e.gouts),
    objectif: nombre(e.objectif),
    miles: nombre(e.miles),
    serie: nombre(e.serie),
    joueAujourdhui: e.joueAujourdhui === true,
    jokerEnJeu: e.jokerEnJeu === true,
    record: nombre(e.record),
    jokers: nombre(e.jokers),
    missions: nombre(e.missions),
    parfaites: nombre(e.parfaites),
    videos: nombre(e.videos),
    objectifs: nombre(e.objectifs),
    quotaMissions: quota(e.quotaMissions),
    quotaVideos: quota(e.quotaVideos),
    aujourdhui: {
      missions: liste(aujourdhui.missions)
        .map((m) => ({ rang: nombre(m.rang), genre: texte(m.genre) as Genre, justes: nombre(m.justes), total: nombre(m.total), miles: nombre(m.miles) }))
        .filter((m) => m.rang > 0 && GENRES.includes(m.genre)),
      videos: textes(aujourdhui.videos),
    },
    semaine: liste(e.semaine).map((s) => ({ jour: jour(s.jour), missions: nombre(s.missions), videos: nombre(s.videos) })),
    mots: liste(e.mots)
      .map((m) => ({ cle: texte(m.cle), boite: nombre(m.boite) || 1, justes: nombre(m.justes), fautes: nombre(m.fautes), creeLe: jour(m.creeLe), vuLe: jour(m.vuLe) }))
      .filter((m) => m.cle),
    videosVues: textes(e.videosVues),
    tampons: liste(e.tampons).map((t) => ({ code: texte(t.code), gagneLe: texte(t.gagneLe) })).filter((t) => t.code),
  };
}

export function versSuite(v: unknown): Suite | null {
  const s = objet(v);
  if (!s) return null;
  return {
    dejaFaite: s.dejaFaite === true,
    justes: nombre(s.justes),
    total: nombre(s.total),
    miles: nombre(s.miles),
    parfait: s.parfait === true,
    primeSerie: nombre(s.primeSerie),
    primeObjectif: nombre(s.primeObjectif),
    premiereDuJour: s.premiereDuJour === true,
    jokerUtilise: s.jokerUtilise === true,
    jokerGagne: s.jokerGagne === true,
    tampons: textes(s.tampons),
    etat: versEtat(s.etat),
  };
}

export async function lireEtat(): Promise<EtatJeu | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_jeu_etat");
  if (error) throw error;
  return versEtat(data);
}

export async function enregistrerGouts(gouts: Gouts): Promise<EtatJeu | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_jeu_gouts", { p_langue: gouts.langue, p_niveau: gouts.niveau, p_minutes: gouts.minutes, p_gouts: gouts.gouts });
  if (error) throw error;
  return versEtat(data);
}

export async function validerMission(rang: number, genre: Genre, resultats: Resultat[], secondes: number): Promise<Suite | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_jeu_valider", { p_rang: rang, p_genre: genre, p_resultats: resultats.slice(0, 40), p_duree: Math.max(0, Math.min(3600, Math.round(secondes))) });
  if (error) throw error;
  return versSuite(data);
}

export async function noterVideo(ressource: string): Promise<Suite | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_lg_jeu_video", { p_ressource: ressource });
  if (error) throw error;
  return versSuite(data);
}

const brutDe = (erreur: unknown): string => (erreur && typeof erreur === "object" && "message" in erreur ? String((erreur as { message: unknown }).message) : "");

/** Message simple pour une erreur du jeu : ceux de la base sont déjà en français. */
export function messageJeu(erreur: unknown): string {
  const brut = brutDe(erreur);
  if (/gratuites? du jour|Choisissez|n'existe pas|Connexion requise/i.test(brut)) return brut;
  return "Pas de connexion. Réessayez dans un instant.";
}

/** Vrai quand la base refuse parce que la limite du jour est atteinte (il faut proposer l'abonnement). */
export function estLimiteJeu(erreur: unknown): boolean {
  return /gratuites? du jour/i.test(brutDe(erreur));
}
