import { describe, expect, it } from "vitest";
import { aRelancer, aujourdhuiIso, messageRelance, cleEnOctets, joursDepuis, nomStatut, PAYS_AVEC_FORMATIONS, PAYS_AVEC_OFFRES, prochainGeste, SOURCES } from "./emploi";

const AUJOURDHUI = new Date(2026, 10, 16, 15, 30);

describe("suivi des candidatures", () => {
  it("compte les jours entiers, sans se laisser tromper par l'heure", () => {
    expect(joursDepuis("2026-11-16", AUJOURDHUI)).toBe(0);
    expect(joursDepuis("2026-11-06", AUJOURDHUI)).toBe(10);
    expect(joursDepuis(null, AUJOURDHUI)).toBeNull();
    expect(joursDepuis("06/11/2026", AUJOURDHUI)).toBeNull();
    expect(aujourdhuiIso(AUJOURDHUI)).toBe("2026-11-16");
  });

  it("dit quoi faire maintenant : envoyer, relancer après dix jours, puis passer à autre chose", () => {
    expect(prochainGeste({ statut: "a_envoyer", envoyeeLe: null, relanceLe: null }, AUJOURDHUI)).toMatch(/À envoyer/);
    expect(prochainGeste({ statut: "envoyee", envoyeeLe: "2026-11-10", relanceLe: null }, AUJOURDHUI)).toBe("");
    expect(prochainGeste({ statut: "envoyee", envoyeeLe: "2026-11-04", relanceLe: null }, AUJOURDHUI)).toMatch(/Sans réponse depuis 12 jours/);
    expect(prochainGeste({ statut: "relancee", envoyeeLe: "2026-10-01", relanceLe: "2026-11-10" }, AUJOURDHUI)).toBe("");
    expect(prochainGeste({ statut: "relancee", envoyeeLe: "2026-10-01", relanceLe: "2026-10-20" }, AUJOURDHUI)).toMatch(/passez à d'autres offres/);
    expect(prochainGeste({ statut: "entretien", envoyeeLe: null, relanceLe: null }, AUJOURDHUI)).toMatch(/voix haute/);
    expect(prochainGeste({ statut: "refusee", envoyeeLe: null, relanceLe: null }, AUJOURDHUI)).toBe("");
    expect(nomStatut("relancee")).toBe("Relancée");
  });

  it("propose la relance 7 jours après l'envoi, avec un message prêt", () => {
    expect(aRelancer({ statut: "envoyee", envoyeeLe: "2026-11-09" }, AUJOURDHUI)).toBe(true);
    expect(aRelancer({ statut: "envoyee", envoyeeLe: "2026-11-10" }, AUJOURDHUI)).toBe(false);
    expect(aRelancer({ statut: "relancee", envoyeeLe: "2026-11-01" }, AUJOURDHUI)).toBe(false);
    const m = messageRelance({ titre: "Comptable", employeur: "SCB Cameroun", envoyeeLe: "2026-11-09" }, "Aline Ngono");
    expect(m.objet).toBe("Suivi de ma candidature : Comptable");
    expect(m.texte).toContain("poste de Comptable chez SCB Cameroun, envoyée le 09/11/2026");
    expect(m.texte.trim().endsWith("Aline Ngono")).toBe(true);
  });
});

describe("sources et notifications", () => {
  it("nomme chaque source branchée", () => {
    for (const source of ["arbeitsagentur", "arbeitnow", "eures", "workforce-australia", "guichet-emplois"]) expect(SOURCES[source]).toBeTruthy();
    expect(PAYS_AVEC_OFFRES).toContain("LU");
    expect(PAYS_AVEC_OFFRES).toContain("GB");
    expect(PAYS_AVEC_FORMATIONS).toEqual(["DE"]);
  });

  it("met la clé publique au format attendu par le navigateur", () => {
    const octets = cleEnOctets("BP_-AQID");
    expect(Array.from(octets)).toEqual([4, 255, 254, 1, 2, 3]);
  });
});
