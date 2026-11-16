import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { adresseGuide, AU_PAYS, chapitres, codeDepuisAdresse, conseilsParLivre, DU_PAYS, dureeEnClair, estLienWhatsApp, numeroMasque, parcoursParDefaut, toutesLesArnaques, toutesLesSources, versGuide, versListe } from "./guide";
import { DESTINATIONS } from "./pays";

const RECHERCHE = join(process.cwd(), "recherche");
const lire = (f: string) => JSON.parse(readFileSync(join(RECHERCHE, f), "utf8"));
const MIGRATION = readFileSync(join(process.cwd(), "supabase", "migrations", "011_tv_guides.sql"), "utf8");

/** Ce que rend tv_guide, rebâti depuis les fichiers de recherche (la base est remplie avec ces mêmes fichiers). */
function guideDepuisRecherche(code: string, ouvert: boolean) {
  const r = lire(`${code}.json`);
  const savoir = (lire("SAVOIR.json").savoir as { type: string; destination: string; projets: string[]; texte: string; livre: string }[]).filter((s) => s.destination === code);
  const vol = (lire("LOCAL-CM.json").vols as Record<string, unknown>[]).find((v) => v.destination === code);
  const parcours = (r.parcours as Record<string, unknown>[]).map((p) => ({
    projet: p.projet,
    nomVisa: p.nom_visa,
    resume: p.resume,
    departExact: true,
    nbEtapes: (p.etapes as unknown[]).length,
    ...(ouvert
      ? {
          conditions: p.conditions,
          preuveFonds: p.preuve_fonds,
          fraisVisa: p.frais_visa,
          autresFrais: p.autres_frais,
          delai: p.delai_jours,
          testLangue: p.test_langue,
          motifsRefus: p.motifs_refus,
          conseils: p.conseils_terrain,
          arnaques: p.arnaques,
          sources: p.sources_officielles,
          verifieLe: r.verifie_le,
          etapes: p.etapes,
        }
      : {}),
  }));
  return {
    ouvert,
    telechargement: ouvert,
    groupe: { ouvert, existe: true, lien: ouvert ? "https://chat.whatsapp.com/AbCdEf123456GhIjKl7890" : null, reglage: null },
    parrainageSeuil: 50,
    acces: ouvert ? "ACTIF" : "EXPIRE",
    formule: { code: "complet", nom: "Complet", prix: 1500, jours: 30 },
    destination: { code, nom: r.nom, devise: r.devise, verifieLe: r.verifie_le },
    depart: "CM",
    maDestination: true,
    monProjet: "TRAVAIL",
    parcours,
    vol: vol ? { depuis: vol.depuis, min: vol.prix_aller_simple_min, max: vol.prix_aller_simple_max, devise: vol.devise, note: vol.note, source: vol.source, compagnies: vol.compagnies } : null,
    installation: ouvert ? r.installation : [],
    cv: ouvert ? r.cv : null,
    portails: ouvert ? r.portails_emploi : [],
    incertains: ouvert ? r.points_incertains : [],
    savoir: ouvert ? savoir : [],
    sommaire: {
      parcours: parcours.length,
      etapes: parcours.reduce((n, p) => n + p.nbEtapes, 0),
      installation: r.installation.length,
      portails: r.portails_emploi.length,
      incertains: r.points_incertains.length,
      conseils: savoir.filter((s) => s.type === "conseil").length,
      erreurs: savoir.filter((s) => s.type !== "conseil").length,
    },
  };
}

describe("adresses des guides", () => {
  it("donne une adresse lisible à chaque destination, et la relit", () => {
    expect(adresseGuide("DE")).toBe("allemagne");
    expect(adresseGuide("GB")).toBe("royaume-uni");
    for (const d of DESTINATIONS) {
      const a = adresseGuide(d.code);
      expect(a, d.code).toMatch(/^[a-z-]+$/);
      expect(codeDepuisAdresse(a), d.code).toBe(d.code);
      expect(DU_PAYS[d.code], d.code).toBeTruthy();
      expect(AU_PAYS[d.code], d.code).toBeTruthy();
    }
    expect(codeDepuisAdresse("atlantide")).toBeNull();
  });
});

