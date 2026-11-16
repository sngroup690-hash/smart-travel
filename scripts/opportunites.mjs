// « En attendant les offres » : contrôle des fiches de recherche et fichier à verser dans la base.
//   node scripts/opportunites.mjs              → contrôle recherche/opportunites/*.json, écrit recherche/RAPPORT-OPPORTUNITES.md (à relire)
//   node scripts/opportunites.mjs --liens      → ouvre en plus chaque lien et note la réponse du site dans le rapport
//   node scripts/opportunites.mjs --envoi      → écrit en plus recherche/opportunites/ENVOI.sql, à passer dans l'éditeur SQL de Supabase
//                                                (ou par le connecteur) : select public.tv_opportunites_importer('…'::jsonb);
//                                                et le même contenu dans public/depot-opportunites-<neuf>/OPPORTUNITES.json, avec son
//                                                empreinte dans recherche/ENVOI-OPPORTUNITES.json : après une mise en ligne, la base le lit
//                                                (net.http_get), vérifie l'empreinte et verse ; puis supprimer le dossier et remettre en ligne.
// Une fiche par pays de départ (CM.json, CI.json…) et AFRIQUE.json pour ce qui est ouvert à toute l'Afrique.
// Règles : lien https obligatoire (page officielle), type et état connus, date limite au format AAAA-MM-JJ et pas encore
// passée, aucune promesse (« garanti », « 100 % »…). Rien n'est inventé : ce qui manque reste vide.
// Une ligne modifiée ou retirée dans /admin n'est jamais écrasée par l'import (colonne « retouche » en base).

import { createHash, randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";

const RACINE = new URL("../", import.meta.url);
const DOSSIER = new URL("recherche/opportunites/", RACINE);
const TYPES = ["formation", "bourse", "emploi", "stage", "concours", "entrepreneuriat"];
const ETATS = ["ouvert", "permanent", "recurrent"];
const PAYS = ["CM", "CI", "SN", "CD", "BJ", "TG", "ML", "BF", "GN", "GA", "CG", "TD", "NE", "CF"];
const PROMESSES = /\b(garanti\w*|100 ?%|sans refus|assur[ée]e?s? d'obtenir|accept[ée]e?s? automatiquement|emploi assur[ée])\b/i;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const texte = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const lien = (v) => (typeof v === "string" && /^https:\/\/[^\s<>"']+$/i.test(v.trim()) ? v.trim() : "");
const sansAccents = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");
const slug = (t) => sansAccents(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

const aujourdhui = new Date().toISOString().slice(0, 10);
const arguments_ = new Set(process.argv.slice(2));

function propre(fichier, brut, alertes) {
  const pays = fichier === "AFRIQUE" ? "AF" : fichier;
  if (pays !== "AF" && !PAYS.includes(pays)) {
    alertes.push(`fichier ${fichier}.json : pays inconnu, ignoré`);
    return [];
  }
  const verifieFichier = /^\d{4}-\d{2}-\d{2}$/.test(texte(brut?.verifie_le, 10)) ? brut.verifie_le : null;
  if (!verifieFichier) alertes.push(`${fichier} : date de vérification absente`);
  const vues = new Set();
  const lignes = [];
  (Array.isArray(brut?.opportunites) ? brut.opportunites : []).forEach((o, i) => {
    const titre = texte(o?.titre, 120);
    const ou = `${fichier} n° ${i + 1} « ${titre.slice(0, 60)} »`;
    const url = lien(o?.url);
    if (!titre || titre.length < 3) return alertes.push(`${ou} : sans titre, retirée`);
    if (!url) return alertes.push(`${ou} : sans lien https, retirée`);
    if (!TYPES.includes(o?.type)) return alertes.push(`${ou} : type inconnu (${o?.type}), retirée`);
    const etat = ETATS.includes(o?.etat) ? o.etat : "recurrent";
    if (!ETATS.includes(o?.etat)) alertes.push(`${ou} : état inconnu (${o?.etat}), mis à « recurrent »`);
    let dateLimite = null;
    if (o?.date_limite) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.date_limite))) alertes.push(`${ou} : date limite illisible, retirée de la fiche`);
      else if (o.date_limite < aujourdhui) return alertes.push(`${ou} : date limite passée (${o.date_limite}), retirée`);
      else dateLimite = o.date_limite;
    }
    const contenu = [texte(o?.texte, 700), texte(o?.public, 300), titre].join(" ");
    if (PROMESSES.test(contenu)) return alertes.push(`${ou} : promesse interdite (« ${contenu.match(PROMESSES)[0]} »), retirée`);
    if (/(?<!\p{L})(tu|ton|ta|tes|toi)(?!\p{L})/iu.test(texte(o?.texte, 700))) alertes.push(`${ou} : texte au tutoiement (le site vouvoie), à relire`);
    let cle = `${pays}:${slug(titre)}`;
    if (vues.has(cle)) cle = `${cle}-${i + 1}`;
    vues.add(cle);
    const concernes = Array.isArray(o?.pays_concernes) ? o.pays_concernes.map((p) => String(p).toUpperCase()).filter((p) => PAYS.includes(p)) : [];
    lignes.push({
      cle,
      pays,
      pays_concernes: pays === "AF" && concernes.length < PAYS.length ? concernes : [],
      type: o.type,
      titre,
      organisme: texte(o?.organisme, 160),
      texte: texte(o?.texte, 700),
      public: texte(o?.public, 300),
      gratuit: typeof o?.gratuit === "boolean" ? o.gratuit : null,
      lieu: texte(o?.lieu, 160),
      etat,
      periode: texte(o?.periode, 200),
      date_limite: dateLimite,
      url,
      source: lien(o?.source) || url,
      preuve: texte(o?.preuve, 200),
      ordre: (i + 1) * 10,
      verifie_le: /^\d{4}-\d{2}-\d{2}$/.test(texte(o?.verifie_le, 10)) ? o.verifie_le : verifieFichier,
    });
  });
  return lignes;
}

