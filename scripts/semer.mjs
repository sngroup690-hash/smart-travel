// Verse les recherches vérifiées (dossier recherche/) dans la base, après contrôle.
//   node scripts/semer.mjs        → contrôle, écrit recherche/RAPPORT-IMPORT.md, recherche/ENVOIS.json (empreintes)
//                                   et un fichier propre par recherche dans public/semences-<nom secret>/
//   node scripts/semer.mjs DE CA  → seulement ces fichiers
// L'import se fait ensuite côté base (fonction tv_importer, administrateur seulement) : ce script n'écrit jamais en ligne.
// Après l'import, le dossier public/semences-… est retiré du site.

import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const RACINE = new URL("../", import.meta.url);
const DOSSIER = new URL("recherche/", RACINE);
const PROJETS = ["ETUDES", "TRAVAIL", "LANGUE", "TOURISME"];
const ORDRE = ["CA", "DE", "FR", "BE", "LU", "IT", "GB", "AU", "TR", "CN", "PT", "ES", "CH", "NL", "PL", "IE", "RU", "MA", "AE", "JP"];
const CATEGORIES = ["AMBASSADE", "CENTRE_VISA", "PASSEPORT", "LEGALISATION", "TEST_LANGUE", "MEDECIN", "TRADUCTEUR", "BANQUE"];

const choisis = process.argv.slice(2).filter((a) => /^[A-Z-]{2,10}$/.test(a));

