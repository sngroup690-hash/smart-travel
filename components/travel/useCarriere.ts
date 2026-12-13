"use client";

// Le profil candidat de la personne connectée (lib/travel/carriere.ts), partagé par tout le site : profil, accueil, en-tête
// (photo), emploi (offres « pour vous »). Gardé dans le téléphone pour s'afficher tout de suite, relu en base une fois par visite.
// Où il est rangé : colonnes `carriere` et `photo` de tv_profils (migration 263). Si la base ne les a pas encore, le profil
// va dans le compte (métadonnées « tv_carriere ») et la photo reste dans le téléphone : rien n'est perdu.
// Ce qui manque est complété par le CV (poste visé, compétences, photo) : on ne redemande pas ce qu'on sait déjà.

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { CARRIERE_VIDE, nettoyerCarriere, photoValide, type Carriere } from "@/lib/travel/carriere";
import { useSession } from "./Session";

type Memoire = {
  userId: string;
  /** Ce que la personne a enregistré. */
  carriere: Carriere;
  photo: string;
  /** Ce que le CV apporte quand le profil ne le dit pas encore. */
  depuisCv: { metier: string; competences: string[]; photo: string };
  cvAvance: number | null;
  relu: boolean;
};

const CLE = "tv-carriere-v1";
let memoire: Memoire | null = null;
let enCours: { userId: string; p: Promise<void> } | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

function lireLocal(userId: string): Memoire | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLE) || "null") as Partial<Memoire> | null;
    if (!d || d.userId !== userId) return null;
    const cv = (d.depuisCv ?? {}) as Partial<Memoire["depuisCv"]>;
    return {
      userId,
      carriere: nettoyerCarriere(d.carriere),
      photo: photoValide(d.photo) ? d.photo : "",
      depuisCv: { metier: typeof cv.metier === "string" ? cv.metier : "", competences: nettoyerCarriere({ competences: cv.competences }).competences, photo: photoValide(cv.photo) ? cv.photo : "" },
      cvAvance: typeof d.cvAvance === "number" ? d.cvAvance : null,
      relu: false,
    };
  } catch {
    return null;
  }
}

function garder(m: Memoire) {
  memoire = m;
  try {
    localStorage.setItem(CLE, JSON.stringify({ ...m, relu: undefined }));
  } catch {
    // Stockage plein ou refusé : l'affichage reste juste pour cette visite.
  }
  prevenir();
}

const erreurDeColonne = (e: { message?: string; code?: string } | null) => Boolean(e && (/42703|PGRST204/.test(e.code ?? "") || /column|schema cache/i.test(e.message ?? "")));

async function relire(userId: string): Promise<void> {
  const [{ supabase }, { lireCv }, { avancementCv }] = await Promise.all([import("@/lib/supabase"), import("@/lib/travel/emploi"), import("@/lib/travel/cv")]);
  const base = await supabase();
  let carriere = CARRIERE_VIDE;
  let photo = "";
  const { data, error } = await base.from("tv_profils").select("carriere, photo").eq("user_id", userId).maybeSingle();
  const ligne = (data ?? null) as { carriere?: unknown; photo?: unknown } | null;
  if (!error && ligne && ligne.carriere && Object.keys(ligne.carriere as object).length) {
    carriere = nettoyerCarriere(ligne.carriere);
    photo = photoValide(ligne.photo) ? ligne.photo : "";
  } else {
    // Colonnes absentes ou profil encore vide en base : le compte, puis le téléphone.
    const { data: sess } = await base.auth.getSession();
    const meta = sess.session?.user.user_metadata?.tv_carriere;
    const local = lireLocal(userId);
    carriere = meta ? nettoyerCarriere(meta) : (local?.carriere ?? CARRIERE_VIDE);
    photo = (!error && photoValide(ligne?.photo) ? ligne?.photo : "") || local?.photo || "";
    if (error && !erreurDeColonne(error)) throw error;
  }
  const cv = await lireCv().catch(() => null);
  garder({
    userId,
    carriere,
    photo,
    depuisCv: {
      metier: cv?.identite.titre.trim().slice(0, 60) ?? "",
      competences: nettoyerCarriere({ competences: cv?.competences ?? [] }).competences,
      photo: photoValide(cv?.photo) ? (cv?.photo ?? "") : "",
    },
    cvAvance: cv ? avancementCv(cv) : 0,
    relu: true,
  });
}

