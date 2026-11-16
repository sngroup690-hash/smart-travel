import { describe, expect, it } from "vitest";
import {
  composerRelance,
  dateCourte,
  destinationDansPhrase,
  detailAcces,
  enErreur,
  entier,
  ENTETES_CLIENTS,
  fcfa,
  filtresFormules,
  genreChamp,
  groupeReglage,
  ilYA,
  joursAvant,
  lienWhatsApp,
  ligneCsvClient,
  meilleurNumero,
  messageAdmin,
  modelesRelance,
  numeroWhatsApp,
  porteUnChiffre,
  prenom,
  RELANCES_DEFAUT,
  relancePour,
  titreColonneFormule,
  titreReglage,
  versCsv,
  type ClientLigne,
} from "./admin";

const MAINTENANT = new Date("2026-11-16T10:00:00Z");

const CLIENT: ClientLigne = {
  id: "u1",
  nom: "aline NGONO",
  email: "aline@exemple.test",
  telephone: "6 99 00 11 22",
  telephone_compte: "",
  pays_depart: "CM",
  ville_depart: "Douala",
  destination: "CA",
  projet: "ETUDES",
  acces: "ESSAI",
  essai_fin: "2026-11-19T09:00:00Z",
  abonnement_fin: null,
  formule: null,
  niveau: null,
  cree_le: "2026-11-12T09:00:00Z",
  etapes_faites: 2,
  etapes_total: 8,
  derniere_relance: null,
};

describe("numéro WhatsApp", () => {
  it("ajoute l'indicatif du pays de départ à un numéro local", () => {
    expect(numeroWhatsApp("6 99 00 11 22", "CM")).toBe("237699001122");
    expect(numeroWhatsApp("699-00-11-22", "CM")).toBe("237699001122");
    expect(numeroWhatsApp("77 123 45 67", "SN")).toBe("221771234567");
  });

  it("garde un numéro déjà écrit avec l'indicatif", () => {
    expect(numeroWhatsApp("+237 699 00 11 22", "CM")).toBe("237699001122");
    expect(numeroWhatsApp("00237699001122", "CM")).toBe("237699001122");
    expect(numeroWhatsApp("237699001122", "CM")).toBe("237699001122");
    // Une personne partie du Cameroun qui donne un numéro français
    expect(numeroWhatsApp("+33 6 12 34 56 78", "CM")).toBe("33612345678");
  });

  it("garde le zéro du début quand il fait partie du numéro, le retire quand il ne se compose pas depuis l'étranger", () => {
    expect(numeroWhatsApp("07 08 09 10 11", "CI")).toBe("2250708091011");
    expect(numeroWhatsApp("081 234 5678", "CD")).toBe("243812345678");
    expect(numeroWhatsApp("074 12 34 56", "GA")).toBe("24174123456");
  });

  it("ne prend pas un numéro local qui commence comme l'indicatif pour un numéro international", () => {
    expect(numeroWhatsApp("22 81 23 45", "TG")).toBe("22822812345");
  });

  it("rend null pour un numéro vide ou trop court", () => {
    expect(numeroWhatsApp("", "CM")).toBeNull();
    expect(numeroWhatsApp(null, "CM")).toBeNull();
    expect(numeroWhatsApp("aucun", "CM")).toBeNull();
    expect(numeroWhatsApp("12345", "CM")).toBeNull();
    expect(numeroWhatsApp("699001122", "ZZ")).toBeNull();
  });

  it("choisit le numéro du profil, sinon celui du compte", () => {
    expect(meilleurNumero({ telephone: " 699 ", telephone_compte: "677" })).toEqual({ numero: "699", source: "profil" });
    expect(meilleurNumero({ telephone: "", telephone_compte: "677" })).toEqual({ numero: "677", source: "compte" });
    expect(meilleurNumero({ telephone: "", telephone_compte: "" })).toEqual({ numero: "", source: null });
  });

  it("fabrique le lien wa.me avec le message", () => {
    expect(lienWhatsApp("237699001122", "Bonjour Aline, ça va ?")).toBe("https://wa.me/237699001122?text=Bonjour%20Aline%2C%20%C3%A7a%20va%20%3F");
    expect(lienWhatsApp("+237 699", "")).toBe("https://wa.me/237699");
  });
});

