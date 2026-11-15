import { describe, expect, it } from "vitest";
import { convertir, depuisEuro, ecrire, PARITE_CFA, versEuro } from "./devises";
import { avancement, etatAcces, etatsEtapes } from "./essai";
import { calculerFaisabilite, dureeRetenue, moisRestants, reponsesCompletes, scorePreparation } from "./faisabilite";
import { REPONSES_VIDES, type Apercu, type Etape, type Reponses } from "./types";

const TAUX = { EUR: 1, XAF: PARITE_CFA, XOF: PARITE_CFA, CAD: 1.5 };

// Montants d'essai, volontairement ronds : les vrais montants sont en base.
const APERCU: Apercu = {
  id: "p1",
  depart: "CM",
  destination: "DE",
  projet: "ETUDES",
  nomVisa: "Visa d'essai",
  resume: "",
  preuveFonds: { montant: 10000, devise: "EUR" },
  fraisVisa: { montant: 100, devise: "EUR" },
  autresFrais: [{ libelle: "Dossier", montant: 65595.7, devise: "XAF" }],
  delai: null,
  testLangue: "",
  verifieLe: null,
  vol: { min: 327978.5, max: 500000, devise: "XAF" },
  etapes: [],
};

const reponses = (plus: Partial<Reponses>): Reponses => ({ ...REPONSES_VIDES, ...plus });

describe("devises", () => {
  it("convertit le franc CFA avec la parité fixe", () => {
    expect(versEuro(655957, "XAF")).toBeCloseTo(1000, 6);
    expect(depuisEuro(1000, "XOF")).toBeCloseTo(655957, 6);
    expect(convertir(1500, "CAD", "EUR", TAUX)).toBeCloseTo(1000, 6);
  });

  it("rend null quand le taux est inconnu, sans rien inventer", () => {
    expect(versEuro(1000, "GNF")).toBeNull();
    expect(convertir(1000, "GNF", "XAF")).toBeNull();
  });

  it("écrit les montants à la française", () => {
    expect(ecrire(11904, "EUR")).toBe("11 904 €");
    expect(ecrire(7808512.4, "XAF")).toBe("7 808 512 FCFA");
    expect(ecrire(75.5, "EUR")).toBe("75,50 €");
    expect(ecrire(null, "EUR")).toBe("à confirmer");
  });
});

