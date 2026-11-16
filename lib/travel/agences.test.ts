import { describe, expect, it } from "vitest";
import { agencesPour, commissionDe, ecrireTaux, fcfa, lienCarte, lireDemande, lireMonEspace, messageAgences, messageInvitation, messageVersAgence, telephoneInternational, type AgencePublique } from "./agences";

describe("commission d'un billet", () => {
  it("suit le même calcul que la base : prix × taux + fixe × passagers", () => {
    expect(commissionDe(850000, 3, 0, 2)).toBe(25500);
    expect(commissionDe(400000, 2.5, 1000, 2)).toBe(12000);
    expect(commissionDe(333333, 3, 0, 1)).toBe(10000);
    expect(commissionDe(500000, 0, 5000, 3)).toBe(15000);
  });
  it("écrit le taux en une phrase", () => {
    expect(ecrireTaux(3, 0)).toBe("3 % du prix du billet");
    expect(ecrireTaux(2.5, 2000)).toBe("2,5 % du prix du billet + 2 000 FCFA par passager");
    expect(ecrireTaux(0, 0)).toBe("aucune commission");
    expect(fcfa(1250000)).toBe("1 250 000 FCFA");
  });
});

describe("numéro WhatsApp", () => {
  it("ajoute l'indicatif du pays", () => {
    expect(telephoneInternational("677 12 34 56", "CM")).toBe("+237677123456");
    expect(telephoneInternational("+225 07 07 07 07 07", "CI")).toBe("+2250707070707");
    expect(telephoneInternational("12", "CM")).toBeNull();
  });
});

describe("choix de l'agence", () => {
  const a = (id: string, pays: string, ville: string, destinations: string[] = []): AgencePublique => ({ id, nom: id, pays, ville, quartier: "", iata: false, compagnies: "", destinations, reduction: 0 });
  it("met d'abord la même ville, puis le même pays, puis la destination desservie", () => {
    const tri = agencesPour([a("Abidjan", "CI", "Abidjan"), a("Yaoundé", "CM", "Yaoundé", ["FR"]), a("Douala", "CM", "Douala"), a("Douala-JP", "CM", "Douala", ["JP"])], "CM", "Douala", "CA");
    expect(tri.map((x) => x.id)).toEqual(["Douala", "Douala-JP", "Yaoundé", "Abidjan"]);
  });
});

describe("lecture de la base", () => {
  it("lit une demande et l'espace d'une agence sans planter sur des champs manquants", () => {
    const d = lireDemande({ id: "1", reference: "ST-ABC234", statut: "billet_emis", prix_fcfa: 850000, commission_fcfa: 25500, passagers: 2 });
    expect(d?.statut).toBe("billet_emis");
    expect(d?.commission).toBe(25500);
    expect(lireDemande({ id: "1" })).toBeNull();
    const e = lireMonEspace({ email: "a@b.cd", agence: null, demandes: [{ id: "2", reference: "ST-XYZ234", statut: "bizarre" }], totaux: { billets: 1 } });
    expect(e.agence).toBeNull();
    expect(e.demandes[0]?.statut).toBe("nouvelle");
    expect(e.totaux.billets).toBe(1);
  });
  it("garde les messages français de la base et cache les messages techniques", () => {
    expect(messageAgences({ message: "Écrivez votre nom." })).toBe("Écrivez votre nom.");
    expect(messageAgences({ message: "permission denied for function tv_agence_inscrire" })).toBe("Connectez-vous pour continuer.");
    expect(messageAgences(new Error("Failed to fetch"))).toBe("Connexion impossible. Vérifiez votre réseau, puis réessayez.");
  });
});

describe("message au voyageur et à l'agence", () => {
  it("porte la référence Smart TRAVEL", () => {
    const m = messageVersAgence("ST-ABC234", { nom: "Awa", departVille: "Douala", destination: "CA", villeArrivee: "Montréal", dateDepart: "2026-12-20", dateRetour: null, passagers: 2 });
    expect(m).toContain("ST-ABC234");
    expect(m).toContain("Douala → Montréal, Canada");
    expect(m).toContain("aller simple");
  });
});

describe("réduction et annuaire (16/11, 18 h 30)", () => {
  it("rappelle la réduction Smart TRAVEL dans le message à l'agence", () => {
    const m = messageVersAgence("ST-ABC234", { nom: "Awa", departVille: "Douala", destination: "FR", passagers: 1, reduction: 2.5 });
    expect(m).toContain("Réduction Smart TRAVEL : 2,5 % sur le prix du billet.");
    expect(messageVersAgence("ST-ABC234", { nom: "Awa", departVille: "Douala", destination: "FR", passagers: 1 })).not.toContain("Réduction");
  });
  it("invite une agence de l'annuaire avec la politique : réduction pour nos voyageurs et commission", () => {
    const m = messageInvitation("Essai Voyages", { commissionPourcent: 3, commissionFixe: 0 });
    expect(m).toContain("nous vendons vos billets à nos voyageurs, avec une réduction");
    expect(m).toContain("3 % du prix du billet");
    expect(m).toContain("https://travel.smartbookcm.com/agences");
  });
  it("lien de carte sans clé, avec le nom, l'adresse et le pays", () => {
    expect(lienCarte({ nom: "Essai Voyages", adresse: "Akwa", ville: "Douala", pays: "CM" })).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Essai Voyages, Akwa, Douala, Cameroun")}`,
    );
  });
});
