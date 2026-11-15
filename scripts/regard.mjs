// Contrôle d'une page dans Edge sans fenêtre : texte affiché + capture d'écran, au format téléphone.
// (L'aperçu intégré, quand il est masqué, fige l'affichage : cet outil voit la page comme un vrai visiteur.)
//   node scripts/regard.mjs <adresse> <capture.png> ['<réponses du questionnaire en JSON>']
// Le profil temporaire d'Edge est créé sur le disque dur E: (jamais sur C:, toujours presque plein)
// et supprimé à la fin : un contrôle ne laisse rien derrière lui.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [adresse, capture, reponses] = process.argv.slice(2);
if (!adresse || !capture) throw new Error("usage : node scripts/regard.mjs <adresse> <capture.png> [réponses]");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9300 + Math.floor(Math.random() * 400);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profil = mkdtempSync(join(dossierProfils, "profil-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Sans ces réglages, un profil neuf télécharge en arrière-plan des centaines de Mo de composants inutiles ici.
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];

let edge;
for (const chemin of EDGE) {
  try {
    edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--window-size=390,844", "about:blank"], { stdio: "ignore" });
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
  const envoyer = (method, params = {}) => new Promise((ok) => {
    const id = ++numero;
    attentes.set(id, ok);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async (expression) => (await envoyer("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;

  await envoyer("Page.enable");
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await envoyer("Page.navigate", { url: adresse });
  await attendre(6000);
  if (reponses) {
    await evaluer(`localStorage.setItem("tv-reponses-v1", ${JSON.stringify(reponses)})`);
    await envoyer("Page.navigate", { url: adresse });
  }
  // On attend que la page ait fini de charger ses données (plus de zone « en cours »).
  for (let i = 0; i < 30; i++) {
    await attendre(1000);
    if ((await evaluer(`!document.querySelector("[aria-busy]") && document.body.innerText.length > 200`)) === true) break;
  }
  await attendre(1500);
  const texte = await evaluer(`document.body.innerText`);
  const hauteur = Math.min(6000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
  const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: hauteur, scale: 1 } });
  writeFileSync(capture, Buffer.from(image.data, "base64"));
  console.log(String(texte ?? "").replace(/\n+/g, " | "));
  ws.close();
} finally {
  // Edge lance plusieurs processus : on les arrête tous, puis on supprime le profil temporaire.
  if (process.platform === "win32" && edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
  else edge.kill();
  await attendre(800);
  try {
    rmSync(profil, { recursive: true, force: true, maxRetries: 6, retryDelay: 500 });
  } catch {
    // Un fichier encore tenu par Edge : il sera retiré au prochain contrôle.
  }
}
