import { describe, expect, it } from "vitest";
import { compterParType, dansLePays, heure, lireReponse, plage, prix, quand } from "./opportunites";

describe("lecture de la réponse de la base", () => {
  const brut = {
    profil: true,
    pays: "CM",
    ville: "Douala",
    verifieLe: "2026-11-16",
    nous: [
      { genre: "atelier", titre: "Crée et vends ton premier produit digital avec l'IA", nomCourt: "Atelier Smart Gain IA", debut: "2026-12-18T18:00:00+00:00", jours: 3, gratuit: true, lieu: "En ligne", url: "https://www.smartgainia.tech/atelier", image: "https://www.smartgainia.tech/atelier/opengraph-image" },
      { genre: "presentiel", titre: "Comment créer un SaaS avec Claude", debut: "2026-11-19T16:00:00+00:00", duree: "1 mois", prixFcfa: 37000, places: 8, gratuit: false, lieu: "Logpom", url: "https://www.smartbookcm.com/formation/creer-saas-claude", image: "javascript:alert(1)" },
      { genre: "presentiel", titre: "Sans lien", url: "http://exemple.invalid" },
    ],
    opportunites: [
      { id: "a", local: true, type: "formation", titre: "Formation au numérique", etat: "ouvert", url: "https://exemple.cm/formation", dateLimite: "2026-12-12" },
      { id: "b", local: false, type: "bourse", titre: "Bourse panafricaine", etat: "inconnu", url: "https://exemple.org/bourse" },
      { id: "c", type: "arnaque", titre: "Type inconnu", url: "https://exemple.org/x" },
      { id: "d", type: "stage", titre: "Lien piégé", url: "https://exemple.org/<script>" },
    ],
  };
  const r = lireReponse(brut);

  it("garde nos formations dans l'ordre donné par la base, sans lien non sûr", () => {
    expect(r.nous.map((n) => n.genre)).toEqual(["atelier", "presentiel"]);
    expect(r.nous[1].image).toBeNull();
    expect(r.nous[0].jours).toBe(3);
  });
  it("écarte les opportunités sans type connu ou sans lien https propre", () => {
    expect(r.opportunites.map((o) => o.id)).toEqual(["a", "b"]);
    expect(r.opportunites[1].etat).toBe("recurrent");
    expect(r.opportunites[0].dateLimite).toBe("2026-12-12");
  });
  it("compte par type", () => {
    const n = compterParType(r.opportunites);
    expect(n.formation).toBe(1);
    expect(n.bourse).toBe(1);
    expect(n.concours).toBe(0);
  });
  it("réponse vide ou illisible : rien ne casse", () => {
    expect(lireReponse(null)).toEqual({ profil: false, pays: null, ville: null, nous: [], opportunites: [], verifieLe: null });
  });
});

describe("mise en mots (heure de Douala)", () => {
  it("atelier sur trois soirées", () => {
    expect(plage("2026-12-18T18:00:00+00:00", 3)).toBe("du vendredi 18 au dimanche 20 décembre 2026");
    expect(heure("2026-12-18T18:00:00+00:00")).toBe("19 h");
    const atelier = lireReponse({ nous: [{ genre: "atelier", titre: "Atelier", debut: "2026-12-18T18:00:00+00:00", jours: 3, url: "https://www.smartgainia.tech/atelier" }] }).nous[0];
    expect(quand(atelier)).toBe("Du vendredi 18 au dimanche 20 décembre 2026, chaque soir à 19 h (heure de Douala)");
  });
  it("plage à cheval sur deux mois", () => {
    expect(plage("2026-11-30T18:00:00+00:00", 3)).toBe("du lundi 30 novembre au mercredi 2 décembre 2026");
  });
  it("formation en présentiel", () => {
    const f = lireReponse({ nous: [{ genre: "presentiel", titre: "SaaS", debut: "2026-11-19T16:00:00+00:00", url: "https://www.smartbookcm.com/formation/creer-saas-claude" }] }).nous[0];
    expect(quand(f)).toBe("Début le jeudi 19 novembre 2026 à 17 h");
  });
  it("prix en FCFA", () => {
    expect(prix(37000)).toBe("37 000 FCFA");
    expect(prix(0)).toBe("Gratuit");
    expect(prix(null)).toBe("");
  });
  it("le pays dans la phrase", () => {
    expect(dansLePays("CM")).toBe("au Cameroun");
    expect(dansLePays("CI")).toBe("en Côte d'Ivoire");
    expect(dansLePays(null)).toBe("dans votre pays");
  });
});