const texte = (v, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const liste = (v) => (Array.isArray(v) ? v : []);
const textes = (v, max = 600) => liste(v).map((x) => texte(x, max)).filter(Boolean);
const adresse = (v) => (typeof v === "string" && /^https?:\/\/[^\s]+$/i.test(v.trim()) ? v.trim() : "");
const nombre = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Un montant propre, ou null. Les remarques vont dans `alertes`. */
function montant(v, ou, alertes, { max = 200000 } = {}) {
  if (!v || typeof v !== "object") return null;
  const devise = texte(v.devise, 3).toUpperCase();
  const m = nombre(v.montant);
  if (!/^[A-Z]{3}$/.test(devise)) {
    if (m !== null) alertes.push(`${ou} : montant ${m} sans monnaie, écarté`);
    return null;
  }
  if (m !== null && (m < 0 || (devise === "EUR" && m > max))) {
    alertes.push(`${ou} : montant ${m} ${devise} hors bornes, écarté`);
    return null;
  }
  const source = adresse(v.source);
  if (m !== null && !source) alertes.push(`${ou} : ${m} ${devise} sans lien de source`);
  const propre = { montant: m, devise };
  if (texte(v.detail)) propre.detail = texte(v.detail, 400);
  // Fourchette (prix constaté qui varie) : écrite en clair, sans choisir un chiffre à la place de la source.
  const bas = nombre(v.montant_min);
  const haut = nombre(v.montant_max);
  if (m === null && bas !== null && haut !== null) {
    const ecrit = (n) => new Intl.NumberFormat("fr-FR").format(n).replace(/[  ]/g, " ");
    propre.detail = `De ${ecrit(bas)} à ${ecrit(haut)} ${devise === "XAF" || devise === "XOF" ? "FCFA" : devise}. ${propre.detail ?? ""}`.trim();
  }
  if (texte(v.libelle)) propre.libelle = texte(v.libelle, 120);
  if (source) propre.source = source;
  return propre;
}

function parcours(p, code, alertes) {
  const ou = `${code}/${p.projet}`;
  if (!PROJETS.includes(p.projet)) {
    alertes.push(`${ou} : projet inconnu, parcours écarté`);
    return null;
  }
  const etapes = liste(p.etapes)
    .filter((e) => e && texte(e.titre))
    .sort((a, b) => (nombre(a.ordre) ?? 99) - (nombre(b.ordre) ?? 99))
    .map((e, i) => ({
      ordre: i + 1,
      titre: texte(e.titre, 140),
      description: texte(e.description, 2500),
      documents: textes(e.documents, 300),
      ou: texte(e.ou, 400),
      cout: montant(e.cout, `${ou} étape ${i + 1}`, alertes),
    }));
  if (etapes.length < 3) alertes.push(`${ou} : seulement ${etapes.length} étape(s)`);
  const delai = p.delai_jours && typeof p.delai_jours === "object" ? { officiel: nombre(p.delai_jours.officiel), terrain: nombre(p.delai_jours.terrain), detail: texte(p.delai_jours.detail, 400), source: adresse(p.delai_jours.source) } : null;
  const fonds = montant(p.preuve_fonds, `${ou} preuve de fonds`, alertes);
  const visa = montant(p.frais_visa, `${ou} frais de visa`, alertes, { max: 5000 });
  // La preuve de fonds dépend parfois de la durée du séjour (« par jour », « par mois »), ou n'est pas exigée du tout.
  if (fonds) {
    const d = (fonds.detail ?? "").toLowerCase();
    if (fonds.montant === null && /aucun montant fixe|pas de montant fixe|ne publie pas de montant|aucun montant (par jour )?n'est publié/.test(d)) {
      // Des fonds sont demandés, mais le pays ne publie aucun chiffre : on le dit tel quel.
      fonds.sans_montant_fixe = true;
    } else if (fonds.montant === null && p.projet === "TRAVAIL" && /aucune somme|pas de compte bloqué|pas de somme|aucun solde|ne fixe pas/.test(d)) {
      // Visa de travail : c'est le contrat qui prouve les moyens.
      fonds.montant = 0;
      fonds.non_exige = true;
    } else if (fonds.montant !== null && fonds.montant < 400 && /par jour\b/.test(d)) fonds.unite = "jour";
    else if (fonds.montant !== null && fonds.montant < 4000 && /^\s*par mois\b/.test(d)) {
      fonds.unite = "mois";
      // Durée retenue par défaut : celle que la règle écrit (« pendant 9 mois au plus »), sinon un an d'études ou six mois de cours.
      const plafond = d.match(/pendant (\d{1,2}) mois au plus/);
      if (plafond) {
        fonds.duree_defaut = Number(plafond[1]);
        fonds.duree_max = Number(plafond[1]);
      } else fonds.duree_defaut = p.projet === "ETUDES" ? 12 : 6;
    }
    const lu = fonds.non_exige ? "non exigés" : fonds.sans_montant_fixe ? "sans montant fixe" : `${fonds.montant} ${fonds.devise}, ${fonds.unite ? `par ${fonds.unite}${fonds.duree_defaut ? ` (${fonds.duree_defaut} par défaut)` : ""}` : "en tout"}`;
    alertes.push(`(info) ${ou} : fonds lus comme ${lu}`);
  }
  if (!fonds || (fonds.montant === null && !fonds.sans_montant_fixe)) alertes.push(`${ou} : preuve de fonds non chiffrée`);
  if (!visa || visa.montant === null) alertes.push(`${ou} : frais de visa non chiffrés`);
  return {
    depart: "CM",
    projet: p.projet,
    nom_visa: texte(p.nom_visa, 140),
    resume: texte(p.resume, 1500),
    conditions: textes(p.conditions),
    preuve_fonds: fonds,
    frais_visa: visa,
    autres_frais: liste(p.autres_frais).map((f, i) => montant(f, `${ou} autre frais ${i + 1}`, alertes)).filter((f) => f && f.montant !== null),
    delai,
    test_langue: texte(p.test_langue, 600),
    motifs_refus: textes(p.motifs_refus),
    conseils: liste(p.conseils_terrain).map((c) => (typeof c === "string" ? { texte: texte(c, 700) } : { texte: texte(c?.texte, 700), ...(adresse(c?.source) ? { source: adresse(c.source) } : {}) })).filter((c) => c.texte),
    arnaques: textes(p.arnaques),
    sources: [...new Set(liste(p.sources_officielles).map(adresse).filter(Boolean))],
    etapes,
  };
}

function destination(d, alertes) {
  const code = texte(d.code, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || !texte(d.nom) || !/^[A-Z]{3}$/.test(texte(d.devise))) throw new Error("code, nom ou monnaie manquant");
  const verifie = /^\d{4}-\d{2}-\d{2}$/.test(texte(d.verifie_le)) ? d.verifie_le : null;
  const vus = new Set();
  const liste_parcours = liste(d.parcours)
    .map((p) => parcours(p, code, alertes))
    .filter((p) => p && !vus.has(p.projet) && vus.add(p.projet))
    .map((p) => ({ ...p, verifie_le: verifie }));
  for (const projet of PROJETS) if (!vus.has(projet)) alertes.push(`${code} : pas de parcours ${projet}`);
  return {
    code,
    nom: texte(d.nom, 60),
    devise: texte(d.devise, 3),
    ordre: ORDRE.includes(code) ? ORDRE.indexOf(code) + 1 : 50,
    cv: d.cv && typeof d.cv === "object" ? { format: texte(d.cv.format, 200), regles: textes(d.cv.regles), source: adresse(d.cv.source) } : {},
    portails: liste(d.portails_emploi).map((x) => ({ nom: texte(x?.nom, 120), url: adresse(x?.url), note: texte(x?.note, 400) })).filter((x) => x.nom && x.url),
    installation: liste(d.installation).map((x) => ({ titre: texte(x?.titre, 140), texte: texte(x?.texte, 1500), source: adresse(x?.source) })).filter((x) => x.titre && x.texte),
    points_incertains: textes(d.points_incertains, 500),
    verifie_le: verifie,
    parcours: liste_parcours,
  };
}

function local(d, alertes) {
  const pays = texte(d.pays, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(pays)) throw new Error("pays manquant");
  const codes = new Set();
  const demarches = liste(d.demarches)
    .filter((x) => x && texte(x.titre) && texte(x.code))
    .map((x, i) => ({
      code: texte(x.code, 40).toUpperCase().replace(/[^A-Z0-9_]/g, "_"),
      ordre: i + 1,
      titre: texte(x.titre, 140),
      description: texte(x.description, 2500),
      cout: montant(x.cout, `${pays} démarche ${x.code}`, alertes, { max: 1e9 }),
      delai: texte(x.delai, 200),
      pieces: textes(x.pieces, 300),
      ou: texte(x.ou, 500),
      en_ligne: adresse(x.en_ligne),
      pieges: textes(x.pieges, 400),
      sources: [...new Set(liste(x.sources).map(adresse).filter(Boolean))],
    }))
    .filter((x) => !codes.has(x.code) && codes.add(x.code));
  const points = liste(d.points)
    .filter((x) => x && texte(x.nom))
    .map((x) => {
      const categorie = texte(x.categorie, 30).toUpperCase();
      const lat = nombre(x.latitude);
      const lon = nombre(x.longitude);
      // Le Cameroun tient entre 1,6° et 13,1° nord et 8,4° et 16,2° est : hors de là, la position est écartée.
      const dedans = pays !== "CM" || (lat !== null && lon !== null && lat > 1.6 && lat < 13.2 && lon > 8.3 && lon < 16.3);
      if (lat !== null && lon !== null && !dedans) alertes.push(`${pays} point « ${texte(x.nom, 60)} » : position hors du pays, écartée`);
      if (!CATEGORIES.includes(categorie)) alertes.push(`${pays} point « ${texte(x.nom, 60)} » : rubrique ${categorie || "vide"} inconnue`);
      return {
        categorie: CATEGORIES.includes(categorie) ? categorie : "AMBASSADE",
        nom: texte(x.nom, 160),
        ville: texte(x.ville, 60),
        adresse: texte(x.adresse, 300),
        latitude: dedans ? lat : null,
        longitude: dedans ? lon : null,
        telephone: texte(x.telephone, 60),
        site: adresse(x.site),
        horaires: texte(x.horaires, 300),
        note: texte(x.note, 800),
        pays_concernes: liste(x.pays_concernes).map((c) => texte(c, 2).toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)),
        source: adresse(x.source),
      };
    });
  const vols = liste(d.vols)
    .filter((x) => x && /^[A-Z]{2}$/.test(texte(x.destination)) && /^[A-Z]{3}$/.test(texte(x.devise)))
    .map((x) => ({
      destination: texte(x.destination),
      depuis: texte(x.depuis, 60),
      prix_min: nombre(x.prix_aller_simple_min),
      prix_max: nombre(x.prix_aller_simple_max),
      devise: texte(x.devise),
      compagnies: textes(x.compagnies, 60),
      note: texte(x.note, 300),
      source: adresse(x.source),
    }));
  return { pays, demarches, points, vols };
}

