// Relève tous les textes en français visibles du site (textes des pages, boutons, placeholders, aria-label…)
// dans app/, components/ et lib/, pour fabriquer le dictionnaire de la version anglaise.
// Sortie : data/i18n/a-traduire.json (textes pas encore dans data/i18n/en.json).
//
// Lancer : node scripts/i18n/extraire.mjs

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const DOSSIERS = ["app", "components", "lib"];
const ATTRS = new Set(["placeholder", "aria-label", "title", "alt", "label", "texte", "titre", "nom", "detail", "explication", "description"]);

const decoder = (s) =>
  s
    .replace(/&apos;|&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»");
export const normaliser = (s) => decoder(s).replace(/\s+/g, " ").trim();

/** Un texte qu'une personne lit (et pas une classe CSS, un chemin, un code). */
function lisible(s) {
  if (s.length < 2 || s.length > 1200) return false;
  if (!/\p{L}/u.test(s)) return false;
  if (/^(https?:|\/|#|[a-z0-9_.-]+\/)/i.test(s)) return false;
  if (/^[a-z0-9_]+$/.test(s)) return false; // identifiants
  if (/^[A-Z0-9_]+$/.test(s) && s.length < 6) return false; // codes
  const mots = s.split(" ");
  // Classes Tailwind : beaucoup de mots avec - : [ ] /
  const techniques = mots.filter((m) => /[-:\[\]\/]/.test(m) && !/[À-ÿ'']/.test(m)).length;
  if (mots.length > 1 && techniques / mots.length > 0.5) return false;
  if (/^(flex|grid|inline|block|text-|bg-|border|rounded|px-|py-|mt-|mb-|min-|max-|h-|w-)/.test(s)) return false;
  if (/^[a-z]+(-[a-z]+)+$/.test(s)) return false; // noms techniques
  return true;
}

const textes = new Set();
function parcourir(fichier) {
  const src = readFileSync(fichier, "utf8");
  const sf = ts.createSourceFile(fichier, src, ts.ScriptTarget.Latest, true, fichier.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visiter = (n) => {
    if (ts.isJsxText(n)) {
      const t = normaliser(n.getText(sf));
      if (lisible(t)) textes.add(t);
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent;
      // Ni les imports, ni les clés, ni les classes CSS.
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isPropertyAssignment(p) && p.name === n) return;
      if (ts.isJsxAttribute(p) && !ATTRS.has(p.name.getText(sf))) return;
      if (ts.isCallExpression(p) && /^(cx|require|import|fetch|querySelector|getItem|setItem|includes|test|replace|split|startsWith|endsWith|indexOf|eq|from|select|rpc|order)$/.test(p.expression.getText(sf).split(".").pop() ?? "")) return;
      if (ts.isElementAccessExpression(p) || ts.isCaseClause(p) || ts.isBinaryExpression(p) && /===|!==|==|!=/.test(p.operatorToken.getText(sf))) return;
      const t = normaliser(n.text);
      if (lisible(t) && /[ éèàêçùôîâ'’]/.test(t)) textes.add(t);
    } else if (ts.isTemplateExpression(n)) {
      // Morceaux fixes d'un gabarit `… ${x} …` : chaque morceau devient un nœud de texte séparé dans React seulement s'il est dans du JSX ;
      // on garde les morceaux, utiles quand le gabarit est affiché tel quel.
      for (const part of [n.head, ...n.templateSpans.map((s) => s.literal)]) {
        const t = normaliser(part.text);
        if (lisible(t) && /[ éèàêç']/.test(t) && t.length > 3) textes.add(t);
      }
    }
    ts.forEachChild(n, visiter);
  };
  visiter(sf);
}

function marcher(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    // L'administration (réservée à Frank) reste en français.
    if (statSync(p).isDirectory()) {
      if (f !== "admin") marcher(p);
    } else if (/\.(tsx?|mjs)$/.test(f) && !/\.test\./.test(f) && !/^(admin|PixelMeta)/.test(f)) parcourir(p);
  }
}
for (const d of DOSSIERS) marcher(d);

mkdirSync("data/i18n", { recursive: true });
// Déjà traduits : tous les fichiers en-*.json (et les textes identiques en anglais retirés du dictionnaire assemblé).
const deja = {};
for (const f of readdirSync("data/i18n").filter((f) => /^en(-\d+|-extra)?\.json$/.test(f))) Object.assign(deja, JSON.parse(readFileSync(`data/i18n/${f}`, "utf8")));
const reste = [...textes].filter((t) => !(t in deja)).sort();
writeFileSync("data/i18n/a-traduire.json", JSON.stringify(reste, null, 1));
console.log(`${textes.size} textes relevés, ${reste.length} à traduire (${reste.join("").length} caractères).`);
