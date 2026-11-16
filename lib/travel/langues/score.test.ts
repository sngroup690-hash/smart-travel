import { describe, expect, it } from "vitest";
import { ecrireDuree, ecrireMinuteur, ficheEpreuve, ficheExamen } from "./formats";
import { centreEchelle, creditNiveau, ecrireCecrl, ecrireFourchette, ecrireNclc, estimer, estimerEchelle, estimerPoints, lignesParNiveau, nclcPour, niveauPour, situerObjectif } from "./score";
import { NIVEAUX, type Bilan, type Compte, type EstimationEchelle, type Niveau } from "./types";

const tcf = ficheExamen("TCF_CANADA")!;
const ce = ficheEpreuve("TCF_CANADA", "CE")!;
const regle = ce.estimation as EstimationEchelle;
const tableCe = tcf.nclc!.tables.CE;

/** Répartition de notre sujet de compréhension écrite : 4, 6, 9, 10, 6 et 4 questions de A1 à C2. */
const TAILLES: Record<Niveau, number> = { A1: 4, A2: 6, B1: 9, B2: 10, C1: 6, C2: 4 };

function parNiveau(justes: Partial<Record<Niveau, number>>): Record<Niveau, Compte> {
  return Object.fromEntries(NIVEAUX.map((n) => [n, { total: TAILLES[n], justes: justes[n] ?? 0 }])) as Record<Niveau, Compte>;
}

function bilan(justes: Partial<Record<Niveau, number>>): Bilan {
  const p = parNiveau(justes);
  const total = NIVEAUX.reduce((s, n) => s + p[n].total, 0);
  const bons = NIVEAUX.reduce((s, n) => s + p[n].justes, 0);
  return { total, repondues: total, justes: bons, parNiveau: p, parPartie: {}, parCompetence: {} };
}

describe("correspondances officielles", () => {
  it("donne le niveau CECRL d'un score TCF", () => {
    expect(niveauPour(tcf.bandes, 100)).toBe("A1");
    expect(niveauPour(tcf.bandes, 299)).toBe("A2");
    expect(niveauPour(tcf.bandes, 300)).toBe("B1");
    expect(niveauPour(tcf.bandes, 399)).toBe("B1");
    expect(niveauPour(tcf.bandes, 400)).toBe("B2");
    expect(niveauPour(tcf.bandes, 599)).toBe("C1");
    expect(niveauPour(tcf.bandes, 699)).toBe("C2");
    expect(niveauPour(tcf.bandes, 50)).toBeNull();
  });

  it("donne le niveau NCLC d'un score de compréhension écrite du TCF Canada (table d'IRCC)", () => {
    expect(nclcPour(tableCe, 341)).toBe(0);
    expect(nclcPour(tableCe, 342)).toBe(4);
    expect(nclcPour(tableCe, 374)).toBe(4);
    expect(nclcPour(tableCe, 375)).toBe(5);
    expect(nclcPour(tableCe, 452)).toBe(6);
    expect(nclcPour(tableCe, 453)).toBe(7);
    expect(nclcPour(tableCe, 498)).toBe(7);
    expect(nclcPour(tableCe, 499)).toBe(8);
    expect(nclcPour(tableCe, 524)).toBe(9);
    expect(nclcPour(tableCe, 549)).toBe(10);
    expect(nclcPour(tableCe, 699)).toBe(10);
  });

  it("ne confond pas les tables de l'oral et de l'écrit", () => {
    expect(nclcPour(tcf.nclc!.tables.CO, 458)).toBe(7);
    expect(nclcPour(tcf.nclc!.tables.CO, 453)).toBe(6);
    expect(nclcPour(tcf.nclc!.tables.EE, 10)).toBe(7);
    expect(nclcPour(tcf.nclc!.tables.EO, 9)).toBe(6);
  });
});

