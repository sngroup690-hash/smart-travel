import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compterMots, controlerSujet, type Sujet } from "./controle";
import { EXAMENS, MODULES, adresseExamen, examenDepuisAdresse, ficheEpreuve, ficheExamen, modulesPour } from "./formats";

const RACINE = process.cwd();
const RECHERCHE = join(RACINE, "recherche", "LANGUES.json");
const DOSSIER_SUJETS = join(RACINE, "data", "langues", "sujets");

function lireSujets(): { fichier: string; sujet: Sujet }[] {
  if (!existsSync(DOSSIER_SUJETS)) return [];
  return readdirSync(DOSSIER_SUJETS)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((fichier) => ({ fichier, sujet: JSON.parse(readFileSync(join(DOSSIER_SUJETS, fichier), "utf8")) as Sujet }));
}

describe("fiches de format", () => {
  it("couvre ce que Frank a demandé : allemand A1 à B2, TCF et TEF", () => {
    expect(EXAMENS.map((e) => e.code)).toEqual(["TCF_CANADA", "TEF_CANADA", "TCF_TP", "GOETHE_A1", "GOETHE_A2", "GOETHE_B1", "GOETHE_B2"]);
  });

  it("donne le format exact des deux premières épreuves jouables", () => {
    expect(ficheEpreuve("TCF_CANADA", "CE")).toMatchObject({ questions: 39, duree: 60 });
    expect(ficheEpreuve("GOETHE_A1", "LESEN")).toMatchObject({ questions: 15, duree: 25 });
  });

  it("a des parties dont le total fait le nombre de questions", () => {
    for (const examen of EXAMENS) {
      for (const epreuve of examen.epreuves) {
        if (!epreuve.parties.length) continue;
        expect(epreuve.parties.reduce((s, p) => s + p.questions, 0), `${examen.code} ${epreuve.code}`).toBe(epreuve.questions);
      }
    }
  });

  it("a des tables NCLC sans trou ni chevauchement", () => {
    for (const examen of EXAMENS) {
      for (const [epreuve, table] of Object.entries(examen.nclc?.tables ?? {})) {
        for (let i = 1; i < table.length; i++) {
          expect(table[i].min, `${examen.code} ${epreuve} ligne ${i}`).toBe(table[i - 1].max + 1);
          expect(table[i].nclc).toBe(table[i - 1].nclc + 1);
        }
      }
    }
  });

  it("ne propose les exemples officiels qu'en lien", () => {
    for (const examen of EXAMENS) {
      expect(examen.liens.length, examen.code).toBeGreaterThan(0);
      for (const lien of examen.liens) expect(lien.url).toMatch(/^https:\/\//);
    }
  });

  it("reste fidèle à la recherche (recherche/LANGUES.json) : durées, nombres de questions, tables NCLC", () => {
    if (!existsSync(RECHERCHE)) return;
    type Source = { code: string; epreuves: { code: string; questions: number | null; duree_minutes: number | null }[]; correspondances?: { epreuve: string; score_min: number; score_max: number; nclc: number | null }[] };
    const source = (JSON.parse(readFileSync(RECHERCHE, "utf8")) as { examens: Source[] }).examens;
    for (const examen of EXAMENS) {
      const s = source.find((x) => x.code === examen.code);
      expect(s, examen.code).toBeTruthy();
      for (const epreuve of examen.epreuves) {
        const se = s!.epreuves.find((x) => x.code === epreuve.code);
        expect(se, `${examen.code} ${epreuve.code}`).toBeTruthy();
        expect(epreuve.questions, `${examen.code} ${epreuve.code} questions`).toBe(se!.questions);
        expect(epreuve.duree, `${examen.code} ${epreuve.code} durée`).toBe(se!.duree_minutes);
      }
      for (const [epreuve, table] of Object.entries(examen.nclc?.tables ?? {})) {
        // Dans la recherche, le TEF range « CE et CO » sur une même ligne.
        const lignes = (s!.correspondances ?? []).filter((c) => c.nclc !== null && c.epreuve.split(" (")[0].split(" et ").includes(epreuve));
        expect(table, `${examen.code} ${epreuve}`).toEqual(lignes.map((c) => ({ min: c.score_min, max: c.score_max, nclc: c.nclc })));
      }
    }
  });
});

describe("module selon la destination", () => {
  it("ouvre l'allemand pour l'Allemagne, le TCF et le TEF Canada pour le Canada, le TCF tout public pour la France", () => {
    expect(modulesPour("DE").conseilles.flatMap((m) => m.examens)).toEqual(["GOETHE_A1", "GOETHE_A2", "GOETHE_B1", "GOETHE_B2"]);
    expect(modulesPour("CA").conseilles.flatMap((m) => m.examens)).toEqual(["TCF_CANADA", "TEF_CANADA"]);
    expect(modulesPour("FR").conseilles.flatMap((m) => m.examens)).toEqual(["TCF_TP"]);
  });

  it("laisse toujours les autres modules accessibles", () => {
    for (const destination of ["DE", "CA", "FR", "BE", "LU", "IT", "GB", "AU", "TR", "CN", null]) {
      const { conseilles, autres } = modulesPour(destination);
      expect([...conseilles, ...autres].map((m) => m.code).sort()).toEqual(MODULES.map((m) => m.code).sort());
    }
    expect(modulesPour("CN").conseilles).toEqual([]);
  });

  it("range chaque examen dans un module", () => {
    for (const examen of EXAMENS) expect(MODULES.some((m) => m.examens.includes(examen.code)), examen.code).toBe(true);
    for (const m of MODULES) for (const code of m.examens) expect(ficheExamen(code), code).not.toBeNull();
  });

  it("fait l'aller-retour entre un code d'examen et son adresse", () => {
    expect(adresseExamen("TCF_CANADA")).toBe("tcf-canada");
    for (const examen of EXAMENS) expect(examenDepuisAdresse(adresseExamen(examen.code))?.code).toBe(examen.code);
    expect(examenDepuisAdresse("inconnu")).toBeNull();
  });
});

describe("sujets originaux (data/langues/sujets)", () => {
  const sujets = lireSujets();

  it("contient le premier contenu complet : TCF Canada compréhension écrite et Goethe A1 Lesen", () => {
    const cles = sujets.map((s) => `${s.sujet.examen}/${s.sujet.epreuve}`);
    expect(cles).toContain("TCF_CANADA/CE");
    expect(cles).toContain("GOETHE_A1/LESEN");
  });

  it("respecte le format exact de l'épreuve, avec une bonne réponse et une explication par choix", () => {
    for (const { fichier, sujet } of sujets) {
      expect(controlerSujet(sujet, ficheEpreuve(sujet.examen, sujet.epreuve)), fichier).toEqual([]);
    }
  });

  it("fait grandir les textes du TCF avec le niveau", () => {
    for (const { fichier, sujet } of sujets) {
      if (sujet.examen !== "TCF_CANADA") continue;
      const moyenne = (niveaux: string[]) => {
        const mots = sujet.questions.filter((q) => niveaux.includes(q.niveau) && q.texte != null).map((q) => compterMots(sujet.textes.find((t) => t.ordre === q.texte)!.contenu));
        return mots.reduce((s, m) => s + m, 0) / Math.max(1, mots.length);
      };
      expect(moyenne(["A1", "A2"]), `${fichier} débutant`).toBeLessThan(moyenne(["B1", "B2"]));
      expect(moyenne(["B1", "B2"]), `${fichier} intermédiaire`).toBeLessThan(moyenne(["C1", "C2"]));
    }
  });

  it("repère un sujet mal formé", () => {
    const fiche = ficheEpreuve("GOETHE_A1", "LESEN");
    const faux: Sujet = {
      examen: "GOETHE_A1", epreuve: "LESEN", numero: 9, textes: [],
      questions: [{ ordre: 1, partie: 1, niveau: "B2", enonce: "Frage", choix: [{ cle: "R", texte: "Richtig" }, { cle: "F", texte: "Falsch" }], bonne: "X", explication: "trop court", explications: {} }],
    };
    const defauts = controlerSujet(faux, fiche).join(" | ");
    expect(defauts).toContain("1 questions au lieu de 15");
    expect(defauts).toContain("n'est pas dans les choix");
    expect(defauts).toContain("il manque l'explication");
    expect(defauts).toContain("niveau B2 au lieu de A1");
    expect(controlerSujet(faux, null)).toHaveLength(1);
  });
});
