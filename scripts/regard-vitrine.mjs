// Contrôle à l'écran des pages publiques animées (destinations, accueil), dans Edge sans fenêtre, au format téléphone.
//   node scripts/regard-vitrine.mjs <adresse> <capture.png> [largeur]
// La page est d'abord parcourue de haut en bas, comme un visiteur : les blocs qui apparaissent au défilement
// se montrent tous avant la capture. Le texte de la page est écrit dans la console.
// Profil temporaire d'Edge sur le disque dur E: (jamais sur C:), supprimé à la fin.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// [stockage.json] (facultatif) : des valeurs posées dans le stockage du navigateur avant d'ouvrir la page,
// par exemple des réponses de questionnaire simulées : { "tv-reponses-v1": { ... } }.
const [adresse, capture, largeurTexte, fichierStockage] = process.argv.slice(2);
if (!adresse || !capture) throw new Error("usage : node scripts/regard-vitrine.mjs <adresse> <capture.png> [largeur] [stockage.json]");
const largeur = Number(largeurTexte) || 390;
const hauteurEcran = largeur < 600 ? 844 : 900;
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9700 + Math.floor(Math.random() * 200);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profil = mkdtempSync(join(dossierProfils, "vitrine-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];

let edge;
for (const chemin of EDGE) {
  try {
    edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, `--window-size=${largeur},${hauteurEcran}`, "about:blank"], { stdio: "ignore" });
    break;
  } catch {
    edge = undefined;
  }
}
if (!edge) throw new Error("Edge introuvable");

try {
  let cible;
  for (let i = 0; i < 40 && !cible; i++) {
    await attendre(500);
    try {
      cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((c) => c.type === "page");
    } catch {
      // Edge démarre encore.
    }
  }
  if (!cible) throw new Error("Edge ne répond pas");
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, echec) => {
    ws.onopen = ok;
    ws.onerror = echec;
  });
  let numero = 0;
  const attentes = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && attentes.has(d.id)) {
      attentes.get(d.id)(d.result ?? d.error);
      attentes.delete(d.id);
    }
  };
  const envoyer = (method, params = {}) =>
    new Promise((ok) => {
      const id = ++numero;
      attentes.set(id, ok);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluer = async (expression) => (await envoyer("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;

  await envoyer("Page.enable");
  await envoyer("Emulation.setDeviceMetricsOverride", { width: largeur, height: hauteurEcran, deviceScaleFactor: 2, mobile: largeur < 600 });
  if (fichierStockage) {
    const valeurs = JSON.parse(readFileSync(fichierStockage, "utf8"));
    await envoyer("Page.navigate", { url: new URL(adresse).origin + "/hors-ligne" });
    await attendre(3000);
    for (const [cle, valeur] of Object.entries(valeurs)) await evaluer(`localStorage.setItem(${JSON.stringify(cle)}, ${JSON.stringify(typeof valeur === "string" ? valeur : JSON.stringify(valeur))})`);
  }
  await envoyer("Page.navigate", { url: adresse });
  await attendre(7000);
  // Parcours de la page, écran par écran, pour faire apparaître les blocs animés.
  const hauteur = (await evaluer("document.documentElement.scrollHeight")) || hauteurEcran;
  for (let y = 0; y < hauteur; y += Math.round(hauteurEcran * 0.7)) {
    await evaluer(`window.scrollTo(0, ${y})`);
    await attendre(450);
  }
  await evaluer("window.scrollTo(0, 0)");
  await attendre(2200);
  const texte = await evaluer("document.body.innerText");
  const caches = await evaluer(`document.querySelectorAll('[data-etat="cache"]').length`);
  const total = Math.min(14000, (await evaluer("document.documentElement.scrollHeight")) || hauteurEcran);
  const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: largeur, height: total, scale: 1 } });
  writeFileSync(capture, Buffer.from(image.data, "base64"));
  console.log(`[blocs encore cachés après le défilement : ${caches}]`);
  console.log(String(texte ?? "").replace(/\n+/g, " | "));
  ws.close();
} finally {
  if (process.platform === "win32" && edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
  else edge.kill();
  await attendre(800);
  try {
    rmSync(profil, { recursive: true, force: true, maxRetries: 6, retryDelay: 500 });
  } catch {
    // Un fichier encore tenu par Edge : il sera retiré au prochain contrôle.
  }
}