/** Enregistre le profil. Rend un message d'erreur, ou null si tout va bien. */
async function enregistrerEnBase(userId: string, c: Carriere, photo: string): Promise<string | null> {
  const { supabase, messageErreur } = await import("@/lib/supabase");
  try {
    const base = await supabase();
    const propre = nettoyerCarriere(c);
    const image = photoValide(photo) ? photo : "";
    const { data, error } = await base.from("tv_profils").update({ carriere: propre, photo: image }).eq("user_id", userId).select("user_id");
    if (error && !erreurDeColonne(error)) throw error;
    if (error || !data?.length) {
      // Base pas encore à jour, ou profil pas encore créé : le compte garde le profil (sans la photo, trop lourde pour lui).
      const { error: e2 } = await base.auth.updateUser({ data: { tv_carriere: propre } });
      if (e2) throw e2;
    }
    const avant = memoire?.userId === userId ? memoire : lireLocal(userId);
    garder({ userId, carriere: propre, photo: image, depuisCv: avant?.depuisCv ?? { metier: "", competences: [], photo: "" }, cvAvance: avant?.cvAvance ?? null, relu: true });
    return null;
  } catch (e) {
    return messageErreur(e);
  }
}

export type ProfilCandidat = {
  pret: boolean;
  /** Profil à afficher : ce qui est enregistré, complété par le CV. */
  carriere: Carriere;
  photo: string;
  /** Avancement du CV entre 0 et 1 (null tant qu'on ne sait pas). */
  cvAvance: number | null;
  enregistrer: (c: Carriere, photo: string) => Promise<string | null>;
};

const VIDE_SERVEUR = null;

export function useCarriere(): ProfilCandidat {
  const s = useSession();
  const userId = s.userId;
  const m = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => {
        abonnes.delete(f);
      };
    },
    () => memoire,
    () => VIDE_SERVEUR,
  );

  useEffect(() => {
    if (!userId) return;
    if (!memoire || memoire.userId !== userId) {
      const local = lireLocal(userId);
      if (local) {
        memoire = local;
        prevenir();
      }
    }
    if (memoire?.userId === userId && memoire.relu) return;
    // Plusieurs morceaux de l'écran demandent le profil en même temps (en-tête, carte, emploi) : une seule lecture.
    if (enCours?.userId === userId) return;
    const lecture = { userId, p: relire(userId).catch(() => undefined).finally(() => { if (enCours === lecture) enCours = null; }) };
    enCours = lecture;
  }, [userId]);

  const enregistrer = useCallback((c: Carriere, photo: string) => (userId ? enregistrerEnBase(userId, c, photo) : Promise.resolve("Connectez-vous d'abord à votre compte.")), [userId]);

  const ici = m && m.userId === userId ? m : null;
  const c = ici?.carriere ?? CARRIERE_VIDE;
  return {
    pret: Boolean(ici),
    carriere: {
      ...c,
      metier: c.metier || ici?.depuisCv.metier || "",
      competences: c.competences.length ? c.competences : (ici?.depuisCv.competences ?? []),
    },
    photo: ici?.photo || ici?.depuisCv.photo || "",
    cvAvance: ici?.cvAvance ?? null,
    enregistrer,
  };
}

/** Réduit la photo choisie en carré de 256 px (JPEG), assez légère pour s'afficher partout. */
export async function reduirePhoto(fichier: File): Promise<string> {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("Cette image ne s'ouvre pas. Choisissez une photo JPEG ou PNG."));
      i.src = url;
    });
    const cote = Math.min(img.naturalWidth, img.naturalHeight);
    if (!cote) throw new Error("Cette image ne s'ouvre pas.");
    const t = 256;
    const toile = document.createElement("canvas");
    toile.width = t;
    toile.height = t;
    const ctx = toile.getContext("2d");
    if (!ctx) throw new Error("Cette image ne s'ouvre pas.");
    ctx.drawImage(img, (img.naturalWidth - cote) / 2, (img.naturalHeight - cote) / 2, cote, cote, 0, 0, t, t);
    let q = 0.82;
    let d = toile.toDataURL("image/jpeg", q);
    while (d.length > 55_000 && q > 0.4) {
      q -= 0.1;
      d = toile.toDataURL("image/jpeg", q);
    }
    return d;
  } finally {
    URL.revokeObjectURL(url);
  }
}
