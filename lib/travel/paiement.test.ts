import { describe, expect, it } from "vitest";
import {
  PAYS_PAIEMENT,
  REGLAGES_DEFAUT,
  SUIVI_PAIEMENT_MS,
  droits,
  duree,
  fcfa,
  numeroLocal,
  operateurDuNumero,
  paiementEnAttente,
  paysDuNumero,
  paysPaiement,
  phraseSituation,
  trouverMoyen,
  versAbonnement,
  versOffre,
  type Formule,
  type Moyen,
} from "./paiement";

const OFFRE = {
  formules: [
    { code: "essentiel", nom: "Essentiel", prix_fcfa: 1000, jours: 30, niveau: 1, description: "Le dossier." },
    { code: "complet", nom: "Complet", prix_fcfa: 1500, jours: 30, niveau: 2, description: "Tout." },
  ],
  reglages: { jours_essai: 7, etapes_gratuites: 2, conseiller_jour: 15, conseiller_jour_expire: 2, emploi_offres_expire: 3, langues_entrainement_jour: 10, langues_examens_expire: 0 },
};
const FORMULES: Formule[] = versOffre(OFFRE).formules;

describe("offre lue dans la base", () => {
  it("garde les deux formules, avec le prix en FCFA et le niveau", () => {
    const o = versOffre(OFFRE);
    expect(o.formules.map((f) => [f.code, f.prixFcfa, f.jours, f.niveau])).toEqual([
      ["essentiel", 1000, 30, 1],
      ["complet", 1500, 30, 2],
    ]);
    expect(o.reglages).toEqual(REGLAGES_DEFAUT);
  });
  it("écarte une formule sans prix, sans durée ou au code étrange", () => {
    const o = versOffre({ formules: [{ code: "x", nom: "X", prix_fcfa: 100, jours: 30 }, { code: "gratuit", nom: "Gratuit", prix_fcfa: 0, jours: 30 }, { code: "sans-duree", nom: "S", prix_fcfa: 500 }, null] });
    expect(o.formules).toEqual([]);
  });
  it("tient debout quand la base ne répond rien d'utilisable", () => {
    expect(versOffre(null)).toEqual({ formules: [], reglages: REGLAGES_DEFAUT });
    expect(versOffre({ formules: "non", reglages: { conseiller_jour: "abc", etapes_gratuites: -4 } }).reglages).toEqual(REGLAGES_DEFAUT);
  });
  it("suit un prix changé dans la base sans toucher au code", () => {
    const o = versOffre({ ...OFFRE, formules: [{ ...OFFRE.formules[0], prix_fcfa: "1200" }] });
    expect(o.formules[0].prixFcfa).toBe(1200);
  });
});

describe("écriture des montants", () => {
  it("écrit le montant sans jamais le couper en deux lignes", () => {
    expect(fcfa(1000)).toBe("1 000 FCFA");
    expect(fcfa(1500)).toBe("1 500 FCFA");
    expect(fcfa(500)).toBe("500 FCFA");
  });
  it("dit « par mois » pour 30 jours", () => {
    expect(duree(30)).toBe("par mois");
    expect(duree(90)).toBe("pour 90 jours");
    expect(duree(365)).toBe("par an");
    expect(duree(182)).toBe("pour 6 mois");
  });
});