describe("estimation sur l'échelle du TCF", () => {
  it("retire la part du hasard", () => {
    expect(creditNiveau({ total: 4, justes: 1 }, 0.25)).toBe(0);
    expect(creditNiveau({ total: 4, justes: 0 }, 0.25)).toBe(0);
    expect(creditNiveau({ total: 4, justes: 4 }, 0.25)).toBe(1);
    expect(creditNiveau({ total: 10, justes: 7 }, 0.25)).toBeCloseTo(0.6, 5);
    expect(creditNiveau(undefined, 0.25)).toBe(0);
  });

  it("va du plancher au plafond de l'échelle", () => {
    expect(centreEchelle(regle, tcf.bandes, parNiveau({}))).toBe(100);
    // Répondre au hasard (une bonne réponse sur quatre) ne rapporte rien.
    expect(centreEchelle(regle, tcf.bandes, parNiveau({ A1: 1, A2: 1, B1: 2, B2: 2, C1: 1, C2: 1 }))).toBe(100);
    expect(centreEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 9, B2: 10, C1: 6, C2: 4 }))).toBe(699);
  });

  it("place chaque niveau acquis dans sa tranche officielle", () => {
    // A1 acquis seulement : porte d'entrée de A2.
    expect(centreEchelle(regle, tcf.bandes, parNiveau({ A1: 4 }))).toBe(200);
    // A1 et A2 acquis : porte d'entrée de B1.
    expect(centreEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6 }))).toBe(300);
    // Profil B2 : tout jusqu'à B1, 7 sur 10 en B2, 2 sur 6 en C1.
    const b2 = centreEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 9, B2: 7, C1: 2 }));
    expect(b2).toBe(471);
    expect(niveauPour(tcf.bandes, b2)).toBe("B2");
    // Profil B1 : 7 sur 9 en B1, 3 sur 10 en B2.
    const b1 = centreEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 7, B2: 3 }));
    expect(niveauPour(tcf.bandes, b1)).toBe("B1");
  });

  it("ne baisse jamais quand on ajoute une bonne réponse", () => {
    let graine = 7;
    const hasard = () => {
      graine = (graine * 1103515245 + 12345) % 2147483648;
      return graine / 2147483648;
    };
    for (let essai = 0; essai < 300; essai++) {
      const justes = Object.fromEntries(NIVEAUX.map((n) => [n, Math.floor(hasard() * (TAILLES[n] + 1))])) as Record<Niveau, number>;
      const avant = centreEchelle(regle, tcf.bandes, parNiveau(justes));
      for (const n of NIVEAUX) {
        if (justes[n] >= TAILLES[n]) continue;
        const apres = centreEchelle(regle, tcf.bandes, parNiveau({ ...justes, [n]: justes[n] + 1 }));
        expect(apres).toBeGreaterThanOrEqual(avant);
      }
    }
  });

  it("donne toujours une fourchette, avec le CECRL et le NCLC", () => {
    const e = estimerEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 9, B2: 7, C1: 2 }), tableCe);
    expect(e).toMatchObject({ type: "echelle", scoreMin: 440, scoreMax: 500, cecrlMin: "B2", cecrlMax: "C1" });
    if (e.type !== "echelle") throw new Error("type");
    expect(e.nclc).toEqual({ min: 6, max: 8, plancher: 4, plafond: 10 });
    expect(ecrireFourchette(e)).toBe("entre 440 et 500 sur 699");
    expect(ecrireCecrl(e)).toBe("B2 à C1");
    expect(ecrireNclc(e)).toBe("NCLC 6 à 8");
    expect(situerObjectif(e, 7)).toBe("a-portee");
    expect(situerObjectif(e, 9)).toBe("pas-encore");
    expect(situerObjectif(e, 6)).toBe("atteint");
  });

  it("reste dans l'échelle aux deux bouts", () => {
    const bas = estimerEchelle(regle, tcf.bandes, parNiveau({}), tableCe);
    expect(bas).toMatchObject({ scoreMin: 100, scoreMax: 130, cecrlMin: "A1", cecrlMax: "A1" });
    expect(ecrireNclc(bas)).toBe("moins de NCLC 4");
    const haut = estimerEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 9, B2: 10, C1: 6, C2: 4 }), tableCe);
    expect(haut).toMatchObject({ scoreMin: 670, scoreMax: 699, cecrlMin: "C2", cecrlMax: "C2" });
    expect(ecrireNclc(haut)).toBe("NCLC 10 et plus");
  });

  it("écrit les fourchettes qui touchent le bas ou le haut de la table NCLC", () => {
    const autourDuBas = estimerEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 6, B2: 3 }), tableCe);
    expect(ecrireNclc(autourDuBas)).toBe("de moins de NCLC 4 à NCLC 5");
    const autourDuHaut = estimerEchelle(regle, tcf.bandes, parNiveau({ A1: 4, A2: 6, B1: 9, B2: 10, C1: 3 }), tableCe);
    expect(ecrireNclc(autourDuHaut)).toBe("NCLC 8 à 10 et plus");
  });

  it("ne donne pas de score pour un passage partiel ni pour une épreuve sans règle", () => {
    expect(estimer(tcf, ce, bilan({ A1: 4, A2: 6, B1: 9, B2: 7, C1: 2 }))).not.toBeNull();
    const partiel: Bilan = { total: 10, repondues: 10, justes: 8, parNiveau: { A1: { total: 4, justes: 4 }, A2: { total: 6, justes: 4 } }, parPartie: {}, parCompetence: {} };
    expect(estimer(tcf, ce, partiel)).toBeNull();
    expect(estimer(tcf, ficheEpreuve("TCF_CANADA", "EE")!, bilan({ A1: 4 }))).toBeNull();
    expect(estimer(tcf, ficheEpreuve("TCF_CANADA", "CO")!, bilan({ A1: 4 }))).not.toBeNull();
  });
});