describe("calculateur de faisabilité", () => {
  it("additionne preuve de fonds, visa et billet, et garde les autres frais à part", () => {
    const f = calculerFaisabilite(APERCU, { capital: null, devise: null, situation: null, enfants: 0, duree: null }, TAUX);
    expect(f.lignes.map((l) => l.cle)).toEqual(["fonds", "visa", "vol"]);
    expect(f.autres.map((l) => l.cle)).toEqual(["frais-0"]);
    expect(f.autres[0].euros).toBeCloseTo(100, 4);
    expect(f.totalEur).toBeCloseTo(10000 + 100 + 500, 4);
    expect(f.couverture).toBeNull();
    expect(f.niveau).toBe("inconnu");
    expect(f.incomplet).toBe(false);
  });

  it("donne le pourcentage de couverture et l'écart à combler", () => {
    const moitie = calculerFaisabilite(APERCU, { capital: 5300 * PARITE_CFA, devise: "XAF", situation: "CELIBATAIRE", enfants: 0, duree: null }, TAUX);
    expect(moitie.couverture).toBeCloseTo(0.5, 4);
    expect(moitie.ecartEur).toBeCloseTo(5300, 2);
    expect(moitie.niveau).toBe("rouge");

    const presque = calculerFaisabilite(APERCU, { capital: 8000, devise: "EUR", situation: "CELIBATAIRE", enfants: 0, duree: null }, TAUX);
    expect(presque.niveau).toBe("jaune");

    const couvert = calculerFaisabilite(APERCU, { capital: 12000, devise: "EUR", situation: "MARIE", enfants: 2, duree: null }, TAUX);
    expect(couvert.niveau).toBe("vert");
    expect(couvert.ecartEur).toBe(0);
    expect(couvert.avecFamille).toBe(true);
  });

  it("signale un total incomplet quand un montant manque", () => {
    const f = calculerFaisabilite({ ...APERCU, preuveFonds: { montant: null, devise: "EUR" } }, { capital: 1000, devise: "EUR", situation: null, enfants: 0, duree: null }, TAUX);
    expect(f.incomplet).toBe(true);
    expect(f.totalEur).toBeCloseTo(600, 4);
  });

  it("signale un total incomplet quand le taux d'une monnaie manque", () => {
    const f = calculerFaisabilite({ ...APERCU, fraisVisa: { montant: 100, devise: "GBP" } }, { capital: 1000, devise: "EUR", situation: null, enfants: 0, duree: null }, TAUX);
    expect(f.incomplet).toBe(true);
  });

  it("multiplie les fonds exigés par jour par la durée du séjour", () => {
    const voyage = { ...APERCU, preuveFonds: { montant: 100, devise: "EUR", unite: "jour" as const }, vol: null };
    const defaut = calculerFaisabilite(voyage, { capital: 700, devise: "EUR", situation: null, enfants: 0, duree: null }, TAUX);
    expect(defaut.duree).toEqual({ unite: "jour", valeur: 14, max: 90 });
    expect(defaut.totalEur).toBeCloseTo(14 * 100 + 100, 4);
    expect(defaut.couverture).toBeCloseTo(700 / 1500, 4);
    const court = calculerFaisabilite(voyage, { capital: 700, devise: "EUR", situation: null, enfants: 0, duree: 5 }, TAUX);
    expect(court.totalEur).toBeCloseTo(600, 4);
    expect(court.niveau).toBe("vert");
    expect(dureeRetenue("jour", 400)).toBe(90);
    expect(dureeRetenue("mois", 0)).toBe(1);
    expect(dureeRetenue("mois", null)).toBe(6);
    expect(dureeRetenue("mois", null, 9, 9)).toBe(9);
    expect(dureeRetenue("mois", 12, 9, 9)).toBe(9);
  });

  it("dit quand le pays ne publie pas de montant, sans rien inventer", () => {
    const voyage = { ...APERCU, preuveFonds: { montant: null, devise: "CAD", sansMontantFixe: true }, vol: null };
    const f = calculerFaisabilite(voyage, { capital: 700, devise: "EUR", situation: null, enfants: 0, duree: null }, TAUX);
    expect(f.lignes[0].sansMontantFixe).toBe(true);
    expect(f.incomplet).toBe(true);
    expect(f.totalEur).toBeCloseTo(100, 4);
  });

  it("ne demande rien quand la preuve de fonds n'est pas exigée", () => {
    const travail = { ...APERCU, preuveFonds: { montant: 0, devise: "EUR", nonExige: true, detail: "Le contrat suffit." } };
    const f = calculerFaisabilite(travail, { capital: 700, devise: "EUR", situation: null, enfants: 0, duree: null }, TAUX);
    expect(f.incomplet).toBe(false);
    expect(f.lignes[0].nonExige).toBe(true);
    expect(f.totalEur).toBeCloseTo(600, 4);
    expect(f.niveau).toBe("vert");
  });
});