describe("ce que chaque niveau ouvre", () => {
  const d = droits(REGLAGES_DEFAUT);
  it("le gratuit reprend les nombres de la base", () => {
    const textes = d.gratuit.map((x) => x.texte).join(" | ");
    expect(textes).toContain("Les 2 premières étapes de la feuille de route");
    expect(textes).toContain("2 questions par jour");
    expect(textes).toContain("3 offres visibles");
    expect(textes).toContain("10 questions d'entraînement par jour");
  });
  it("les démarches locales : la liste seule en gratuit, le détail avec Essentiel", () => {
    expect(d.gratuit.map((x) => x.texte)).toContain("La liste des démarches dans votre ville, sans le détail");
    expect(d.gratuit.map((x) => x.texte).join(" ")).not.toMatch(/adresses, prix et pièces|avec la carte/);
    expect(d.essentiel.filter((x) => x.ouvert).map((x) => x.texte)).toContain("Les démarches dans votre ville : adresses, prix et pièces, avec la carte");
  });
  it("Essentiel ouvre toute la feuille de route et le conseiller, pas l'emploi ni les langues sans limite", () => {
    expect(d.essentiel.filter((x) => x.ouvert).map((x) => x.texte).join(" | ")).toMatch(/Toute la feuille de route.*15 questions par jour/);
    expect(d.essentiel.filter((x) => !x.ouvert).map((x) => x.texte).join(" ")).toMatch(/emploi.*CV.*langues/);
  });
  it("Complet ouvre tout, guides des destinations compris", () => {
    expect(d.complet.every((x) => x.ouvert)).toBe(true);
    expect(d.complet.map((x) => x.texte).join(" ")).toMatch(/Essentiel.*emploi.*CV.*examens blancs.*Tous les guides des destinations/);
    expect(d.essentiel.find((x) => !x.ouvert)?.texte).toMatch(/guides complets des destinations/);
  });
  it("accorde le singulier et suit un réglage mis à zéro", () => {
    const un = droits({ ...REGLAGES_DEFAUT, etapesGratuites: 1, conseillerJourExpire: 1, emploiOffresExpire: 0 });
    expect(un.gratuit.map((x) => x.texte)).toContain("La première étape de la feuille de route");
    expect(un.gratuit.map((x) => x.texte)).toContain("Le conseiller IA : 1 question par jour");
    expect(un.gratuit.find((x) => x.texte.startsWith("Emploi"))?.ouvert).toBe(false);
  });
});

describe("situation de la personne", () => {
  const maintenant = new Date("2026-11-16T10:00:00Z");
  it("lit la réponse de la base", () => {
    expect(versAbonnement({ acces: "ACTIF", complet: true, niveau: 2, essai_fin: "2026-11-20T00:00:00Z", expire_le: "2027-01-15T00:00:00Z", complet_le: "2026-12-16T00:00:00Z" })).toEqual({
      acces: "ACTIF",
      complet: true,
      niveau: 2,
      essaiFin: "2026-11-20T00:00:00Z",
      expireLe: "2027-01-15T00:00:00Z",
      completLe: "2026-12-16T00:00:00Z",
    });
    expect(versAbonnement(null)).toBeNull();
    expect(versAbonnement({ acces: "N'IMPORTE", niveau: 9 })?.acces).toBe("EXPIRE");
  });
  it("essai en cours : les jours restants, tout est ouvert", () => {
    const p = phraseSituation(versAbonnement({ acces: "ESSAI", complet: true, niveau: 0, essai_fin: "2026-11-19T10:00:00Z" }), FORMULES, maintenant);
    expect(p.ton).toBe("essai");
    expect(p.texte).toContain("3 jours restants");
  });
  it("Essentiel actif", () => {
    const p = phraseSituation(versAbonnement({ acces: "ACTIF", niveau: 1, expire_le: "2026-12-16T10:00:00Z" }), FORMULES, maintenant);
    expect(p).toEqual({ ton: "actif", texte: "Formule Essentiel active jusqu'au 16 décembre 2026." });
  });
  it("Essentiel payé pendant l'essai : l'essai garde tout ouvert jusqu'à sa fin", () => {
    const p = phraseSituation(versAbonnement({ acces: "ACTIF", complet: true, niveau: 1, essai_fin: "2026-11-19T10:00:00Z", expire_le: "2026-12-19T10:00:00Z" }), FORMULES, maintenant);
    expect(p.texte).toBe("Formule Essentiel active jusqu'au 19 décembre 2026. D'ici le 19 novembre 2026, votre essai garde tout ouvert.");
  });
  it("passage à Complet : Complet d'abord, puis les jours Essentiel déjà payés", () => {
    const p = phraseSituation(versAbonnement({ acces: "ACTIF", complet: true, niveau: 2, expire_le: "2027-01-05T10:00:00Z", complet_le: "2026-12-16T10:00:00Z" }), FORMULES, maintenant);
    expect(p.texte).toBe("Formule Complet active jusqu'au 16 décembre 2026. Ensuite, la formule Essentiel continue jusqu'au 5 janvier 2027.");
  });
  it("Complet seul : pas de phrase sur la suite", () => {
    const p = phraseSituation(versAbonnement({ acces: "ACTIF", complet: true, niveau: 2, expire_le: "2026-12-16T10:00:00Z", complet_le: "2026-12-16T10:00:00Z" }), FORMULES, maintenant);
    expect(p.texte).toBe("Formule Complet active jusqu'au 16 décembre 2026.");
  });
  it("essai terminé sans formule", () => {
    expect(phraseSituation(versAbonnement({ acces: "EXPIRE", niveau: 0, essai_fin: "2026-11-01T10:00:00Z" }), FORMULES, maintenant).ton).toBe("termine");
    expect(phraseSituation(null, FORMULES, maintenant).ton).toBe("termine");
  });
});

