import { describe, expect, it } from "vitest";
import { composerMessagePaiement, messagesPaiement, MESSAGES_PAIEMENT_DEFAUT, nomOperateur, numeroPourEcrire, type PaiementLigne } from "./paiements-admin";

const ligne = (morceau: Partial<PaiementLigne>): PaiementLigne => ({
  id: "1", user_id: "u", nom: "jean-paul MBARGA", email: "a@b.c", telephone_paiement: "690118754", telephone: "", telephone_compte: "",
  pays_depart: "CM", destination: "CA", projet: null, formule_code: "complet", formule: "Complet", niveau: 2, jours: 30, montant_fcfa: 5000,
  operateur: "orange-money-cm", transaction_id: null, etat: "echoue", motif: "", paye_ensuite: false, cree_le: "2026-11-20T10:00:00Z",
  maj_le: "2026-11-20T10:00:00Z", derniere_relance: null, ...morceau,
});

describe("paiements de l'admin", () => {
  it("écrit le message au prénom, avec la formule et le montant", () => {
    const m = composerMessagePaiement(MESSAGES_PAIEMENT_DEFAUT.relance, ligne({}));
    expect(m).toContain("Bonjour Jean-Paul,");
    expect(m).toContain("5 000 FCFA");
    expect(m).toContain("formule Complet");
    expect(m).toContain("https://travel.smartbookcm.com/abonnement");
  });

  it("prend le message réglé dans la base quand il existe", () => {
    const m = messagesPaiement([{ cle: "relance_paiement_echoue", valeur: "Salut {prenom}, on réessaie ?", note: "" }]);
    expect(m.relance).toBe("Salut {prenom}, on réessaie ?");
    expect(m.merci).toBe(MESSAGES_PAIEMENT_DEFAUT.merci);
  });

  it("nomme les moyens de paiement", () => {
    expect(nomOperateur("orange-money-cm")).toBe("Orange Money");
    expect(nomOperateur("mtn")).toBe("MTN MoMo");
    expect(nomOperateur("carte")).toBe("Carte bancaire");
    expect(nomOperateur("")).toBe("");
  });

  it("écrit au numéro qui a payé quand le profil n'en a pas", () => {
    expect(numeroPourEcrire(ligne({})).wa).toBe("237690118754");
  });
});
