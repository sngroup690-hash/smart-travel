import { describe, expect, it } from "vitest";
import { contactSuffisant } from "./contact";
import { EMAIL_VALIDE, nomAccepte, nomSaisi } from "./entree";
import { cleAnnonce, joursAvant } from "./tunnel";

describe("tunnel d'entrée (16/11/2026)", () => {
  it("le nom suffit, le numéro WhatsApp est facultatif mais vérifié s'il est donné", () => {
    expect(contactSuffisant("Awa Diallo", "")).toBe(true);
    expect(contactSuffisant("Awa Diallo", null)).toBe(true);
    expect(contactSuffisant("Awa Diallo", "+237677123456")).toBe(true);
    expect(contactSuffisant("Awa Diallo", "677123456")).toBe(false);
    expect(contactSuffisant("", "+237677123456")).toBe(false);
  });

  it("nom et e-mail du formulaire", () => {
    expect(nomSaisi("  Jean   Paul  ")).toBe("Jean Paul");
    expect(nomAccepte("J")).toBe(false);
    expect(nomAccepte("Jo")).toBe(true);
    expect(nomAccepte("12")).toBe(false);
    expect(nomAccepte("Éloïse")).toBe(true);
    expect(EMAIL_VALIDE.test("awa@exemple.com")).toBe(true);
    expect(EMAIL_VALIDE.test("awa@exemple")).toBe(false);
    expect(EMAIL_VALIDE.test("awa exemple.com")).toBe(false);
  });

  it("jours restants de l'accès offert", () => {
    const maintenant = Date.parse("2026-11-16T12:00:00Z");
    expect(joursAvant("2026-11-23T12:00:00Z", maintenant)).toBe(7);
    expect(joursAvant("2026-11-16T13:00:00Z", maintenant)).toBe(1);
    expect(joursAvant("2026-11-16T11:00:00Z", maintenant)).toBe(0);
    expect(joursAvant(null, maintenant)).toBe(0);
  });

  it("une clé d'annonce par compte", () => {
    expect(cleAnnonce("abc")).toBe("tv-annonce-essai:abc");
  });
});