const fichiers = (await readdir(DOSSIER)).filter((f) => /^[A-Z]{2}\.json$|^LOCAL-[A-Z]{2}\.json$/.test(f)).filter((f) => !choisis.length || choisis.includes(f.replace(".json", "")));
// Les destinations d'abord : les vols en dépendent.
fichiers.sort((a, b) => Number(a.startsWith("LOCAL")) - Number(b.startsWith("LOCAL")) || a.localeCompare(b));

// Les fichiers prêts à verser sont posés dans un dossier public au nom impossible à deviner :
// la base vient les lire elle-même (fonction tv_importer), puis le dossier est retiré du site.
let alea;
try {
  alea = (await readFile(new URL(".dossier-semences", DOSSIER), "utf8")).trim();
} catch {
  alea = randomBytes(16).toString("hex");
  await writeFile(new URL(".dossier-semences", DOSSIER), alea);
}
if (!/^[0-9a-f]{32}$/.test(alea)) throw new Error("nom de dossier de semences invalide");
const SEMENCES = new URL(`public/semences-${alea}/`, RACINE);
await mkdir(SEMENCES, { recursive: true });
const liste_envois = [];
const rapport = [`# Rapport d'import Smart TRAVEL`, ``, `Fait le ${new Date().toISOString().slice(0, 16).replace("T", " ")}.`, ``];

