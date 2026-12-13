import { describe, expect, it } from "vitest";
import { CARRIERE_VIDE, classerOffre, completion, nettoyerCarriere, paysEffectifs, photoValide, rangerPourMoi, SEUIL_POUR_VOUS } from "./carriere";

describe("profil candidat", () => {
  it("écarte ce qui est illisible et les doublons", () => {
    const c = nettoyerCarriere({ metier: "  Électricien   bâtiment ", competences: ["Câblage", "câblage", "x", 3, "Lecture de plans"], paysVises: ["CA", "ca", "DE", "DE"], disponibilite: "DEMAIN" });
    expect(c).toEqual({ metier: "Électricien bâtiment", competences: ["Câblage", "Lecture de plans"], paysVises: ["CA", "DE"], disponibilite: "" });
    expect(nettoyerCarriere(null)).toEqual(CARRIERE_VIDE);
  });

  it("reprend la destination du questionnaire quand aucun pays n'est choisi", () => {
    expect(paysEffectifs(CARRIERE_VIDE, "CA")).toEqual(["CA"]);
    expect(paysEffectifs({ ...CARRIERE_VIDE, paysVises: ["DE"] }, "CA")).toEqual(["DE"]);
    expect(paysEffectifs(CARRIERE_VIDE, null)).toEqual([]);
  });

  it("calcule la complétion sans redemander ce que le questionnaire sait", () => {
    const r = { diplome: "BTS" as const, experienceAns: 3, langues: ["Français"], destination: "CA" };
    const vide = completion(CARRIERE_VIDE, "", r, null);
    // diplôme, expérience, langues et pays (destination) sont déjà connus : 4 sur 9
    expect(vide.pourcent).toBe(44);
    expect(vide.manque).toContain("votre photo");
    const plein = completion({ metier: "Électricien", competences: ["a1", "b2", "c3"], paysVises: [], disponibilite: "UN_MOIS" }, "data:image/jpeg;base64,AAAA", r, 0.8);
    expect(plein.pourcent).toBe(100);
    expect(plein.manque).toEqual([]);
  });

  it("n'accepte que de petites photos JPEG ou WebP", () => {
    expect(photoValide("data:image/jpeg;base64,AAAA")).toBe(true);
    expect(photoValide("data:image/png;base64,AAAA")).toBe(false);
    expect(photoValide("https://exemple.com/a.jpg")).toBe(false);
    expect(photoValide(`data:image/jpeg;base64,${"A".repeat(70_000)}`)).toBe(false);
  });
});

describe("offres pour vous", () => {
  const ctx = { metier: "Infirmier", competences: ["Soins palliatifs", "Pansements"], langues: ["Français", "Anglais"] };

  it("reconnaît le métier au féminin et au pluriel", () => {
    const c = classerOffre({ titre: "Infirmière de nuit (H/F)", resume: "Soins palliatifs en clinique.", langue: "fr" }, ctx);
    expect(c.score).toBeGreaterThanOrEqual(SEUIL_POUR_VOUS);
    expect(c.raisons).toContain("votre métier");
    expect(c.raisons).toContain("annonce en français");
  });

  it("ne classe pas une offre sans rapport", () => {
    const c = classerOffre({ titre: "Chauffeur poids lourd", resume: "Permis C exigé.", langue: "de" }, ctx);
    expect(c.score).toBe(0);
    expect(c.raisons).toEqual([]);
  });

  it("range les plus proches d'abord et garde l'ordre en cas d'égalité", () => {
    const offres = [
      { id: "a", titre: "Cuisinier", resume: "", langue: "de" },
      { id: "b", titre: "Infirmier diplômé", resume: "pansements", langue: "en" },
      { id: "c", titre: "Serveur", resume: "", langue: "de" },
    ];
    expect(rangerPourMoi(offres, ctx).map((x) => x.offre.id)).toEqual(["b", "a", "c"]);
  });
});
