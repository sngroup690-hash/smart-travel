import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { controlerSujet, transcription, type Sujet } from "./controle";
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

  it("donne à chaque épreuve soit un calcul de score, soit une grille d'expression", () => {
    for (const examen of EXAMENS) {
      for (const e of examen.epreuves) {
        const ou = `${examen.code} ${e.code}`;
        if (e.production) {
          expect(e.notation, ou).toBeTruthy();
          expect(e.parties.length, ou).toBe(e.questions);
          if (e.notation?.type === "goethe") {
            expect(e.notation.taches.map((t) => t.numero), ou).toEqual(e.parties.map((p) => p.numero));
            const total = e.notation.taches.reduce((s, t) => s + t.criteres.reduce((x, c) => x + Math.max(...c.points), 0), 0);
            if (e.notation.sur) expect(total, `${ou} : total des points`).toBe(e.notation.sur);
          } else expect((e.criteres ?? []).length, ou).toBeGreaterThan(1);
        } else {
          expect(e.estimation, ou).toBeTruthy();
          for (const p of e.parties) expect(p.choix ?? e.choix, `${ou} partie ${p.numero} : forme des choix`).toBeTruthy();
          if (e.competence === "CO") for (const p of e.parties) expect(p.ecoutes ?? e.ecoutes, `${ou} partie ${p.numero} : écoutes`).toBeGreaterThan(0);
        }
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

  // Le contrôle complet de chaque fichier est dans sujets.test.ts (un essai par fichier).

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
    const mauvaisesCles: Sujet = { ...faux, questions: [{ ...faux.questions[0], choix: [{ cle: "a", texte: "Richtig" }, { cle: "b", texte: "Falsch" }], bonne: "a", explications: { b: "Le texte dit le contraire." } }] };
    expect(controlerSujet(mauvaisesCles, fiche).join(" | ")).toContain("les choix doivent être R, F");
  });

  it("repère une écoute et une tâche d'expression mal formées", () => {
    const ecoute: Sujet = {
      examen: "GOETHE_A1", epreuve: "HOEREN", numero: 9,
      textes: [{ ordre: 1, audio: { accent: "fr-FR", repliques: [{ voix: "femme", texte: "Hallo <b>" }] } }],
      questions: [{ ordre: 1, partie: 1, niveau: "A1", texte: null, enonce: "Was?", choix: [{ cle: "a", texte: "x" }, { cle: "b", texte: "y" }, { cle: "c", texte: "z" }], bonne: "a", explication: "Parce que le texte le dit.", explications: { b: "Ce n'est pas dit dans le texte.", c: "Ce n'est pas dit dans le texte." } }],
    };
    const d1 = controlerSujet(ecoute, ficheEpreuve("GOETHE_A1", "HOEREN")).join(" | ");
    expect(d1).toContain("mauvaise langue");
    expect(d1).toContain("signes qui ne se disent pas");
    expect(d1).toContain("doit renvoyer à son enregistrement");
    expect(d1).toContain("aucune question ne s'en sert");

    const ecrit: Sujet = { examen: "GOETHE_A1", epreuve: "SCHREIBEN", numero: 9, textes: [], questions: [], taches: [{ ordre: 1, consigne: "Trop court." }] };
    const d2 = controlerSujet(ecrit, ficheEpreuve("GOETHE_A1", "SCHREIBEN")).join(" | ");
    expect(d2).toContain("1 tâches au lieu de 2");
    expect(d2).toContain("consigne trop courte");
    expect(d2).toContain("5 cases à remplir");

    const oral: Sujet = { examen: "TEF_CANADA", epreuve: "EO", numero: 9, textes: [], questions: [], taches: [{ ordre: 1, consigne: "Vous téléphonez pour obtenir des renseignements sur cette annonce de location." }, { ordre: 2, consigne: "Vous présentez cette annonce à un ami pour le convaincre de venir avec vous." }] };
    expect(controlerSujet(oral, ficheEpreuve("TEF_CANADA", "EO")).join(" | ")).toContain("rôle de l'examinateur");
  });

  it("écrit la transcription d'une écoute à partir des répliques", () => {
    expect(transcription({ ordre: 1, audio: { accent: "fr-CA", repliques: [{ voix: "femme", texte: "Bonjour." }, { voix: "homme", texte: "Salut !" }] } })).toBe("— Bonjour.\n— Salut !");
    expect(transcription({ ordre: 1, audio: { accent: "fr-CA", repliques: [{ voix: "femme", texte: "Attention." }, { voix: "femme", texte: "Le train part." }] } })).toBe("Attention.\nLe train part.");
    expect(transcription({ ordre: 1, contenu: "Texte écrit." })).toBe("Texte écrit.");
  });
});
