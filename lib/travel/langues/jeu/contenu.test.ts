import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CODES_THEMES, FICHES_LANGUES, GOUTS, SITUATIONS, couperArticle, jetons, languesPour, lireLexique, memePhrase, motDevinable, nomCourt, phraseATrou, situationsPour, themesDuJoueur, type LexiqueBrut } from "./contenu";
import { INTERVALLES, STATUTS, TAMPONS, estDu, milesMission, objectifDe, statutDe } from "./regles";
import { LANGUES_JEU, type LangueJeu } from "./types";

const RACINE = process.cwd();
const lireBrut = (langue: string) => JSON.parse(readFileSync(join(RACINE, "data", "langues", "jeu", `lexique-${langue}.json`), "utf8")) as LexiqueBrut;
const MIGRATION = readFileSync(join(RACINE, "supabase", "migrations", "009_tv_langues_jeu.sql"), "utf8");
const CLE = /^(de|en|fr|it)\/[a-z]{2,12}\/[mdv]\/[a-z0-9-]{1,48}$/;

describe("thèmes du jeu", () => {
  it("propose dix centres d'intérêt et cinq situations du départ", () => {
    expect(GOUTS).toHaveLength(10);
    expect(SITUATIONS.map((s) => s.code)).toEqual(["visa", "logement", "travail", "universite", "quotidien"]);
    expect(new Set(CODES_THEMES).size).toBe(15);
  });

  it("a les mêmes centres d'intérêt que la base", () => {
    const liste = MIGRATION.match(/gouts <@ array\[([^\]]+)\]/)?.[1] ?? "";
    const enBase = [...liste.matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort();
    expect(enBase).toEqual(GOUTS.map((g) => g.code).sort());
  });

  it("donne une langue à chaque destination de la plateforme", () => {
    for (const destination of ["CA", "DE", "FR", "BE", "LU", "IT", "GB", "AU", "TR", "CN"]) {
      expect(languesPour(destination).length, destination).toBeGreaterThan(0);
    }
    expect(languesPour("DE").map((l) => l.code)).toEqual(["de"]);
    expect(languesPour("CA").map((l) => l.code)).toEqual(["en", "fr"]);
    expect(languesPour(null)).toEqual([]);
  });

  it("mêle les goûts et les situations du projet", () => {
    expect(themesDuJoueur(["sport", "musique"], "ETUDES")).toEqual(["sport", "universite", "musique", "visa", "logement", "quotidien"]);
    expect(themesDuJoueur(["cuisine"], "TRAVAIL")[1]).toBe("travail");
    expect(situationsPour("INCONNU").length).toBeGreaterThan(0);
    expect(themesDuJoueur(["sport", "sport", "inconnu"], null)).toContain("sport");
  });
});