describe("message de relance", () => {
  it("tire le prénom du nom", () => {
    expect(prenom("aline NGONO")).toBe("Aline");
    expect(prenom("  jean-pierre  mbarga")).toBe("Jean-Pierre");
    expect(prenom("")).toBe("");
    expect(prenom("aline@exemple.test")).toBe("");
  });

  it("remplace le prénom, la destination, le projet et les jours", () => {
    const m = composerRelance("Bonjour {prenom}, projet {projet} pour {destination}, reste {jours}.", { nom: "aline NGONO", destination: "CA", projet: "ETUDES", joursRestants: 3 });
    expect(m).toBe("Bonjour Aline, projet études pour le Canada, reste 3 jours.");
    expect(composerRelance("{jours}", { nom: "", destination: "DE", projet: "TRAVAIL", joursRestants: 1 })).toBe("1 jour");
    expect(composerRelance("{jours}", { nom: "", destination: "DE", projet: "TRAVAIL", joursRestants: 0 })).toBe("quelques heures");
  });

  it("reste correct quand le nom manque", () => {
    expect(composerRelance("Bonjour {prenom}, c'est Frank.", { nom: "", destination: "FR", projet: "ETUDES", joursRestants: 2 })).toBe("Bonjour, c'est Frank.");
  });

  it("écrit le pays avec son article", () => {
    expect(destinationDansPhrase("DE")).toBe("l'Allemagne");
    expect(destinationDansPhrase("GB")).toBe("le Royaume-Uni");
    expect(destinationDansPhrase("XX")).toBe("XX");
    expect(destinationDansPhrase(null)).toBe("votre destination");
  });

  it("prend le message réglé dans la base, sinon celui par défaut", () => {
    const modeles = modelesRelance([
      { cle: "relance_essai", valeur: "Bonjour {prenom}, encore {jours}.", note: "" },
      { cle: "relance_expire", valeur: "", note: "" },
      { cle: "relance_abonne", valeur: 12, note: "" },
    ]);
    expect(modeles.ESSAI).toBe("Bonjour {prenom}, encore {jours}.");
    expect(modeles.EXPIRE).toBe(RELANCES_DEFAUT.EXPIRE);
    expect(modeles.ACTIF).toBe(RELANCES_DEFAUT.ACTIF);
    expect(relancePour(CLIENT, modeles, MAINTENANT)).toBe("Bonjour Aline, encore 3 jours.");
  });

  it("les messages par défaut vouvoient, sans point d'exclamation ni émoji", () => {
    const exclamationOuEmoji = new RegExp("!|\\p{Extended_Pictographic}", "u");
    for (const m of Object.values(RELANCES_DEFAUT)) {
      expect(m).toMatch(/vous|votre/i);
      expect(m).not.toMatch(exclamationOuEmoji);
      expect(m).not.toMatch(/\btu\b|\bton\b|\bta\b/i);
    }
  });
});

describe("export des clients", () => {
  it("écrit un fichier lisible par Excel en français", () => {
    const csv = versCsv(["Nom", "Note"], [["Aline", 'dit "bonjour"; puis part'], ["Brice", null]]);
    expect(csv.startsWith("﻿Nom;Note\r\n")).toBe(true);
    expect(csv).toContain('Aline;"dit ""bonjour""; puis part"\r\n');
    expect(csv.endsWith("Brice;\r\n")).toBe(true);
  });

  it("désarme une case qui serait lue comme une formule, mais laisse un numéro tel quel", () => {
    const csv = versCsv(["a"], [["=1+1"], ["@SOMME(A1)"], ["+237 699 00 11 22"], ["-5"], [true]]);
    const lignes = csv.replace("﻿", "").trim().split("\r\n");
    expect(lignes).toEqual(["a", "'=1+1", "'@SOMME(A1)", "+237 699 00 11 22", "-5", "oui"]);
  });

  it("donne une ligne par personne, avec son lien WhatsApp", () => {
    const ligne = ligneCsvClient(CLIENT);
    expect(ligne).toHaveLength(ENTETES_CLIENTS.length);
    expect(ligne.slice(0, 9)).toEqual(["aline NGONO", "aline@exemple.test", "6 99 00 11 22", "https://wa.me/237699001122", "Cameroun", "Douala", "Canada", "Études", "Essai en cours"]);
    expect(ligneCsvClient({ ...CLIENT, telephone: "" })[3]).toBe("");
  });
});

