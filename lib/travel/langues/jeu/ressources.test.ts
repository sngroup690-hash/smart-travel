import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CODES_THEMES, lireLexique, type LexiqueBrut } from "./contenu";
import { ACTIVITES, LIENS_VERIFIES_LE, NOMS_GENRES_RESSOURCES, RESSOURCES, activiteDe, grilleBingo, limiteVideos, niveauxConseilles, ressourcesPour } from "./ressources";
import { LANGUES_JEU, type EtatJeu, type Gouts } from "./types";

function etat(gouts: Gouts, morceau: Partial<EtatJeu> = {}): EtatJeu {
  return {
    profil: true, complet: true, destination: "GB", projet: "ETUDES", jour: "2026-11-16", gouts, objectif: 5,
    miles: 0, serie: 0, joueAujourdhui: false, jokerEnJeu: false, record: 0, jokers: 1, missions: 0, parfaites: 0, videos: 0, objectifs: 0,
    quotaMissions: null, quotaVideos: null, aujourdhui: { missions: [], videos: [] }, semaine: [], mots: [], videosVues: [], tampons: [],
    ...morceau,
  };
}

describe("catalogue des séries et vidéos", () => {
  it("ne contient que des fiches complètes, à une adresse sécurisée", () => {
    expect(RESSOURCES.length).toBeGreaterThan(40);
    expect(LIENS_VERIFIES_LE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const r of RESSOURCES) {
      expect(r.id, r.id).toMatch(/^[a-z0-9-]{3,60}$/);
      expect(LANGUES_JEU as readonly string[], r.id).toContain(r.langue);
      expect(r.id.startsWith(`${r.langue}-`), r.id).toBe(true);
      expect(new URL(r.url).protocol, r.id).toBe("https:");
      expect(Object.keys(NOMS_GENRES_RESSOURCES), r.id).toContain(r.genre);
      expect(Object.keys(ACTIVITES), r.id).toContain(r.activite);
      expect(r.titre.trim().length, r.id).toBeGreaterThan(1);
      expect(r.editeur.trim().length, r.id).toBeGreaterThan(1);
      expect(r.pourquoi.trim().length, r.id).toBeGreaterThan(20);
      expect(r.niveaux.length, r.id).toBeGreaterThan(0);
      for (const n of r.niveaux) expect(["A1", "A2", "B1", "B2", "C1"], r.id).toContain(n);
      expect(r.themes.length, r.id).toBeGreaterThan(0);
      for (const t of r.themes) expect(CODES_THEMES, r.id).toContain(t);
    }
  });

  it("n'a ni doublon d'adresse ni doublon de nom", () => {
    expect(new Set(RESSOURCES.map((r) => r.id)).size).toBe(RESSOURCES.length);
    expect(new Set(RESSOURCES.map((r) => r.url)).size).toBe(RESSOURCES.length);
  });

  it("ne renvoie vers aucun site de copie : seulement des éditeurs connus", () => {
    const interdits = /dailymotion|vimeo\.com\/user|ok\.ru|streaming|torrent|telegram|facebook\.com\/watch/i;
    for (const r of RESSOURCES) expect(interdits.test(r.url), r.url).toBe(false);
  });

  it("propose une activité à faire en regardant pour chaque ressource", () => {
    for (const r of RESSOURCES) {
      const a = activiteDe(r);
      expect(a.consigne.length, r.id).toBeGreaterThan(40);
      // Aucune activité ne demande de recopier des sous-titres ou des paroles.
      expect(/recopi|transcri/i.test(a.consigne), r.id).toBe(false);
    }
  });

  it.each(LANGUES_JEU.map((l) => [l] as const))("couvre en %s chaque centre d'intérêt et chaque situation du départ", (langue) => {
    const duPays = RESSOURCES.filter((r) => r.langue === langue);
    expect(duPays.length, langue).toBeGreaterThanOrEqual(15);
    for (const theme of CODES_THEMES) expect(duPays.some((r) => r.themes.includes(theme)), `${langue} ${theme}`).toBe(true);
  });
});

describe("choix des vidéos pour une personne", () => {
  it("met en avant ce qui croise ses goûts et son niveau", () => {
    const e = etat({ langue: "en", niveau: "MOYEN", minutes: 10, gouts: ["sport", "cuisine"] });
    const { pourVous, autres } = ressourcesPour(e);
    expect(pourVous.length).toBeGreaterThan(3);
    expect(pourVous.every((r) => r.langue === "en")).toBe(true);
    expect(autres.every((r) => r.langue === "en")).toBe(true);
    expect(pourVous.length + autres.length).toBe(RESSOURCES.filter((r) => r.langue === "en").length);
    // Les goûts passent devant les situations du projet.
    expect(pourVous[0].themes.some((t) => ["sport", "cuisine"].includes(t))).toBe(true);
    for (const r of pourVous) expect(r.niveaux.some((n) => niveauxConseilles("en", "MOYEN").includes(n))).toBe(true);
  });

  it("donne aux débutants des ressources de leur niveau", () => {
    const e = etat({ langue: "en", niveau: "DEBUTANT", minutes: 5, gouts: ["series"] });
    const { pourVous } = ressourcesPour(e);
    expect(pourVous.length).toBeGreaterThan(0);
    for (const r of pourVous) expect(r.niveaux.some((n) => ["A1", "A2"].includes(n))).toBe(true);
  });

  it("ne propose rien sans goûts", () => {
    expect(ressourcesPour({ ...etat({ langue: "en", niveau: "BASES", minutes: 5, gouts: ["sport"] }), gouts: null })).toEqual({ pourVous: [], autres: [] });
  });

  it("compose une grille de bingo de neuf mots courts, la même toute la journée", () => {
    const lexique = lireLexique(JSON.parse(readFileSync(join(process.cwd(), "data", "langues", "jeu", "lexique-en.json"), "utf8")) as LexiqueBrut);
    const e = etat({ langue: "en", niveau: "BASES", minutes: 10, gouts: ["sport", "musique"] });
    const r = RESSOURCES.find((x) => x.langue === "en" && x.themes.includes("sport"));
    expect(r).toBeTruthy();
    if (!r) return;
    const grille = grilleBingo(lexique, e, r);
    expect(grille).toHaveLength(9);
    expect(new Set(grille.map((m) => m.cle)).size).toBe(9);
    expect(grilleBingo(lexique, e, r).map((m) => m.cle)).toEqual(grille.map((m) => m.cle));
    expect(grille.some((m) => m.theme === "sport")).toBe(true);
  });

  it("arrête les activités vidéo à la limite du jour sans accès complet", () => {
    const gouts: Gouts = { langue: "en", niveau: "BASES", minutes: 5, gouts: ["sport"] };
    expect(limiteVideos(etat(gouts))).toBe(false);
    expect(limiteVideos(etat(gouts, { complet: false, quotaVideos: 1 }))).toBe(false);
    expect(limiteVideos(etat(gouts, { complet: false, quotaVideos: 1, aujourdhui: { missions: [], videos: ["en-easy-english"] } }))).toBe(true);
  });
});
