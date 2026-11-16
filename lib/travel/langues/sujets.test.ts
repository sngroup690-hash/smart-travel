// Un essai par fichier de sujet : `npx vitest run lib/travel/langues/sujets.test.ts -t "<nom du fichier>"` ne contrôle que celui-là.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compterMots, controlerSujet, transcription, type Sujet } from "./controle";
import { ficheEpreuve } from "./formats";

const DOSSIER = join(process.cwd(), "data", "langues", "sujets");
const fichiers = existsSync(DOSSIER) ? readdirSync(DOSSIER).filter((f) => f.endsWith(".json")).sort() : [];

describe("chaque sujet", () => {
  for (const fichier of fichiers) {
    it(fichier, () => {
      let sujet: Sujet;
      try {
        sujet = JSON.parse(readFileSync(join(DOSSIER, fichier), "utf8")) as Sujet;
      } catch (e) {
        throw new Error(`${fichier} : JSON illisible (${e instanceof Error ? e.message : e})`);
      }
      expect(fichier.replace(/\.json$/, ""), "nom du fichier").toMatch(/^[a-z0-9-]+-\d+$/);
      expect(controlerSujet(sujet, ficheEpreuve(sujet.examen, sujet.epreuve)), fichier).toEqual([]);
    });
  }
});

describe("difficulté des sujets du TCF", () => {
  for (const fichier of fichiers.filter((f) => f.startsWith("tcf-"))) {
    it(`${fichier} : les documents grandissent avec le niveau`, () => {
      const sujet = JSON.parse(readFileSync(join(DOSSIER, fichier), "utf8")) as Sujet;
      // Épreuve d'expression ou de structures de la langue : pas de documents à comparer.
      if (!sujet.questions.some((q) => q.texte != null)) return;
      const moyenne = (niveaux: string[]) => {
        const mots = sujet.questions
          .filter((q) => niveaux.includes(q.niveau) && q.texte != null)
          .map((q) => compterMots(transcription(sujet.textes.find((t) => t.ordre === q.texte)!)));
        return mots.reduce((s, m) => s + m, 0) / Math.max(1, mots.length);
      };
      expect(moyenne(["A1", "A2"]), "débutant").toBeLessThan(moyenne(["B1", "B2"]));
      expect(moyenne(["B1", "B2"]), "intermédiaire").toBeLessThan(moyenne(["C1", "C2"]));
    });
  }
});