describe("score de préparation", () => {
  const jour = new Date("2026-11-15T00:00:00Z");

  it("compte les mois de validité du passeport", () => {
    expect(moisRestants("2027-11-15", jour)).toBe(12);
    expect(moisRestants("2027-11-14", jour)).toBe(11);
    expect(moisRestants("2026-10-01", jour)).toBeLessThan(0);
    expect(moisRestants("pas une date", jour)).toBeNull();
  });

  it("donne 100 à un dossier complet", () => {
    const r = reponses({ projet: "ETUDES", diplome: "LICENCE", langues: ["Français", "Allemand"], passeport: true, passeportExpire: "2030-01-01" });
    expect(scorePreparation(r, 1.4, "Allemand", 1, jour).score).toBe(100);
  });

  it("met le passeport à zéro quand il manque ou expire bientôt", () => {
    const sans = scorePreparation(reponses({ projet: "ETUDES", diplome: "BAC", passeport: false }), 1, "Allemand", 0, jour);
    expect(sans.points.find((p) => p.cle === "passeport")?.obtenu).toBe(0);
    const court = scorePreparation(reponses({ projet: "ETUDES", diplome: "BAC", passeport: true, passeportExpire: "2027-02-01" }), 1, "Allemand", 0, jour);
    expect(court.points.find((p) => p.cle === "passeport")?.obtenu).toBe(0);
  });

  it("ne demande ni langue ni diplôme pour le tourisme", () => {
    const s = scorePreparation(reponses({ projet: "TOURISME", diplome: "AUCUN", passeport: true, passeportExpire: "2030-01-01" }), 1, "Allemand", 0, jour);
    expect(s.points.find((p) => p.cle === "langue")?.obtenu).toBe(15);
    expect(s.points.find((p) => p.cle === "diplome")?.obtenu).toBe(15);
  });

  it("valorise diplôme et expérience pour le travail", () => {
    const d = (r: Partial<Reponses>) => scorePreparation(reponses({ projet: "TRAVAIL", ...r }), null, "Anglais", 0, jour).points.find((p) => p.cle === "diplome")?.obtenu;
    expect(d({ diplome: "MASTER", experienceAns: 3 })).toBe(15);
    expect(d({ diplome: "MASTER", experienceAns: 0 })).toBe(10);
    expect(d({ diplome: "BAC", experienceAns: 5 })).toBe(10);
    expect(d({ diplome: "BEPC", experienceAns: 0 })).toBe(0);
  });

  it("sait quand le questionnaire est complet", () => {
    expect(reponsesCompletes(REPONSES_VIDES)).toBe(false);
    expect(reponsesCompletes(reponses({ projet: "ETUDES", paysDepart: "CM", villeDepart: "Douala", destination: "DE", diplome: "BAC", passeport: false, situation: "CELIBATAIRE", capital: 0, devise: "XAF" }))).toBe(true);
  });
});

describe("essai de 7 jours et déblocage des étapes", () => {
  const maintenant = new Date("2026-11-15T12:00:00Z");

  it("compte les jours d'essai restants", () => {
    expect(etatAcces("2026-11-22T12:00:00Z", null, maintenant)).toEqual({ acces: "ESSAI", joursRestants: 7 });
    expect(etatAcces("2026-11-15T13:00:00Z", null, maintenant)).toEqual({ acces: "ESSAI", joursRestants: 1 });
    expect(etatAcces("2026-11-15T11:00:00Z", null, maintenant)).toEqual({ acces: "EXPIRE", joursRestants: 0 });
    expect(etatAcces(null, null, maintenant).acces).toBe("EXPIRE");
  });

  it("fait passer l'abonnement avant l'essai", () => {
    expect(etatAcces("2026-11-01T00:00:00Z", "2026-12-15T12:00:00Z", maintenant)).toEqual({ acces: "ACTIF", joursRestants: 30 });
  });

  const etape = (ordre: number, plus: Partial<Etape> = {}): Etape => ({ id: `e${ordre}`, ordre, titre: `Étape ${ordre}`, description: "…", documents: [], ou: null, cout: null, reservee: false, faite: false, ...plus });

  it("ouvre une seule étape à la fois", () => {
    const etats = etatsEtapes([etape(3), etape(1, { faite: true }), etape(2)]).map((e) => e.etat);
    expect(etats).toEqual(["faite", "en-cours", "a-venir"]);
  });

  it("garde fermées les étapes réservées aux abonnés", () => {
    const etats = etatsEtapes([etape(1, { faite: true }), etape(2, { faite: true }), etape(3, { reservee: true, description: null }), etape(4, { reservee: true, description: null })]).map((e) => e.etat);
    expect(etats).toEqual(["faite", "faite", "reservee", "reservee"]);
  });

  it("mesure l'avancement", () => {
    expect(avancement([])).toBe(0);
    expect(avancement([{ faite: true }, { faite: false }, { faite: true }, { faite: true }])).toBe(0.75);
  });
});
