import { describe, expect, it } from "vitest";
import { ficheEpreuve, ficheExamen } from "./formats";
import { ecrireNclcSimple, estimerProduction, etatMots, motsCopie, niveauSur20, pointsTacheGoethe, type CorrectionTache } from "./production";

const tcf = ficheExamen("TCF_CANADA")!;
const tef = ficheExamen("TEF_CANADA")!;
const b1 = ficheExamen("GOETHE_B1")!;
const a1 = ficheExamen("GOETHE_A1")!;
const avecNote = (note: number): CorrectionTache => ({ note, niveau: niveauSur20(note), criteres: [] });
const avecNiveau = (niveau: string): CorrectionTache => ({ niveau, criteres: [] });
const lettres = (...l: string[]): CorrectionTache => ({ criteres: l.map((note, i) => ({ nom: `critère ${i}`, note })) });

describe("échelle du TCF (expression)", () => {
  it("donne le niveau d'une note sur 20", () => {
    expect([0, 1, 2, 5, 6, 9, 10, 13, 14, 17, 18, 20].map(niveauSur20)).toEqual([null, "A1", "A2", "A2", "B1", "B1", "B2", "B2", "C1", "C1", "C2", "C2"]);
  });

  it("fait la moyenne des 3 tâches, puis le NCLC de la table d'IRCC", () => {
    const e = estimerProduction(tcf, ficheEpreuve("TCF_CANADA", "EE")!, [
      { partie: 1, correction: avecNote(12) },
      { partie: 2, correction: avecNote(10) },
      { partie: 3, correction: avecNote(9) },
    ]);
    expect(e).toMatchObject({ type: "sur20", note: 10, niveau: "B2", nclc: { min: 7, plancher: 4, plafond: 10 } });
  });

  it("ne donne rien tant qu'une tâche manque ou n'est pas corrigée", () => {
    const ee = ficheEpreuve("TCF_CANADA", "EE")!;
    expect(estimerProduction(tcf, ee, [{ partie: 1, correction: avecNote(12) }])).toBeNull();
    expect(estimerProduction(tcf, ee, [{ partie: 1, correction: avecNote(12) }, { partie: 2, correction: null }, { partie: 3, correction: avecNote(9) }])).toBeNull();
  });

  it("n'a pas de NCLC pour le TCF tout public", () => {
    const e = estimerProduction(ficheExamen("TCF_TP")!, ficheEpreuve("TCF_TP", "EO")!, [1, 2, 3].map((p) => ({ partie: p, correction: avecNote(7) })));
    expect(e).toMatchObject({ type: "sur20", note: 7, niveau: "B1", nclc: null });
  });
});

describe("TEF : niveau moyen, tranche de score, NCLC de la CCI", () => {
  it("place un niveau B2 dans sa tranche et donne les NCLC de la table de l'écrit", () => {
    const e = estimerProduction(tef, ficheEpreuve("TEF_CANADA", "EE")!, [{ partie: 1, correction: avecNiveau("B2") }, { partie: 2, correction: avecNiveau("B2") }]);
    expect(e).toMatchObject({ type: "tef", niveau: "B2", scoreMin: 400, scoreMax: 499, nclcMin: 6, nclcMax: 8 });
  });

  it("arrondit la moyenne de deux niveaux différents", () => {
    const e = estimerProduction(tef, ficheEpreuve("TEF_CANADA", "EO")!, [{ partie: 1, correction: avecNiveau("B1") }, { partie: 2, correction: avecNiveau("C1") }]);
    expect(e).toMatchObject({ niveau: "B2" });
    expect(ecrireNclcSimple(0, 4, 12)).toBe("moins de NCLC 4");
    expect(ecrireNclcSimple(12, 4, 12)).toBe("NCLC 12 et plus");
  });
});

describe("Goethe : points de la grille officielle", () => {
  const criteres = [{ nom: "Erfüllung", points: [10, 7.5, 5, 2.5, 0] }, { nom: "Kohärenz", points: [10, 7.5, 5, 2.5, 0] }];

  it("compte les points d'après les lettres", () => {
    expect(pointsTacheGoethe(criteres, lettres("A", "C"))).toEqual({ points: 15, sur: 20 });
    expect(pointsTacheGoethe(criteres, lettres("B", "B"))).toEqual({ points: 15, sur: 20 });
    expect(pointsTacheGoethe(criteres, null)).toEqual({ points: 0, sur: 20 });
  });

  it("met la tâche à 0 si « Erfüllung » vaut E, comme le règlement", () => {
    expect(pointsTacheGoethe(criteres, lettres("E", "A"))).toEqual({ points: 0, sur: 20 });
  });

  it("ramène le B1 Schreiben sur 100, réussite à 60", () => {
    const toutB = { criteres: ["Erfüllung", "Kohärenz", "Wortschatz", "Strukturen"].map((nom) => ({ nom, note: "B" })) };
    const e = estimerProduction(b1, ficheEpreuve("GOETHE_B1", "SCHREIBEN")!, [1, 2, 3].map((partie) => ({ partie, correction: toutB })));
    expect(e).toMatchObject({ type: "goethe", points: 75, sur: 100, reussi: true });
    const toutC = { criteres: ["Erfüllung", "Kohärenz", "Wortschatz", "Strukturen"].map((nom) => ({ nom, note: "C" })) };
    expect(estimerProduction(b1, ficheEpreuve("GOETHE_B1", "SCHREIBEN")!, [1, 2, 3].map((partie) => ({ partie, correction: toutC })))).toMatchObject({ points: 50, reussi: false });
  });

  it("multiplie l'A1 Schreiben par 1,66 (formulaire 4 sur 5, message complet)", () => {
    const formulaire: CorrectionTache = { criteres: [{ nom: "Informations du formulaire", note: "B" }] };
    const message: CorrectionTache = { criteres: [{ nom: "Point 1", note: "A" }, { nom: "Point 2", note: "A" }, { nom: "Point 3", note: "B" }, { nom: "Forme du message (appel, fin)", note: "A" }] };
    const e = estimerProduction(a1, ficheEpreuve("GOETHE_A1", "SCHREIBEN")!, [{ partie: 1, correction: formulaire }, { partie: 2, correction: message }]);
    // (4 + 3 + 3 + 1,5 + 1) × 1,66 = 20,75 sur 24,9
    expect(e).toMatchObject({ type: "goethe", points: 20.8, sur: 24.9, reussi: true });
  });
});

describe("nombre de mots", () => {
  it("compte comme l'examen et situe la copie", () => {
    expect(motsCopie("C'est-à-dire  un bon sujet.")).toBe(4);
    expect(etatMots(50, { min: 60, max: 120 })).toBe("court");
    expect(etatMots(90, { min: 60, max: 120 })).toBe("bon");
    expect(etatMots(130, { min: 60, max: 120 })).toBe("long");
    expect(etatMots(500, { min: 200, max: 0 })).toBe("bon");
    expect(etatMots(10, undefined)).toBeNull();
  });
});