describe.each(LANGUES_JEU.map((l) => [l] as const))("lexique %s", (langue: LangueJeu) => {
  const brut = lireBrut(langue);
  const lexique = lireLexique(brut);
  const fiche = FICHES_LANGUES.find((f) => f.code === langue);

  it("couvre les quinze thèmes : dix mots, deux dialogues, deux affirmations chacun", () => {
    expect(brut.langue).toBe(langue);
    expect(Object.keys(brut.themes).sort()).toEqual([...CODES_THEMES].sort());
    for (const [theme, contenu] of Object.entries(brut.themes)) {
      expect(contenu.mots, theme).toHaveLength(10);
      expect(contenu.dialogues, theme).toHaveLength(2);
      expect(contenu.affirmations, theme).toHaveLength(2);
    }
    expect(lexique.mots).toHaveLength(150);
  });

  it("a des clés uniques, acceptées par la base", () => {
    const cles = [...lexique.mots, ...lexique.dialogues, ...lexique.affirmations].map((x) => x.cle);
    expect(new Set(cles).size).toBe(cles.length);
    for (const cle of cles) expect(cle, cle).toMatch(CLE);
  });

  it("écrit chaque mot en entier : niveau, sens, phrase courte qui contient le mot", () => {
    for (const m of lexique.mots) {
      expect(fiche?.niveaux, m.cle).toContain(m.niveau);
      for (const champ of [m.mot, m.sens, m.phrase, m.phraseSens]) expect(champ.trim().length, m.cle).toBeGreaterThan(0);
      expect(m.phrase, m.cle).toMatch(/[.!?]$/);
      const n = jetons(m.phrase).length;
      expect(n, `${m.cle} : ${m.phrase}`).toBeGreaterThanOrEqual(3);
      expect(n, `${m.cle} : ${m.phrase}`).toBeLessThanOrEqual(9);
      const { coeur } = couperArticle(langue, m.mot);
      expect(phraseATrou(m.phrase, coeur), `${m.cle} : « ${coeur} » absent de « ${m.phrase} »`).not.toBeNull();
      expect(memePhrase(jetons(m.phrase).join(" "), m.phrase), m.cle).toBe(true);
    }
  });

  it("garde assez de mots courts pour le mot mystère dans chaque thème", () => {
    for (const theme of CODES_THEMES) {
      const courts = lexique.mots.filter((m) => m.theme === theme && motDevinable(langue, m.mot));
      expect(courts.length, theme).toBeGreaterThanOrEqual(4);
    }
  });

  it("écrit des dialogues complets : une réplique à trouver, deux pièges, une aide", () => {
    for (const d of lexique.dialogues) {
      expect(fiche?.niveaux, d.cle).toContain(d.niveau);
      expect(d.lignes.length, d.cle).toBeGreaterThanOrEqual(3);
      expect(d.lignes.filter((l) => l.texte === ""), d.cle).toHaveLength(1);
      expect(d.trou, d.cle).toBeGreaterThanOrEqual(0);
      expect(d.bonne.texte.trim().length, d.cle).toBeGreaterThan(0);
      expect(d.pieges, d.cle).toHaveLength(2);
      expect(new Set([d.bonne.texte, ...d.pieges.map((p) => p.texte)]).size, d.cle).toBe(3);
      expect(d.aide.trim().length, d.cle).toBeGreaterThan(0);
      expect(d.titre.trim().length, d.cle).toBeGreaterThan(0);
      // Hors du français, chaque réplique est traduite.
      if (langue !== "fr") {
        for (const l of d.lignes.filter((x) => x.texte !== "")) expect(l.sens.trim().length, d.cle).toBeGreaterThan(0);
        for (const p of [d.bonne, ...d.pieges]) expect(p.sens.trim().length, d.cle).toBeGreaterThan(0);
      }
    }
  });

  it("écrit des affirmations tranchées, avec leur explication", () => {
    for (const [theme, contenu] of Object.entries(brut.themes)) {
      for (const a of contenu.affirmations) {
        expect(["V", "F"], theme).toContain(a[2]);
        expect((a[1] ?? "").trim().length, theme).toBeGreaterThan(10);
        expect((a[3] ?? "").trim().length, theme).toBeGreaterThan(10);
      }
    }
    expect(lexique.affirmations.some((a) => a.vrai)).toBe(true);
    expect(lexique.affirmations.filter((a) => !a.vrai).length).toBeGreaterThanOrEqual(6);
  });
});

describe("allemand : règles d'écriture", () => {
  const lexique = lireLexique(lireBrut("de"));

  it("donne son article à chaque nom, et une majuscule à chaque nom", () => {
    for (const m of lexique.mots) {
      const { article, coeur } = couperArticle("de", m.mot);
      const dernier = coeur.split(" ").at(-1) ?? "";
      if (article) expect(dernier[0], m.mot).toBe(dernier[0].toUpperCase());
      else expect(m.mot[0], `${m.mot} : un nom sans article ?`).toBe(m.mot[0].toLowerCase());
    }
  });

  it("n'emploie que der, die ou das comme article", () => {
    for (const m of lexique.mots) {
      const { article } = couperArticle("de", m.mot);
      if (article) expect(["der", "die", "das"]).toContain(article);
    }
  });
});