describe("estimation en points du Goethe-Zertifikat A1", () => {
  const goethe = ficheExamen("GOETHE_A1")!;
  const lesen = ficheEpreuve("GOETHE_A1", "LESEN")!;
  const points = (justes: number): Bilan => ({ total: 15, repondues: 15, justes, parNiveau: { A1: { total: 15, justes } }, parPartie: {}, parCompetence: {} });

  it("applique le calcul public : 1 point par bonne réponse, multiplié par 1,66", () => {
    const e = estimer(goethe, lesen, points(11));
    expect(e).toMatchObject({ type: "points", pointsMin: 16.6, pointsMax: 19.9, pointsSur: 24.9, bonnesPourSeuil: 9, verdict: "au-dessus" });
    expect(ecrireFourchette(e!)).toBe("entre 16,6 et 19,9 points sur 24,9");
    expect(ecrireCecrl(e!)).toBe("A1");
    expect(ecrireNclc(e!)).toBe("");
  });

  it("situe le résultat par rapport au seuil de réussite de 60 %", () => {
    expect(estimer(goethe, lesen, points(10))).toMatchObject({ verdict: "au-dessus" });
    expect(estimer(goethe, lesen, points(9))).toMatchObject({ verdict: "autour" });
    expect(estimer(goethe, lesen, points(8))).toMatchObject({ verdict: "autour" });
    expect(estimer(goethe, lesen, points(7))).toMatchObject({ verdict: "en-dessous" });
    expect(estimer(goethe, lesen, points(0))).toMatchObject({ pointsMin: 0, pointsMax: 1.7, verdict: "en-dessous" });
    expect(estimer(goethe, lesen, points(15))).toMatchObject({ pointsMin: 23.2, pointsMax: 24.9, verdict: "au-dessus" });
  });

  it("ramène les 30 questions du B1 et du B2 sur 100 points, réussite à 18 bonnes réponses", () => {
    const regle = { type: "points" as const, sur: 100, seuil: 0.6, niveau: "B1" as const };
    expect(estimerPoints(regle, 18, 30)).toMatchObject({ pointsMin: 57, pointsMax: 63, pointsSur: 100, bonnesPourSeuil: 18, verdict: "autour" });
    expect(estimerPoints(regle, 30, 30)).toMatchObject({ pointsMin: 97, pointsMax: 100, verdict: "au-dessus" });
    expect(ecrireFourchette(estimerPoints(regle, 24, 30))).toBe("entre 77 et 83 points sur 100");
  });

  it("reste un calcul de points simple", () => {
    expect(estimerPoints({ type: "points", coefficient: 1.25, seuil: 0.6, niveau: "A2" }, 12, 20)).toMatchObject({ pointsMin: 13.8, pointsMax: 16.3, pointsSur: 25, bonnesPourSeuil: 12, verdict: "autour" });
  });
});

describe("écriture", () => {
  it("écrit les durées et le minuteur", () => {
    expect(ecrireDuree(25)).toBe("25 minutes");
    expect(ecrireDuree(60)).toBe("60 minutes");
    expect(ecrireDuree(65)).toBe("1 h 05");
    expect(ecrireDuree(120)).toBe("2 heures");
    expect(ecrireMinuteur(3599)).toBe("59:59");
    expect(ecrireMinuteur(3600)).toBe("1:00:00");
    expect(ecrireMinuteur(67)).toBe("1:07");
    expect(ecrireMinuteur(-4)).toBe("0:00");
  });

  it("range le bilan par niveau, dans l'ordre", () => {
    expect(lignesParNiveau(bilan({ A1: 3, B2: 5 })).map((l) => `${l.niveau} ${l.justes}/${l.total}`)).toEqual(["A1 3/4", "A2 0/6", "B1 0/9", "B2 5/10", "C1 0/6", "C2 0/4"]);
  });
});