describe("lecture du guide", () => {
  it.each(DESTINATIONS.map((d) => [d.code] as const))("lit le guide complet %s, avec ses sept chapitres au plus", (code) => {
    const g = versGuide(guideDepuisRecherche(code, true));
    expect(g).not.toBeNull();
    if (!g) return;
    expect(g.ouvert).toBe(true);
    expect(g.parcours.map((p) => p.projet)).toEqual(["ETUDES", "TRAVAIL", "LANGUE", "TOURISME"]);
    for (const p of g.parcours) {
      expect(p.detail, `${code} ${p.projet}`).not.toBeNull();
      expect(p.detail?.etapes.length, `${code} ${p.projet}`).toBeGreaterThan(0);
      expect(p.detail?.etapes.map((e) => e.ordre)).toEqual([...(p.detail?.etapes.map((e) => e.ordre) ?? [])].sort((a, b) => a - b));
    }
    expect(g.installation.length, code).toBeGreaterThan(0);
    expect(g.cv?.format, code).toBeTruthy();
    expect(g.portails.every((p) => p.url.startsWith("https://")), code).toBe(true);
    const c = chapitres(g);
    expect(c[0].id).toBe("essentiel");
    expect(c.at(-1)?.id).toBe("verifier");
    expect(c.every((x) => x.libre)).toBe(true);
    expect(c.length).toBe(g.sommaire.conseils > 0 ? 7 : 6);
    const sources = toutesLesSources(g);
    expect(sources.length, code).toBeGreaterThan(5);
    expect(new Set(sources).size).toBe(sources.length);
    expect(sources.every((u) => u.startsWith("https://"))).toBe(true);
  });

  it("ne garde, guide fermé, que l'essentiel et le sommaire", () => {
    const g = versGuide(guideDepuisRecherche("DE", false));
    expect(g?.ouvert).toBe(false);
    expect(g?.parcours.every((p) => p.detail === null && p.nomVisa && p.resume && p.nbEtapes > 0)).toBe(true);
    expect(g?.installation).toEqual([]);
    expect(g?.cv).toBeNull();
    expect(g?.savoir).toEqual([]);
    const c = chapitres(g!);
    expect(c.filter((x) => x.libre).map((x) => x.id)).toEqual(["essentiel"]);
    expect(c.find((x) => x.id === "depart")?.contenu).toMatch(/^\d+ étapes détaillées/);
  });

  it("ignore un contenu détaillé envoyé alors que le guide est fermé", () => {
    const brut = guideDepuisRecherche("DE", true);
    const g = versGuide({ ...brut, ouvert: false });
    expect(g?.parcours.every((p) => p.detail === null)).toBe(true);
    expect(g?.installation).toEqual([]);
    expect(g?.incertains).toEqual([]);
  });

  it("refuse une réponse sans destination", () => {
    expect(versGuide(null)).toBeNull();
    expect(versGuide({ ouvert: true })).toBeNull();
  });

  it("ouvre d'abord le parcours du projet de la personne", () => {
    const g = versGuide(guideDepuisRecherche("CA", true))!;
    expect(parcoursParDefaut(g)).toBe("TRAVAIL");
    expect(parcoursParDefaut({ ...g, monProjet: null })).toBe("ETUDES");
  });

  it("range les conseils de Frank par livre et rassemble les arnaques sans doublon", () => {
    const g = versGuide(guideDepuisRecherche("CA", true))!;
    const livres = conseilsParLivre(g);
    expect(livres.length).toBeGreaterThan(0);
    expect(livres.reduce((n, l) => n + l.conseils.length, 0)).toBe(g.sommaire.conseils);
    const arnaques = toutesLesArnaques(g);
    expect(new Set(arnaques).size).toBe(arnaques.length);
  });
});

