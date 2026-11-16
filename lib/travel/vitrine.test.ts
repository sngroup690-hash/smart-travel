import { describe, expect, it } from "vitest";
import { ecrireChiffre, ecrireMontantPublic, ecrireNombre, lireDestination, lireOffreUne, lireResume, lireVitrine, totaux, versLePays } from "./vitrine";

describe("écriture des chiffres", () => {
  it("garde les décimales telles quelles, sans arrondi", () => {
    expect(ecrireNombre(2771.33)).toBe("2 771,33");
    expect(ecrireNombre(870)).toBe("870");
    expect(ecrireNombre(11904)).toBe("11 904");
    expect(ecrireNombre(39.5)).toBe("39,50");
    expect(ecrireNombre(1234567)).toBe("1 234 567");
  });

  it("écrit une opportunité en clair selon son unité", () => {
    expect(ecrireChiffre({ valeur: 870, devise: "EUR", unite: "mois", libelle: "Salaire minimum" })).toEqual({ valeur: "870", suite: "€ par mois" });
    expect(ecrireChiffre({ valeur: 2, devise: "", unite: "annees", libelle: "Pour chercher un emploi" })).toEqual({ valeur: "2", suite: "ans" });
    expect(ecrireChiffre({ valeur: 18, devise: "", unite: "mois_duree", libelle: "" })).toEqual({ valeur: "18", suite: "mois" });
    expect(ecrireChiffre({ valeur: 20, devise: "", unite: "semaine", libelle: "Travail pendant les études" })).toEqual({ valeur: "20", suite: "heures par semaine" });
    expect(ecrireChiffre({ valeur: 12.82, devise: "EUR", unite: "heure", libelle: "Salaire minimum" })).toEqual({ valeur: "12,82", suite: "€ de l'heure" });
    expect(ecrireChiffre({ valeur: 4600, devise: "PLN", unite: "mois", libelle: "" }).suite).toBe("zlotys par mois");
  });

  it("dit clairement un montant de parcours absent ou non exigé", () => {
    expect(ecrireMontantPublic(null)).toBe("à vérifier");
    expect(ecrireMontantPublic({ montant: 11904, devise: "EUR" })).toBe("11 904 €");
    expect(ecrireMontantPublic({ montant: 65, devise: "EUR", unite: "jour" })).toBe("65 € par jour");
    expect(ecrireMontantPublic({ montant: 0, devise: "EUR", non_exige: true })).toBe("aucune somme exigée");
    expect(ecrireMontantPublic({ montant: null, devise: "EUR", sans_montant_fixe: true })).toBe("aucun montant officiel publié");
    expect(ecrireMontantPublic({ montant: null, devise: "TRY" })).toBe("à confirmer");
  });

  it("met la bonne préposition devant le pays", () => {
    expect(versLePays("PT", "Portugal")).toBe("au Portugal");
    expect(versLePays("NL", "Pays-Bas")).toBe("aux Pays-Bas");
    expect(versLePays("ES", "Espagne")).toBe("en Espagne");
    expect(versLePays("ZZ", "Ailleurs")).toBe("en Ailleurs");
  });
});