for (const fichier of fichiers) {
  const alertes = [];
  try {
    const brut = JSON.parse(await readFile(new URL(fichier, DOSSIER), "utf8"));
    const estLocal = fichier.startsWith("LOCAL");
    const charge = estLocal ? { local: local(brut, alertes) } : { destinations: [destination(brut, alertes)] };
    const bilan = estLocal
      ? `${charge.local.demarches.length} démarches, ${charge.local.points.length} lieux (${charge.local.points.filter((p) => p.latitude !== null).length} placés sur la carte), ${charge.local.vols.length} vols`
      : `${charge.destinations[0].parcours.length} parcours, ${charge.destinations[0].parcours.reduce((n, p) => n + p.etapes.length, 0)} étapes`;
    const json = JSON.stringify(charge);
    // L'empreinte sert à vérifier, côté base, que le fichier est arrivé intact avant de l'importer.
    const empreinte = createHash("md5").update(json, "utf8").digest("hex");
    await writeFile(new URL(fichier, SEMENCES), json);
    liste_envois.push({ fichier, empreinte, octets: Buffer.byteLength(json, "utf8") });
    console.log(`${fichier} : ${bilan}, ${alertes.filter((a) => !a.startsWith("(info)")).length} remarque(s), ${Math.round(json.length / 1024)} Ko, empreinte ${empreinte}`);
    rapport.push(`## ${fichier}`, ``, `${bilan}. Empreinte ${empreinte}.`, ``, ...alertes.map((a) => `- ${a}`), ``);
  } catch (e) {
    console.log(`${fichier} : ÉCHEC ${e.message}`);
    rapport.push(`## ${fichier}`, ``, `ÉCHEC : ${e.message}`, ``);
  }
}
if (!fichiers.length) console.log("Aucun fichier de recherche à verser pour l'instant.");
await writeFile(new URL("ENVOIS.json", DOSSIER), JSON.stringify({ dossier: `semences-${alea}`, fichiers: liste_envois }, null, 1));
await writeFile(new URL("RAPPORT-IMPORT.md", DOSSIER), rapport.join("\n"));
