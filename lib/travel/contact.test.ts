import { describe, expect, it } from "vitest";
import { INDICATIFS, NUMERO_INTERNATIONAL, contactComplet, decouperNumero, nomPropre, nomValide, numeroLisible, numeroWhatsApp } from "./contact";

describe("nom", () => {
  it("retire les espaces en trop", () => {
    expect(nomPropre("  Awa   Ngono ")).toBe("Awa Ngono");
  });
  it("demande deux caractères au moins, dont une lettre", () => {
    expect(nomValide("Awa")).toBe(true);
    expect(nomValide("Jo")).toBe(true);
    expect(nomValide("A")).toBe(false);
    expect(nomValide("  ")).toBe(false);
    expect(nomValide("12")).toBe(false);
  });
});

describe("numéro WhatsApp", () => {
  it("ajoute l'indicatif du pays choisi", () => {
    expect(numeroWhatsApp("CM", "6 77 12 34 56")).toEqual({ numero: "+237677123456", erreur: null });
    expect(numeroWhatsApp("SN", "77 123 45 67")).toEqual({ numero: "+221771234567", erreur: null });
  });
  it("ne compte pas deux fois un indicatif retapé devant le numéro", () => {
    expect(numeroWhatsApp("CM", "237 677 12 34 56").numero).toBe("+237677123456");
  });
  it("retire le zéro du début quand il ne fait pas partie du numéro", () => {
    expect(numeroWhatsApp("FR", "06 12 34 56 78").numero).toBe("+33612345678");
    expect(numeroWhatsApp("GA", "074 12 34 56").numero).toBe("+24174123456");
  });
  it("garde le zéro du début quand il fait partie du numéro", () => {
    expect(numeroWhatsApp("CI", "07 12 34 56 78").numero).toBe("+2250712345678");
    expect(numeroWhatsApp("CG", "06 123 45 67").numero).toBe("+242061234567");
    expect(numeroWhatsApp("BJ", "01 97 12 34 56").numero).toBe("+2290197123456");
  });
  it("complète un ancien numéro béninois à 8 chiffres", () => {
    expect(numeroWhatsApp("BJ", "97 12 34 56").numero).toBe("+2290197123456");
  });
  it("prend tel quel un numéro tapé avec + ou 00, même pour un pays absent de la liste", () => {
    expect(numeroWhatsApp("CM", "+1 514 555 01 23").numero).toBe("+15145550123");
    expect(numeroWhatsApp("CM", "0033 6 12 34 56 78").numero).toBe("+33612345678");
    expect(numeroWhatsApp("CM", "+971 50 123 4567").numero).toBe("+971501234567");
  });
  it("explique ce qui manque", () => {
    expect(numeroWhatsApp("CM", "").erreur).toMatch(/Indiquez votre numéro/);
    expect(numeroWhatsApp("CM", "677 12 34").erreur).toMatch(/compte 9 chiffres/);
    expect(numeroWhatsApp("CM", "677 12 34 56 78").erreur).toMatch(/compte 9 chiffres/);
    expect(numeroWhatsApp("CM", "mon numéro").erreur).toMatch(/que des chiffres/);
    expect(numeroWhatsApp("CM", "+23").erreur).toMatch(/pas complet/);
  });
  it("rend toujours un numéro que la base accepte", () => {
    for (const p of INDICATIFS) {
      const local = (p.zeroGarde ? "0" : "6") + "1".repeat((p.longueur ?? 9) - 1);
      const lu = numeroWhatsApp(p.code, local);
      expect(lu.numero, p.code).toMatch(NUMERO_INTERNATIONAL);
    }
  });
});

describe("numéro déjà connu", () => {
  it("retrouve le pays et le numéro local", () => {
    expect(decouperNumero("+237677123456")).toEqual({ code: "CM", local: "677123456" });
    expect(decouperNumero("237690118754")).toEqual({ code: "CM", local: "690118754" });
    expect(decouperNumero("+2250712345678")).toEqual({ code: "CI", local: "0712345678" });
    expect(decouperNumero("+242061234567")).toEqual({ code: "CG", local: "061234567" });
    expect(decouperNumero("+33612345678")).toEqual({ code: "FR", local: "612345678" });
  });
  it("laisse un numéro sans indicatif dans le pays par défaut", () => {
    expect(decouperNumero("677123456", "CM")).toEqual({ code: "CM", local: "677123456" });
    expect(decouperNumero("", "SN")).toEqual({ code: "SN", local: "" });
    expect(decouperNumero(null)).toEqual({ code: "CM", local: "" });
  });
  it("découpe puis recompose sans rien perdre", () => {
    for (const numero of ["+237677123456", "+2250712345678", "+242061234567", "+2290197123456", "+33612345678", "+15145550123"]) {
      const { code, local } = decouperNumero(numero);
      expect(numeroWhatsApp(code, local).numero).toBe(numero);
    }
  });
});

describe("fiche complète", () => {
  it("demande un nom et un numéro au format international", () => {
    expect(contactComplet("Awa Ngono", "+237677123456")).toBe(true);
    expect(contactComplet("", "+237677123456")).toBe(false);
    expect(contactComplet("Awa", "")).toBe(false);
    expect(contactComplet("Awa", "677123456")).toBe(false);
    expect(contactComplet("frank", "237690118754")).toBe(false);
    expect(contactComplet(null, undefined)).toBe(false);
  });
  it("écrit le numéro pour être relu", () => {
    expect(numeroLisible("+237677123456")).toBe("+237 6 77 12 34 56");
    expect(numeroLisible("+33612345678")).toBe("+33 6 12 34 56 78");
    expect(numeroLisible("")).toBe("");
  });
});