describe("lecture de la vitrine", () => {
  it("n'affiche jamais un chiffre ou une opportunité sans source officielle", () => {
    const v = lireVitrine({
      ville_phare: "Lisbonne",
      accroche: "Une phrase vraie.",
      opportunites: [
        { type: "travail", titre: "Avec source", texte: "Texte.", chiffre: { valeur: 870, devise: "eur", unite: "mois", libelle: "Salaire minimum" }, source: "https://www.gov.pt/x" },
        { type: "travail", titre: "Sans source", texte: "Texte.", chiffre: null, source: "" },
        { type: "inconnu", titre: "Chiffre sans libellé", texte: "Texte.", chiffre: { valeur: 3, devise: "", unite: "annees" }, source: "https://x.gov/y" },
        { type: "bourse", titre: "Lien non sûr", texte: "Texte.", source: "http://x.gov/y" },
      ],
      metiers_recherches: [{ nom: "Infirmier", source: "https://liste.gov/x" }, { nom: "Sans source" }],
      bourses: [{ nom: "Bourse officielle", url: "https://bourse.gov", niveaux: ["master", 3] }, { nom: "Sans lien" }],
      photos: [{ src: "/destinations/pt-1.webp", src_petit: "/destinations/pt-1-800.webp", og: "/destinations/pt-og.jpg", auteur: "A. Auteur", licence: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:X.jpg" }, { src: "https://ailleurs.test/x.jpg" }],
      verifie_le: "2026-11-16",
    });
    expect(v.opportunites.map((o) => o.titre)).toEqual(["Avec source", "Chiffre sans libellé"]);
    expect(v.opportunites[0].chiffre).toEqual({ valeur: 870, devise: "EUR", unite: "mois", libelle: "Salaire minimum" });
    expect(v.opportunites[1].type).toBe("travail");
    expect(v.opportunites[1].chiffre).toBeNull();
    expect(v.metiers).toEqual([{ nom: "Infirmier", source: "https://liste.gov/x" }]);
    expect(v.bourses).toHaveLength(1);
    expect(v.bourses[0].niveaux).toEqual(["master"]);
    expect(v.photos).toHaveLength(1);
    expect(v.photos[0].srcPetit).toBe("/destinations/pt-1-800.webp");
    expect(v.verifieLe).toBe("2026-11-16");
    expect(lireVitrine(null).photos).toEqual([]);
  });

  it("lit la liste des destinations et fait les totaux", () => {
    const liste = [
      lireResume({ code: "de", nom: "Allemagne", offres: 821, offresVisa: 93, formations: 195, bourses: 3, projets: ["ETUDES", "TRAVAIL", "AUTRE"], photo: null }),
      lireResume({ code: "PT", nom: "Portugal", offres: "58", offresVisa: 0, formations: 0, bourses: 1, projets: [] }),
      lireResume({ code: "X", nom: "Faux" }),
    ];
    expect(liste[0]?.code).toBe("DE");
    expect(liste[0]?.projets).toEqual(["ETUDES", "TRAVAIL"]);
    expect(liste[1]?.offres).toBe(58);
    expect(liste[2]).toBeNull();
    expect(liste[0]?.vol).toBeNull();
    expect(lireResume({ code: "CH", nom: "Suisse", volMin: 496, volDevise: "eur" })?.vol).toEqual({ min: 496, devise: "EUR" });
    expect(lireResume({ code: "JP", nom: "Japon", volMin: null, volDevise: "JPY" })?.vol).toBeNull();
    // Offres à la une : titre en majuscules adouci, date vérifiée, ligne sans pays écartée.
    expect(lireOffreUne({ destination: "pt", titre: "AGRICULTOR E TRABALHADOR", employeur: "", lieu: "", visa: false, publieeLe: "2026-11-16" })).toEqual({ destination: "PT", titre: "Agricultor e trabalhador", employeur: "", lieu: "", visa: false, publieeLe: "2026-11-16" });
    expect(lireOffreUne({ destination: "CH", titre: "Produktmanager:in", visa: true, publieeLe: "hier" })?.publieeLe).toBeNull();
    expect(lireOffreUne({ destination: "", titre: "Cuisinier" })).toBeNull();
    expect(totaux(liste.filter((d): d is NonNullable<typeof d> => d !== null))).toEqual({ pays: 2, offres: 879, visa: 93, formations: 195, bourses: 4 });
  });

  it("lit une destination complète et écarte les offres sans lien sûr", () => {
    const d = lireDestination({
      code: "DE",
      nom: "Allemagne",
      devise: "EUR",
      vitrine: {},
      parcours: [{ projet: "ETUDES", nomVisa: "Visa d'études", preuveFonds: { montant: 11904, devise: "EUR", source: "https://jaunde.diplo.de/x" }, etapes: 9 }, { projet: "AUTRE" }],
      offres: { total: 821, visa: 93, formations: 195, exemples: [{ titre: "Elektriker", url: "https://www.arbeitsagentur.de/x" }, { titre: "Sans lien", url: "javascript:x" }] },
      vol: { min: 499, devise: "EUR", depuis: "Douala", source: "https://www.kayak.de/x" },
    });
    expect(d?.parcours).toHaveLength(1);
    expect(d?.parcours[0].preuveFonds?.montant).toBe(11904);
    expect(d?.offres.exemples.map((o) => o.titre)).toEqual(["Elektriker"]);
    expect(d?.vol?.min).toBe(499);
    expect(lireDestination({ code: "D" })).toBeNull();
  });
});
