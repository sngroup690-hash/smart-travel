import { describe, expect, it } from "vitest";
import { CV_VIDE, type Cv } from "./cv";
import { ajouterCompetences, noterCv, reprendreTitre, simplifier } from "./note-cv";

const cv: Cv = {
  ...CV_VIDE,
  identite: { ...CV_VIDE.identite, prenom: "Aline", nom: "Ngono", titre: "Comptable", email: "aline@exemple.test", telephone: "+237690000000", ville: "Douala", pays: "Cameroun" },
  resume: "Comptable avec 4 ans d'expérience en cabinet.",
  experiences: [{ poste: "Aide-comptable", employeur: "Cabinet X", lieu: "Douala", debut: "2021-01", fin: "", enCours: true, taches: ["Saisie des écritures", "Déclarations fiscales"] }],
  competences: ["Sage", "Excel"],
};

describe("note du CV pour une offre", () => {
  it("simplifie sans accents ni ponctuation", () => {
    expect(simplifier("Comptabilité, Fiscalité !")).toBe(" comptabilite fiscalite ");
  });

  it("donne une note, les mots présents et les mots à ajouter", () => {
    const n = noterCv(cv, ["Sage", "Excel", "fiscales", "paie", "audit"], "Comptable");
    expect(n.presents).toEqual(["Sage", "Excel", "fiscales"]);
    expect(n.manquants).toEqual(["paie", "audit"]);
    expect(n.titreRepris).toBe(true);
    expect(n.pourcent).toBeGreaterThan(40);
    expect(n.pourcent).toBeLessThanOrEqual(100);
  });

  it("un CV vide a une note basse, jamais négative", () => {
    const n = noterCv(CV_VIDE, ["Sage", "paie"], "Comptable");
    expect(n.pourcent).toBeGreaterThanOrEqual(0);
    expect(n.pourcent).toBeLessThan(20);
    expect(n.titreRepris).toBe(false);
  });

  it("la correction en un clic ajoute les mots sans doublon et peut reprendre le titre", () => {
    const corrige = ajouterCompetences(cv, ["paie", "SAGE", "audit"]);
    expect(corrige.competences).toEqual(["Sage", "Excel", "paie", "audit"]);
    expect(noterCv(corrige, ["paie", "audit"], "Comptable").manquants).toEqual([]);
    expect(reprendreTitre(cv, "  Chef comptable  ").identite.titre).toBe("Chef comptable");
  });
});
