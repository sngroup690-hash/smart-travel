import { describe, expect, it } from "vitest";
import { avancementCv, avecTextes, CV_VIDE, cvDeDepart, estimerPages, moisCourt, nettoyerCv, normeDe, relireCv, rubriques, textesDuCv, type Cv } from "./cv";

const AUJOURDHUI = new Date(2026, 10, 16);

const complet: Cv = {
  ...CV_VIDE,
  identite: { prenom: "Aminata", nom: "Ngono", titre: "Électricienne", email: "aminata.ngono@exemple.test", telephone: "+237677123456", ville: "Douala", pays: "Cameroun", naissance: "1996-04-12", nationalite: "Camerounaise", lien: "" },
  resume: "Électricienne avec quatre ans d'expérience sur des chantiers de logements et de bureaux, habituée au travail en équipe et aux normes de sécurité.",
  experiences: [
    { poste: "Électricienne", employeur: "Sodelec", lieu: "Douala", debut: "2022-01", fin: "", enCours: true, taches: ["Poser des tableaux électriques dans des immeubles neufs.", "Contrôler la conformité des installations."] },
    { poste: "Aide-électricienne", employeur: "Chantiers du Wouri", lieu: "Douala", debut: "2020-02", fin: "2021-12", enCours: false, taches: ["Tirer les câbles.", "Préparer le matériel."] },
  ],
  formations: [{ diplome: "CAP Électricité", etablissement: "Lycée technique de Koumassi", lieu: "Douala", debut: "2017-09", fin: "2019-06", detail: "" }],
  competences: ["Lecture de plans", "Tableaux électriques", "Câblage", "Normes de sécurité", "Dépannage"],
  langues: [{ langue: "Français", niveau: "Langue maternelle" }, { langue: "Allemand", niveau: "A2" }],
  langueCv: "de",
};

describe("nettoyer un CV", () => {
  it("écarte ce qui n'a pas la bonne forme et garde le reste", () => {
    const cv = nettoyerCv({
      identite: { prenom: "  Aminata  ", nom: 42, email: "a@b.cm", naissance: "12/04/1996", lien: "javascript:alert(1)" },
      photo: "data:text/html;base64,AAAA",
      resume: "Bonjour\n\n\n\nmonde",
      experiences: [{ poste: "Vendeuse", debut: "2021-13", fin: "2022-05", enCours: true, taches: ["a", "", "a", 3] }, { lieu: "sans poste ni employeur" }, "texte"],
      formations: [{ diplome: "Bac", fin: "2015-06" }, {}],
      competences: ["Vente", "Vente", "", "Caisse"],
      langues: [{ langue: "Anglais", niveau: "Z9" }, { niveau: "B2" }],
      langueCv: "es",
      inconnu: "ignoré",
    });
    expect(cv.identite.prenom).toBe("Aminata");
    expect(cv.identite.nom).toBe("");
    expect(cv.identite.naissance).toBe("");
    expect(cv.identite.lien).toBe("");
    expect(cv.photo).toBe("");
    expect(cv.resume).toBe("Bonjour\n\nmonde");
    expect(cv.experiences).toHaveLength(1);
    expect(cv.experiences[0]).toMatchObject({ poste: "Vendeuse", debut: "", fin: "", enCours: true, taches: ["a"] });
    expect(cv.formations).toEqual([{ diplome: "Bac", etablissement: "", lieu: "", debut: "", fin: "2015-06", detail: "" }]);
    expect(cv.competences).toEqual(["Vente", "Caisse"]);
    expect(cv.langues).toEqual([{ langue: "Anglais", niveau: "B1" }]);
    expect(cv.langueCv).toBe("fr");
    expect(nettoyerCv(null)).toEqual(CV_VIDE);
  });

  it("garde une vraie petite photo, refuse une image trop lourde", () => {
    const petite = `data:image/jpeg;base64,${"A".repeat(2000)}`;
    expect(nettoyerCv({ photo: petite }).photo).toBe(petite);
    expect(nettoyerCv({ photo: `data:image/jpeg;base64,${"A".repeat(50_000)}` }).photo).toBe("");
  });
});

describe("premier CV et avancement", () => {
  it("part du questionnaire, dans la langue attendue par le pays", () => {
    const cv = cvDeDepart({ villeDepart: "Douala", langues: ["Français", "Anglais"], destination: "DE" }, "a@b.cm", "Cameroun");
    expect(cv.identite).toMatchObject({ email: "a@b.cm", ville: "Douala", pays: "Cameroun" });
    expect(cv.langues).toEqual([{ langue: "Français", niveau: "Langue maternelle" }, { langue: "Anglais", niveau: "B1" }]);
    expect(cv.langueCv).toBe("de");
    expect(cvDeDepart({ villeDepart: null, langues: [], destination: "AU" }, null, "").langueCv).toBe("en");
  });

  it("mesure ce qui est rempli", () => {
    expect(avancementCv(CV_VIDE)).toBe(0);
    expect(avancementCv(complet)).toBe(1);
    expect(rubriques(complet).at(-1)?.faite).toBe(false);
    expect(rubriques({ ...complet, competences: ["Câblage"] }).find((r) => r.cle === "competences")?.faite).toBe(false);
  });
});