describe("dates, montants et libellés", () => {
  it("écrit les dates et les durées en français", () => {
    expect(dateCourte("2026-11-07")).toBe("07/11/2026");
    expect(dateCourte(null)).toBe("");
    expect(dateCourte("pas une date")).toBe("");
    expect(joursAvant("2026-11-19T09:00:00Z", MAINTENANT)).toBe(3);
    expect(joursAvant("2026-11-10T09:00:00Z", MAINTENANT)).toBe(0);
    expect(ilYA("2026-11-16T08:00:00Z", MAINTENANT)).toBe("aujourd'hui");
    expect(ilYA("2026-11-15T08:00:00Z", MAINTENANT)).toBe("hier");
    expect(ilYA("2026-11-10T08:00:00Z", MAINTENANT)).toBe("il y a 6 jours");
  });

  it("écrit les montants en francs CFA", () => {
    expect(entier(1500)).toBe("1 500");
    expect(entier(1234567)).toBe("1 234 567");
    expect(entier(null)).toBe("0");
    expect(entier(-2500)).toBe("-2 500");
    expect(fcfa(1000)).toBe("1 000 FCFA");
  });

  it("résume l'accès d'une personne", () => {
    expect(detailAcces(CLIENT, MAINTENANT)).toBe("3 jours restants");
    expect(detailAcces({ acces: "ESSAI", essai_fin: "2026-11-16T20:00:00Z", abonnement_fin: null }, MAINTENANT)).toBe("dernier jour");
    expect(detailAcces({ acces: "ACTIF", essai_fin: null, abonnement_fin: "2026-12-16T09:00:00Z" }, MAINTENANT)).toBe("jusqu'au 16/12/2026");
    expect(detailAcces({ acces: "ACTIF", essai_fin: null, abonnement_fin: "2026-12-16T09:00:00Z", formule: "Complet" }, MAINTENANT)).toBe("Complet · jusqu'au 16/12/2026");
    expect(detailAcces({ acces: "EXPIRE", essai_fin: "2026-11-10T09:00:00Z", abonnement_fin: null }, MAINTENANT)).toBe("depuis le 10/11/2026");
  });

  it("donne un titre lisible à chaque réglage, même inconnu", () => {
    expect(titreReglage("jours_essai")).toBe("Durée de l'essai gratuit (jours)");
    expect(titreReglage("nouveau_reglage_ajoute")).toBe("Nouveau reglage ajoute");
    expect(groupeReglage("relance_essai")).toBe("Messages de relance WhatsApp");
    expect(groupeReglage("emploi_avis_heures")).toBe("Emploi");
    expect(groupeReglage("autre_chose")).toBe("Autres réglages");
    expect(titreColonneFormule("prix_fcfa")).toBe("Prix en FCFA");
    expect(titreColonneFormule("colonne_nouvelle")).toBe("Colonne nouvelle");
    expect(filtresFormules([{ code: "a", nom: "Départ", niveau: 1 }, { code: "b", nom: "Tout compris", niveau: 2 }])).toEqual([
      { valeur: "ESSENTIEL", nom: "Abonné Départ" },
      { valeur: "COMPLET", nom: "Abonné Tout compris" },
    ]);
    expect(filtresFormules(null)[1].nom).toBe("Abonné Complet");
  });

  it("choisit la bonne case pour chaque valeur", () => {
    expect(genreChamp("7.50", "numeric")).toBe("nombre");
    expect(genreChamp(null, "integer")).toBe("nombre");
    expect(genreChamp(true, "boolean")).toBe("ouinon");
    expect(genreChamp("x", "text")).toBe("texte");
    expect(genreChamp(15)).toBe("nombre");
    expect(genreChamp({ a: 1 })).toBe("autre");
  });
});

describe("erreurs de la base", () => {
  it("rend tel quel un refus écrit en clair par la base", () => {
    const refus = "La base refuse cette phrase : elle contient un chiffre. Les conseils tirés des livres ne portent aucun chiffre (ni montant, ni délai, ni date). Écrivez-la sans chiffre.";
    expect(messageAdmin({ message: refus, code: "23514" })).toBe(refus);
    expect(messageAdmin({ message: "Valeur refusée : ce réglage attend un nombre.", code: "22023" })).toBe("Valeur refusée : ce réglage attend un nombre.");
  });

  it("traduit les autres erreurs", () => {
    expect(messageAdmin({ message: "permission denied for function tv_admin_vue", code: "42501" })).toBe("Réservé aux administrateurs.");
    expect(messageAdmin(new Error("Failed to fetch"))).toBe("Pas de connexion. Vérifiez votre réseau puis réessayez.");
    expect(messageAdmin({ message: 'column "x" does not exist' })).toBe('La base a répondu : column "x" does not exist');
    expect(messageAdmin(null)).toBe("Une erreur est survenue. Réessayez.");
  });

  it("reconnaît un bloc de chiffres en erreur et une phrase avec un chiffre", () => {
    expect(enErreur({ erreur: "colonne absente" })).toBe(true);
    expect(enErreur({ total: 3 })).toBe(false);
    expect(enErreur(undefined)).toBe(false);
    expect(porteUnChiffre("Prévoyez 3 mois.")).toBe(true);
    expect(porteUnChiffre("Prévoyez trois mois.")).toBe(false);
  });
});