describe("opérateur reconnu d'après le numéro", () => {
  it("Cameroun : MTN et Orange", () => {
    expect(operateurDuNumero("CM", "677 12 34 56")).toBe("mtn");
    expect(operateurDuNumero("CM", "+237 6 90 11 87 54")).toBe("orange");
    expect(operateurDuNumero("CM", "655123456")).toBe("orange");
    expect(operateurDuNumero("CM", "650123456")).toBe("mtn");
  });
  it("autres pays", () => {
    expect(operateurDuNumero("CI", "07 12 34 56 78")).toBe("orange");
    expect(operateurDuNumero("SN", "77 123 45 67")).toBe("orange");
    expect(operateurDuNumero("GA", "074 12 34 56")).toBe("airtel");
    expect(operateurDuNumero("BJ", "97 12 34 56")).toBe("mtn");
  });
  it("rien tant que le numéro est trop court ou inconnu", () => {
    expect(operateurDuNumero("CM", "6")).toBeNull();
    expect(operateurDuNumero("CM", "299999999")).toBeNull();
    expect(operateurDuNumero("ZZ", "677123456")).toBeNull();
  });
  it("retire l'indicatif retapé devant le numéro", () => {
    expect(numeroLocal("CM", "237677123456")).toBe("677123456");
    expect(numeroLocal("CM", "677123456")).toBe("677123456");
  });
  it("reconnaît le pays d'un numéro tapé avec son indicatif", () => {
    expect(paysDuNumero("+225 07 12 34 56 78")).toBe("CI");
    expect(paysDuNumero("00221 77 123 45 67")).toBe("SN");
    expect(paysDuNumero("677 12 34 56")).toBeNull();
    expect(paysDuNumero("+33 6 12 34 56 78")).toBeNull();
  });
  it("retrouve le moyen de paiement dans la liste du relais, jamais la carte", () => {
    const moyens: Moyen[] = [
      { slug: "carte", code: null, nom: "Mobile Money (page sécurisée)", actif: true },
      { slug: "orange-money-cm", code: "OM", nom: "Orange Money", actif: true },
      { slug: "mtn", code: "MTN", nom: "MTN Mobile Money", actif: true },
    ];
    expect(trouverMoyen(moyens, "mtn")?.slug).toBe("mtn");
    expect(trouverMoyen(moyens, "orange")?.slug).toBe("orange-money-cm");
    expect(trouverMoyen(moyens, "nexttel")).toBeUndefined();
    expect(trouverMoyen(moyens, null)).toBeUndefined();
  });
  it("propose d'abord le pays de départ s'il sait payer en FCFA, sinon le Cameroun", () => {
    expect(paysPaiement("SN")).toBe("SN");
    expect(paysPaiement("CD")).toBe("CM");
    expect(paysPaiement(null)).toBe("CM");
    expect(PAYS_PAIEMENT.length).toBe(14);
  });
});

describe("paiement gardé dans le téléphone", () => {
  const ref = "11111111-2222-3333-4444-555555555555";
  const depuis = 1_800_000_000_000;
  it("est repris pendant 15 minutes", () => {
    const brut = JSON.stringify({ ref, jeton: "abc", depuis, lien: "https://paiement.example/x", compte: "awa@test.local", montant: 1500, formule: "complet" });
    expect(paiementEnAttente(brut, depuis + 60_000)).toEqual({ ref, jeton: "abc", depuis, lien: "https://paiement.example/x", compte: "awa@test.local", montant: 1500, formule: "complet" });
    expect(paiementEnAttente(brut, depuis + SUIVI_PAIEMENT_MS)).toBeNull();
    expect(paiementEnAttente(brut, depuis - 1)).toBeNull();
  });
  it("écarte ce qui est abîmé, et un lien qui n'est pas une adresse sécurisée", () => {
    expect(paiementEnAttente(null)).toBeNull();
    expect(paiementEnAttente("{")).toBeNull();
    expect(paiementEnAttente(JSON.stringify({ ref: "pas-une-reference", jeton: "abc", depuis }), depuis)).toBeNull();
    expect(paiementEnAttente(JSON.stringify({ ref, jeton: "", depuis }), depuis)).toBeNull();
    expect(paiementEnAttente(JSON.stringify({ ref, jeton: "abc", depuis, lien: "javascript:alert(1)" }), depuis)?.lien).toBeNull();
  });
});