describe("liste des guides", () => {
  it("lit la liste et garde l'ordre de la base", () => {
    const l = versListe({ ouvert: false, acces: "EXPIRE", maDestination: "DE", formule: { code: "complet", nom: "Complet", prix: 1500, jours: 30 }, destinations: [{ code: "DE", nom: "Allemagne", parcours: 4, etapes: 29, conseils: 41 }, { code: "CA", nom: "Canada", parcours: 4, etapes: 30, conseils: 91 }] });
    expect(l?.destinations.map((d) => d.code)).toEqual(["DE", "CA"]);
    expect(l?.formule?.prix).toBe(1500);
    expect(l?.ouvert).toBe(false);
  });
});

describe("règle d'accès écrite dans la base", () => {
  it("ouvre le guide avec tv_complet_de (formule Complet ou essai) et pour l'administrateur", () => {
    expect(MIGRATION).toContain("v_ouvert := coalesce(public.tv_complet_de(u), false) or public.tv_est_admin();");
    expect(MIGRATION).toContain("revoke all on function public.tv_guide(text) from public, anon;");
    expect(MIGRATION).toContain("grant select (code, nom, devise, ordre, actif, cv, portails, verifie_le) on public.tv_destinations to anon, authenticated;");
  });
});

describe("durées en clair", () => {
  it("parle en jours, semaines, mois ou années", () => {
    expect(dureeEnClair(5)).toBe("5 jours");
    expect(dureeEnClair(21)).toBe("environ 3 semaines");
    expect(dureeEnClair(90)).toBe("environ 3 mois");
    expect(dureeEnClair(365)).toBe("environ 1 an");
    expect(dureeEnClair(400)).toBe("environ 13 mois");
    expect(dureeEnClair(720)).toBe("environ 2 ans");
    expect(dureeEnClair(null)).toBe("non publié");
  });
});

describe("lecture seule et groupe WhatsApp", () => {
  it("lit le téléchargement et le groupe tels que la base les donne", () => {
    const essai = versGuide({ ...guideDepuisRecherche("DE", true), telechargement: false, groupe: { ouvert: false, existe: true, lien: null } });
    expect(essai?.ouvert).toBe(true);
    expect(essai?.telechargement).toBe(false);
    expect(essai?.groupe).toEqual({ ouvert: false, existe: true, lien: null, reglage: null });
    expect(essai?.parrainageSeuil).toBe(50);
    const paye = versGuide(guideDepuisRecherche("DE", true));
    expect(paye?.telechargement).toBe(true);
    expect(paye?.groupe.lien).toBe("https://chat.whatsapp.com/AbCdEf123456GhIjKl7890");
  });

  it("n'ouvre jamais autre chose qu'un lien d'invitation WhatsApp", () => {
    expect(estLienWhatsApp("https://chat.whatsapp.com/AbCdEf123456GhIjKl7890")).toBe(true);
    expect(estLienWhatsApp("https://chat.whatsapp.com/AbCdEf123456GhIjKl7890?mode=ac_t")).toBe(true);
    expect(estLienWhatsApp("http://chat.whatsapp.com/AbCdEf123456")).toBe(false);
    expect(estLienWhatsApp("https://exemple.com/AbCdEf123456")).toBe(false);
    expect(estLienWhatsApp("javascript:alert(1)")).toBe(false);
    const piege = versGuide({ ...guideDepuisRecherche("DE", true), groupe: { ouvert: true, existe: true, lien: "https://exemple.com/faux" } });
    expect(piege?.groupe.lien).toBeNull();
    const ferme = versGuide({ ...guideDepuisRecherche("DE", true), groupe: { ouvert: false, existe: true, lien: "https://chat.whatsapp.com/AbCdEf123456GhIjKl7890" } });
    expect(ferme?.groupe.lien).toBeNull();
  });

  it("cache à moitié le numéro du filigrane", () => {
    expect(numeroMasque("+237677123456")).toBe("+237 6•• ••• •56");
    expect(numeroMasque("")).toBe("");
  });
});