describe("petits outils", () => {
  it("fait un nom court sans accent", () => {
    expect(nomCourt("der Ball")).toBe("der-ball");
    expect(nomCourt("die Größe")).toBe("die-grosse");
    expect(nomCourt("l'état des lieux")).toBe("l-etat-des-lieux");
  });

  it("sépare l'article du mot à deviner", () => {
    expect(couperArticle("de", "der Ball")).toEqual({ article: "der", coeur: "Ball" });
    expect(couperArticle("en", "to play")).toEqual({ article: "to", coeur: "play" });
    expect(couperArticle("en", "together")).toEqual({ article: "", coeur: "together" });
    expect(couperArticle("it", "l'eroe")).toEqual({ article: "l'", coeur: "eroe" });
    expect(couperArticle("it", "insieme").coeur).toBe("insieme");
    expect(couperArticle("fr", "s'entraîner").coeur).toBe("entraîner");
  });

  it("ne troue que le mot entier", () => {
    expect(phraseATrou("Der Ball ist rund.", "Ball")).toBe("Der _____ ist rund.");
    expect(phraseATrou("Wer hat die Tore geschossen?", "Tor")).toBeNull();
    expect(phraseATrou("L'eroe salva la città.", "eroe")).toBe("L'_____ salva la città.");
  });

  it("garde la ponctuation française collée à son mot", () => {
    expect(jetons("On refait une partie ?")).toHaveLength(4);
    expect(memePhrase(jetons("Quel rebondissement à la fin !").join(" "), "Quel rebondissement à la fin !")).toBe(true);
  });

  it("réserve le mot mystère aux mots courts", () => {
    expect(motDevinable("de", "der Ball")).toBe(true);
    expect(motDevinable("fr", "mettre les pieds dans le plat")).toBe(false);
    expect(motDevinable("de", "die Aufenthaltserlaubnis")).toBe(false);
  });
});

describe("règles du jeu", () => {
  it("fait revenir un mot après 1, 3, 7, 16 puis 35 jours", () => {
    expect(INTERVALLES.slice(1)).toEqual([1, 3, 7, 16, 35]);
    const mot = (boite: number) => ({ cle: "de/sport/m/x", boite, justes: 1, fautes: 0, creeLe: "2026-11-10", vuLe: "2026-11-10" });
    expect(estDu(mot(1), "2026-11-10")).toBe(false);
    expect(estDu(mot(1), "2026-11-11")).toBe(true);
    expect(estDu(mot(2), "2026-11-12")).toBe(false);
    expect(estDu(mot(2), "2026-11-13")).toBe(true);
    expect(estDu(mot(5), "2026-12-14")).toBe(false);
    expect(estDu(mot(5), "2026-12-15")).toBe(true);
  });

  it("compte l'objectif du jour comme la base", () => {
    expect([5, 10, 15].map(objectifDe)).toEqual([3, 5, 7]);
    expect(MIGRATION).toContain("when p_minutes >= 15 then 7 when p_minutes >= 10 then 5 else 3");
  });

  it("compte les miles d'une mission comme la base", () => {
    expect(milesMission("MOT", 4, 4)).toEqual({ miles: 55, parfait: true });
    expect(milesMission("MOT", 3, 4)).toEqual({ miles: 30, parfait: false });
    expect(milesMission("CHRONO", 12, 14)).toEqual({ miles: 60, parfait: false });
    expect(milesMission("DIALOGUE", 2, 2)).toEqual({ miles: 20, parfait: false });
    expect(MIGRATION).toContain("(case when p_genre = 'CHRONO' then 5 else 10 end) * v_justes + (case when v_parfait then 15 else 0 end)");
  });

  it("a les mêmes tampons que la base", () => {
    const corps = MIGRATION.slice(MIGRATION.indexOf("function public.tv_lg_jeu_tamponner"), MIGRATION.indexOf("Fonctions de la personne connectée"));
    const enBase = [...corps.matchAll(/v_codes \|\| '([A-Z0-9_]+)'::text/g)].map((m) => m[1]).sort();
    expect(enBase).toEqual(TAMPONS.map((t) => t.code).sort());
    expect(new Set(TAMPONS.map((t) => t.code)).size).toBe(TAMPONS.length);
  });

  it("fait monter le statut avec les miles", () => {
    expect(statutDe(0).nom).toBe("Passager");
    expect(statutDe(199).suivant?.reste).toBe(1);
    expect(statutDe(200).nom).toBe("Voyageur");
    expect(statutDe(999999).suivant).toBeNull();
    expect(statutDe(400).avancement).toBeCloseTo(0.5);
    expect(STATUTS.map((s) => s.miles)).toEqual([...STATUTS.map((s) => s.miles)].sort((a, b) => a - b));
  });
});
