import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { avancementThemes, composerMission, genreDeMission, hasard, limiteAtteinte, melanger, motsConnus, nouveauxRestants, planDuJour, prochainRang } from "./composer";
import { jetons, lireLexique, memePhrase, motDevinable, themesDuJoueur, type LexiqueBrut } from "./contenu";
import { GENRES, LANGUES_JEU, type EtatJeu, type EtatMot, type Gouts, type LangueJeu, type Lexique } from "./types";

const lexiques = Object.fromEntries(
  LANGUES_JEU.map((l) => [l, lireLexique(JSON.parse(readFileSync(join(process.cwd(), "data", "langues", "jeu", `lexique-${l}.json`), "utf8")) as LexiqueBrut)]),
) as Record<LangueJeu, Lexique>;

const GOUTS: Gouts = { langue: "de", niveau: "DEBUTANT", minutes: 5, gouts: ["sport", "musique"] };

function etat(morceau: Partial<EtatJeu> = {}): EtatJeu {
  return {
    profil: true, complet: true, destination: "DE", projet: "ETUDES", jour: "2026-11-16", gouts: GOUTS, objectif: 3,
    miles: 0, serie: 0, joueAujourdhui: false, jokerEnJeu: false, record: 0, jokers: 1, missions: 0, parfaites: 0, videos: 0, objectifs: 0,
    quotaMissions: null, quotaVideos: null, aujourdhui: { missions: [], videos: [] }, semaine: [], mots: [], videosVues: [], tampons: [],
    ...morceau,
  };
}

/** Des mots déjà vus : les `combien` premiers mots des thèmes de la personne. */
function vus(lexique: Lexique, gouts: Gouts, combien: number, vuLe: string, boite = 2): EtatMot[] {
  const themes = themesDuJoueur(gouts.gouts, "ETUDES");
  return lexique.mots
    .filter((m) => themes.includes(m.theme))
    .slice(0, combien)
    .map((m) => ({ cle: m.cle, boite, justes: 1, fautes: 0, creeLe: vuLe, vuLe }));
}

