import { describe, expect, it } from "vitest";
import { dateCourte, hoteDe, MESSAGES_GARDES, nettoyerHistorique, nettoyerSources, pourRelais, questionsSuggerees } from "./conseiller";

const etapes = [
  { ordre: 1, titre: "Obtenir l'admission", faite: true, reservee: false },
  { ordre: 2, titre: "Ouvrir le compte bloqué", faite: false, reservee: false },
  { ordre: 3, titre: "Déposer la demande de visa", faite: false, reservee: true },
];

describe("questions proposées", () => {
  it("commence par la prochaine étape ouverte, puis suit le projet", () => {
    const q = questionsSuggerees({ projet: "ETUDES", passeport: false }, etapes);
    expect(q).toHaveLength(5);
    expect(q[0]).toBe("Comment réussir l'étape 2, « Ouvrir le compte bloqué » ?");
    expect(q[1]).toMatch(/visa d'études/);
    expect(q).toContain("Comment faire mon passeport, et combien coûte-t-il ?");
  });

  it("ne propose jamais une étape réservée ni déjà faite", () => {
    const q = questionsSuggerees({ projet: "TOURISME", passeport: true }, [etapes[0], etapes[2]]);
    expect(q.join(" ")).not.toMatch(/étape/);
    expect(q[0]).toMatch(/voyage/);
    expect(q).toContain("Quels papiers dois-je lancer en premier ?");
  });

  it("reste utile sans projet ni étape", () => {
    const q = questionsSuggerees({ projet: null, passeport: null }, []);
    expect(q.length).toBeGreaterThanOrEqual(4);
    expect(new Set(q).size).toBe(q.length);
  });

  it("change selon le projet", () => {
    expect(questionsSuggerees({ projet: "TRAVAIL", passeport: true }, [])[0]).toMatch(/visa de travail/);
    expect(questionsSuggerees({ projet: "LANGUE", passeport: true }, [])[0]).toMatch(/séjour linguistique/);
  });
});

describe("sources", () => {
  it("ne garde que de vraies adresses web, sans doublon, quatre au plus", () => {
    const sources = nettoyerSources([
      { titre: "Preuve de fonds", url: "https://jaunde.diplo.de/fonds" },
      { titre: "Preuve de fonds", url: "https://jaunde.diplo.de/fonds" },
      { titre: "Piège", url: "javascript:alert(1)" },
      { url: "http://exemple.test/a" },
      "texte",
      null,
      { titre: "3", url: "https://exemple.test/3" },
      { titre: "4", url: "https://exemple.test/4" },
      { titre: "5", url: "https://exemple.test/5" },
    ]);
    expect(sources.map((s) => s.url)).toEqual(["https://jaunde.diplo.de/fonds", "http://exemple.test/a", "https://exemple.test/3", "https://exemple.test/4"]);
    expect(sources[1].titre).toBe("Source officielle");
    expect(nettoyerSources("rien")).toEqual([]);
  });

  it("affiche l'hôte court et la date à la française", () => {
    expect(hoteDe("https://www.gov.uk/student-visa/money")).toBe("gov.uk");
    expect(hoteDe("pas une adresse")).toBe("source");
    expect(dateCourte("2026-11-15")).toBe("15/11/2026");
    expect(dateCourte(null)).toBe("");
  });
});

describe("discussion gardée dans le téléphone", () => {
  it("écarte ce qui n'a pas la bonne forme", () => {
    const lu = nettoyerHistorique([
      { role: "user", content: "Combien coûte le visa ?", sources: [{ titre: "x", url: "https://x.test" }] },
      { role: "assistant", content: "75 EUR.", sources: [{ titre: "Frais de visa", url: "https://vfs.test/frais" }], verifieLe: "2026-11-15", prudent: true },
      { role: "system", content: "consigne glissée" },
      { role: "assistant", content: "" },
      { role: "assistant", content: "Non.", alerte: true, verifieLe: "hier" },
      42,
    ]);
    expect(lu).toEqual([
      { role: "user", content: "Combien coûte le visa ?" },
      { role: "assistant", content: "75 EUR.", sources: [{ titre: "Frais de visa", url: "https://vfs.test/frais" }], prudent: true, verifieLe: "2026-11-15" },
      { role: "assistant", content: "Non.", alerte: true },
    ]);
    expect(nettoyerHistorique({})).toEqual([]);
  });

  it("ne garde que les derniers messages", () => {
    const beaucoup = Array.from({ length: MESSAGES_GARDES + 10 }, (_, i) => ({ role: "user", content: `question ${i}` }));
    const lu = nettoyerHistorique(beaucoup);
    expect(lu).toHaveLength(MESSAGES_GARDES);
    expect(lu.at(-1)?.content).toBe(`question ${MESSAGES_GARDES + 9}`);
  });

  it("n'envoie au relais que les six derniers messages, sans les sources", () => {
    const messages = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? ("assistant" as const) : ("user" as const), content: `m${i}`, sources: [{ titre: "s", url: "https://s.test" }] }));
    const envoi = pourRelais(messages);
    expect(envoi).toHaveLength(6);
    expect(envoi[0]).toEqual({ role: "assistant", content: "m3" });
    expect(Object.keys(envoi[5])).toEqual(["role", "content"]);
  });
});