async function repond(url) {
  const essai = async (methode) => {
    const r = await fetch(url, { method: methode, redirect: "follow", headers: { "User-Agent": UA, Accept: "text/html,*/*" }, signal: AbortSignal.timeout(20000) });
    return r.status;
  };
  try {
    const code = await essai("HEAD");
    return code === 405 || code === 403 ? await essai("GET") : code;
  } catch (e) {
    try {
      return await essai("GET");
    } catch {
      return `injoignable (${e?.cause?.code ?? e?.name ?? "erreur"})`;
    }
  }
}

const fichiers = (await readdir(DOSSIER)).filter((f) => /^[A-Z]+\.json$/.test(f)).sort();
const toutes = [];
const rapport = [`# Opportunités « En attendant les offres » — contrôle du ${aujourdhui}`, ""];
for (const f of fichiers) {
  const nom = f.replace(/\.json$/, "");
  const alertes = [];
  let brut;
  try {
    brut = JSON.parse(await readFile(new URL(f, DOSSIER), "utf8"));
  } catch (e) {
    rapport.push(`## ${nom}`, "", `- fichier illisible : ${e.message}`, "");
    continue;
  }
  const lignes = propre(nom, brut, alertes);
  toutes.push(...lignes);
  rapport.push(`## ${nom} : ${lignes.length} opportunité(s) gardée(s)`, "");
  for (const a of alertes) rapport.push(`- ⚠ ${a}`);
  if (alertes.length) rapport.push("");
  for (const l of lignes) {
    const statut = arguments_.has("--liens") ? ` — réponse ${await repond(l.url)}` : "";
    rapport.push(`- [${l.type}] ${l.titre} (${l.etat}${l.date_limite ? `, limite ${l.date_limite}` : ""}) — ${l.url}${statut}`);
  }
  rapport.push("");
}
const parType = Object.fromEntries(TYPES.map((t) => [t, toutes.filter((l) => l.type === t).length]));
rapport.splice(2, 0, `${toutes.length} opportunités au total : ${Object.entries(parType).map(([t, n]) => `${t} ${n}`).join(", ")}.`, "");
await writeFile(new URL("recherche/RAPPORT-OPPORTUNITES.md", RACINE), rapport.join("\n"), "utf8");
console.log(`${toutes.length} opportunités contrôlées (${fichiers.length} fichiers). Rapport : recherche/RAPPORT-OPPORTUNITES.md`);

if (arguments_.has("--envoi")) {
  const pays = [...new Set(toutes.map((l) => l.pays))];
  const charge = JSON.stringify({ opportunites: toutes, pays_remplaces: pays });
  // Chaîne SQL sûre : le texte est encadré par un délimiteur qui ne peut pas apparaître dans le JSON.
  const delim = "$opp$";
  if (charge.includes(delim)) throw new Error("délimiteur présent dans les données");
  await writeFile(new URL("ENVOI.sql", DOSSIER), `select public.tv_opportunites_importer(${delim}${charge}${delim}::jsonb);\n`, "utf8");
  console.log(`Envoi prêt : recherche/opportunites/ENVOI.sql (${Math.round(charge.length / 1024)} ko, pays : ${pays.join(", ")})`);
  // Même fichier, à déposer le temps d'une mise en ligne (dossier public/depot-*, jamais validé dans git) : la base le lit
  // par net.http_get, vérifie l'empreinte, verse, puis le dossier est supprimé et le site remis en ligne.
  const nom = `depot-opportunites-${randomBytes(6).toString("hex")}`;
  await mkdir(new URL(`public/${nom}/`, RACINE), { recursive: true });
  await writeFile(new URL(`public/${nom}/OPPORTUNITES.json`, RACINE), charge, "utf8");
  const empreinte = createHash("sha256").update(charge, "utf8").digest("hex");
  await writeFile(new URL("recherche/ENVOI-OPPORTUNITES.json", RACINE), `${JSON.stringify({ fichier: `/${nom}/OPPORTUNITES.json`, empreinte, opportunites: toutes.length, pays, le: new Date().toISOString() }, null, 2)}\n`, "utf8");
  console.log(`Dépôt public : public/${nom}/OPPORTUNITES.json (empreinte ${empreinte})`);
}