describe("relecture automatique", () => {
  it("ne trouve rien de bloquant dans un CV complet, mais rappelle l'usage du pays", () => {
    const remarques = relireCv(complet, "DE", AUJOURDHUI);
    expect(remarques.filter((r) => r.niveau === "bloquant")).toEqual([]);
    expect(remarques.map((r) => r.texte).join(" ")).toMatch(/la photo est d'usage/);
  });

  it("signale ce qui manque", () => {
    const textes = relireCv(CV_VIDE, "CA", AUJOURDHUI).map((r) => r.texte).join(" | ");
    expect(textes).toMatch(/prénom et votre nom/);
    expect(textes).toMatch(/adresse e-mail/);
    expect(textes).toMatch(/numéro de téléphone/);
    expect(textes).toMatch(/poste que vous visez/);
    expect(textes).toMatch(/Aucune expérience/);
  });

  it("applique les usages du pays : ni photo ni date de naissance au Canada, langue du CV", () => {
    const cv = { ...complet, photo: `data:image/jpeg;base64,${"A".repeat(100)}` };
    const canada = relireCv(cv, "CA", AUJOURDHUI).map((r) => r.texte).join(" | ");
    expect(canada).toMatch(/on ne met pas de photo/);
    expect(canada).toMatch(/on n'écrit pas sa date de naissance/);
    expect(canada).toMatch(/pas écrit dans une langue attendue/);
    const allemagne = relireCv(cv, "DE", AUJOURDHUI).map((r) => r.texte).join(" | ");
    expect(allemagne).not.toMatch(/photo|date de naissance|langue attendue/);
    expect(normeDe("ZZ").photo).toBe(false);
  });

  it("repère les dates impossibles, les trous et les adresses peu sérieuses", () => {
    const cv: Cv = {
      ...complet,
      identite: { ...complet.identite, email: "lebossdu237@exemple.test", telephone: "677123456" },
      experiences: [
        { ...complet.experiences[0], debut: "2027-01" },
        { ...complet.experiences[1], debut: "2019-05", fin: "2019-01" },
        { poste: "Stagiaire", employeur: "", lieu: "", debut: "2015-01", fin: "2015-06", enCours: false, taches: [] },
      ],
    };
    const textes = relireCv(cv, "DE", AUJOURDHUI).map((r) => r.texte).join(" | ");
    expect(textes).toMatch(/adresse e-mail sérieuse/);
    expect(textes).toMatch(/indicatif du pays/);
    expect(textes).toMatch(/date de début est dans le futur/);
    expect(textes).toMatch(/la fin est avant le début/);
    expect(textes).toMatch(/nommez l'employeur/);
    expect(textes).toMatch(/au moins deux choses/);
    const trou = relireCv({ ...complet, experiences: [complet.experiences[0], { ...complet.experiences[1], debut: "2018-01", fin: "2019-01" }] }, "DE", AUJOURDHUI);
    expect(trou.map((r) => r.texte).join(" ")).toMatch(/trou de plus de six mois/);
  });

  it("prévient quand le CV dépasse la longueur d'usage", () => {
    const long: Cv = { ...complet, experiences: Array.from({ length: 12 }, (_, i) => ({ ...complet.experiences[1], poste: `Poste ${i}`, taches: Array.from({ length: 8 }, () => "Une tâche décrite assez longuement pour remplir presque deux lignes entières du CV imprimé, avec des détails.") })) };
    expect(estimerPages(long)).toBeGreaterThan(2);
    expect(relireCv(long, "CA", AUJOURDHUI).map((r) => r.texte).join(" ")).toMatch(/dépasse 2 pages/);
    expect(estimerPages(CV_VIDE)).toBe(1);
  });
});

describe("traduction", () => {
  it("sort les textes dans un ordre fixe et les remet à leur place", () => {
    const textes = textesDuCv(complet);
    expect(textes[0]).toBe("Électricienne");
    expect(textes).toContain("Tirer les câbles.");
    expect(textes).not.toContain("Sodelec");
    const traduit = avecTextes(complet, textes.map((t) => (t ? `[de] ${t}` : "")), "de");
    expect(traduit.identite.titre).toBe("[de] Électricienne");
    expect(traduit.experiences[1].taches).toEqual(["[de] Tirer les câbles.", "[de] Préparer le matériel."]);
    expect(traduit.experiences[0].employeur).toBe("Sodelec");
    expect(traduit.formations[0].detail).toBe("");
    expect(traduit.competences[4]).toBe("[de] Dépannage");
    expect(traduit.langueCv).toBe("de");
  });

  it("garde le texte d'origine quand une traduction manque", () => {
    const traduit = avecTextes(complet, ["Elektrikerin"], "de");
    expect(traduit.identite.titre).toBe("Elektrikerin");
    expect(traduit.resume).toBe(complet.resume);
    expect(traduit.competences).toEqual(complet.competences);
  });

  it("écrit les mois à la française", () => {
    expect(moisCourt("2021-03")).toBe("03/2021");
    expect(moisCourt("")).toBe("");
  });
});