describe("hasard tenu", () => {
  it("rend toujours la même suite pour le même départ", () => {
    const a = hasard("2026-11-16|1|de");
    const b = hasard("2026-11-16|1|de");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(hasard("x")()).not.toBe(hasard("y")());
    expect(melanger([1, 2, 3, 4, 5], hasard("m")).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("plan de la journée", () => {
  it("commence par le mot mystère tant que la personne connaît peu de mots", () => {
    const plan = planDuJour(etat());
    expect(plan).toHaveLength(3);
    expect(plan[0].genre).toBe("MOT");
    expect(new Set(plan.map((p) => p.genre)).size).toBe(3);
  });

  it("fait tourner les cinq sortes de missions, et change la première chaque jour", () => {
    const jours = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"];
    expect(new Set(jours.map((j) => genreDeMission(1, j, 50))).size).toBe(5);
    expect(new Set([1, 2, 3, 4, 5].map((r) => genreDeMission(r, "2026-11-16", 50))).size).toBe(5);
    for (const r of [1, 2, 3, 4, 5, 6, 7, 12]) expect(GENRES).toContain(genreDeMission(r, "2026-11-16", 0));
  });

  it("garde les missions déjà faites et montre les missions bonus jouées", () => {
    const e = etat({ aujourdhui: { missions: [{ rang: 1, genre: "MOT", justes: 4, total: 4, miles: 55 }, { rang: 4, genre: "CHRONO", justes: 9, total: 10, miles: 45 }], videos: [] } });
    const plan = planDuJour(e);
    expect(plan).toHaveLength(4);
    expect(plan[0]).toMatchObject({ faite: true, miles: 55, bonus: false });
    expect(plan[3]).toMatchObject({ faite: true, genre: "CHRONO", bonus: true });
    expect(prochainRang(e)).toBe(2);
  });

  it("s'arrête à la limite du jour sans accès complet", () => {
    const libre = etat({ complet: false, quotaMissions: 1 });
    expect(limiteAtteinte(libre)).toBe(false);
    expect(prochainRang(libre)).toBe(1);
    const fait = etat({ complet: false, quotaMissions: 1, aujourdhui: { missions: [{ rang: 1, genre: "MOT", justes: 3, total: 4, miles: 30 }], videos: [] } });
    expect(limiteAtteinte(fait)).toBe(true);
    expect(prochainRang(fait)).toBeNull();
    expect(planDuJour(etat({ gouts: null }))).toEqual([]);
  });
});

describe("composition d'une mission", () => {
  it("donne la même mission pour le même état", () => {
    const e = etat({ mots: vus(lexiques.de, GOUTS, 12, "2026-11-14") });
    for (const genre of GENRES) expect(composerMission(lexiques.de, e, 2, genre)).toEqual(composerMission(lexiques.de, e, 2, genre));
  });

  it("fait découvrir d'abord des mots du niveau de départ, pris dans les goûts et le projet", () => {
    const m = composerMission(lexiques.de, etat(), 1);
    expect(m?.genre).toBe("MOT");
    if (m?.genre !== "MOT") return;
    expect(m.mots).toHaveLength(4);
    expect(m.decouverte).toHaveLength(4);
    const themes = themesDuJoueur(GOUTS.gouts, "ETUDES");
    for (const mot of m.mots) {
      expect(mot.niveau).toBe("A1");
      expect(themes).toContain(mot.theme);
      expect(motDevinable("de", mot.mot)).toBe(true);
    }
    // Les goûts et les situations du projet se mêlent dès la première mission.
    expect(new Set(m.mots.map((x) => x.theme)).size).toBeGreaterThanOrEqual(3);
  });

  it("part d'un niveau plus haut pour quelqu'un qui se débrouille", () => {
    const m = composerMission(lexiques.de, etat({ gouts: { ...GOUTS, niveau: "MOYEN" } }), 1, "MOT");
    expect(m?.genre === "MOT" && m.mots.every((x) => x.niveau === "B1")).toBe(true);
  });

  it("ne dépasse pas le compte de mots nouveaux du jour", () => {
    const dejaAujourdhui = vus(lexiques.de, GOUTS, 4, "2026-11-16");
    const e = etat({ mots: dejaAujourdhui });
    expect(nouveauxRestants(e)).toBe(0);
    const m = composerMission(lexiques.de, e, 2, "ORDRE");
    expect(m?.decouverte).toHaveLength(0);
    expect(nouveauxRestants(etat())).toBe(4);
    expect(nouveauxRestants(etat({ gouts: { ...GOUTS, minutes: 15 } }))).toBe(7);
  });

  it("ne fait plus rien découvrir quand trop de mots attendent", () => {
    expect(nouveauxRestants(etat({ mots: vus(lexiques.de, GOUTS, 20, "2026-11-01", 1) }))).toBe(0);
  });

  it("fait revenir d'abord les mots à revoir", () => {
    const anciens = vus(lexiques.de, GOUTS, 3, "2026-11-01", 1);
    const recents = vus(lexiques.de, GOUTS, 12, "2026-11-16", 2).slice(3);
    const m = composerMission(lexiques.de, etat({ mots: [...recents, ...anciens] }), 2, "ORDRE");
    expect(m?.genre).toBe("ORDRE");
    if (m?.genre !== "ORDRE") return;
    expect(m.mots.slice(0, 3).map((x) => x.cle).sort()).toEqual(anciens.map((x) => x.cle).sort());
  });

  it.each(LANGUES_JEU.map((l) => [l] as const))("compose les cinq sortes de missions en %s", (langue) => {
    const gouts: Gouts = { langue, niveau: "BASES", minutes: 10, gouts: ["cuisine", "series", "tech"] };
    const e = etat({ gouts, objectif: 5, projet: "TRAVAIL", mots: vus(lexiques[langue], gouts, 14, "2026-11-13") });
    for (const genre of GENRES) {
      const m = composerMission(lexiques[langue], e, 3, genre);
      expect(m, `${langue} ${genre}`).not.toBeNull();
      if (!m) continue;
      expect(m.genre).toBe(genre);
      expect(m.themes.length).toBeGreaterThan(0);
      if (m.genre === "MOT") expect(m.mots.length).toBe(4);
      if (m.genre === "ORDRE") {
        expect(m.mots.length).toBe(4);
        for (const mot of m.mots) expect(memePhrase(jetons(mot.phrase).join(" "), mot.phrase)).toBe(true);
      }
      if (m.genre === "DIALOGUE") {
        expect(m.dialogues).toHaveLength(3);
        for (const d of m.dialogues) expect(d.lignes[d.trou].texte).toBe("");
      }
      if (m.genre === "VRAI_FAUX") {
        expect(m.cartes).toHaveLength(6);
        expect(m.cartes.some((c) => c.vrai)).toBe(true);
        expect(m.cartes.some((c) => !c.vrai)).toBe(true);
      }
      if (m.genre === "CHRONO") {
        expect(m.cartes.length).toBeGreaterThanOrEqual(8);
        for (const c of m.cartes) expect(c.choix).toContain(c.bonne);
      }
    }
  });

  it("joue le genre des noms allemands dans le contre-la-montre", () => {
    const e = etat({ mots: vus(lexiques.de, GOUTS, 14, "2026-11-13") });
    const m = composerMission(lexiques.de, e, 3, "CHRONO");
    expect(m?.genre).toBe("CHRONO");
    if (m?.genre !== "CHRONO") return;
    const articles = m.cartes.filter((c) => c.sorte === "ARTICLE");
    expect(articles.length).toBeGreaterThan(0);
    for (const c of articles) {
      expect(c.choix).toEqual(["der", "die", "das"]);
      expect(c.question.startsWith("___ ")).toBe(true);
    }
  });

  it("ne compose rien sans goûts, ni avec le lexique d'une autre langue", () => {
    expect(composerMission(lexiques.de, etat({ gouts: null }), 1)).toBeNull();
    expect(composerMission(lexiques.en, etat(), 1)).toBeNull();
  });

  it("refait la même sorte de mission quand on rejoue une mission déjà faite", () => {
    const e = etat({ mots: vus(lexiques.de, GOUTS, 10, "2026-11-15"), aujourdhui: { missions: [{ rang: 1, genre: "VRAI_FAUX", justes: 5, total: 6, miles: 50 }], videos: [] } });
    expect(composerMission(lexiques.de, e, 1)?.genre).toBe("VRAI_FAUX");
  });
});

describe("avancement", () => {
  it("compte les mots vus et les mots connus par thème", () => {
    const mots = vus(lexiques.de, GOUTS, 10, "2026-11-10", 3);
    const e = etat({ mots });
    expect(motsConnus(e)).toBe(10);
    const a = avancementThemes(lexiques.de, e);
    expect(a.map((x) => x.theme)).toEqual(themesDuJoueur(GOUTS.gouts, "ETUDES"));
    expect(a.reduce((n, x) => n + x.connus, 0)).toBe(10);
    expect(a.every((x) => x.total === 10)).toBe(true);
  });
});
