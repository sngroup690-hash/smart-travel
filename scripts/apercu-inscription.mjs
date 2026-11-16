// Fabrique l'image d'aperçu des liens partagés de l'inscription (WhatsApp, Facebook, SMS) :
// public/apercu-inscription.jpg, 1200 × 630, avec Frank Simo (règle de Frank : tout lien partagé montre une personne
// captivante) et « Inscription gratuite » (jamais l'essai gratuit avant l'entrée : il s'annonce une fois dedans).
//   node scripts/apercu-inscription.mjs
// La page est dessinée en HTML (polices Poppins et Inter de la charte) et photographiée par Edge sans fenêtre,
// puis compressée en JPEG léger : WhatsApp n'affiche pas les images d'aperçu trop lourdes.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const sortie = fileURLToPath(new URL("../public/apercu-inscription.jpg", import.meta.url));
// Portrait studio de Frank en haute définition (médiathèque), sinon la photo du site (plus petite).
const PHOTOS = [
  "C:/Users/FRANK SIMO/Documents/smart-book/docs/motion-design/medias-frank/aujourdhui/portrait_studio_veste_mains_jointes.jpg",
  fileURLToPath(new URL("../public/frank-simo.webp", import.meta.url)),
];
const photo = PHOTOS.find((p) => existsSync(p));
if (!photo) throw new Error("aucune photo de Frank trouvée");

const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((p) => existsSync(p));
if (!EDGE) throw new Error("Microsoft Edge introuvable");

// Dossier de travail sur E: (C: est presque plein), supprimé à la fin.
const racine = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(racine, { recursive: true });
const travail = mkdtempSync(join(racine, "apercu-"));

try {
  await sharp(photo).resize(720, 720, { fit: "cover", position: "top" }).jpeg({ quality: 92 }).toFile(join(travail, "frank.jpg"));

  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600&family=Poppins:wght@600;700&display=block" rel="stylesheet">
<style>
  :root { --nuit:#060d09; --vert:#2fd17f; --jaune:#ffd43b; --blanc:#f2f7f4; --gris:#a3b7ac; }
  * { margin:0; padding:0; box-sizing:border-box; }
  html, body { width:1200px; height:630px; overflow:hidden; background:var(--nuit); }
  .scene { position:relative; width:1200px; height:630px; overflow:hidden;
    background: radial-gradient(60% 85% at 0% 0%, #10382a 0%, rgba(6,13,9,0) 65%), var(--nuit); }
  .frank { position:absolute; left:470px; top:-8px; width:720px; height:720px; }
  .fondu-gauche { position:absolute; left:470px; top:0; width:300px; height:630px;
    background: linear-gradient(to right, var(--nuit) 0%, rgba(6,13,9,.85) 30%, rgba(6,13,9,0) 100%); }
  .fondu-bas { position:absolute; left:470px; right:0; bottom:0; height:170px;
    background: linear-gradient(to top, var(--nuit) 0%, rgba(6,13,9,0) 100%); }
  .lumiere { position:absolute; inset:0; mix-blend-mode:screen;
    background: radial-gradient(40% 55% at 104% 18%, rgba(47,209,127,.22) 0%, rgba(47,209,127,0) 100%); }
  .contenu { position:absolute; left:64px; top:52px; width:540px; }
  .marque { display:flex; align-items:center; gap:14px; font:700 28px/1 Poppins, sans-serif; color:var(--blanc); }
  .marque svg { width:54px; height:54px; }
  h1 { margin-top:46px; font:700 66px/1.04 Poppins, sans-serif; letter-spacing:-1px; color:var(--blanc); }
  h1 span { color:var(--vert); }
  p { margin-top:20px; max-width:450px; font:500 23px/1.38 Inter, sans-serif; color:var(--gris); }
  .action { position:absolute; left:64px; bottom:58px; display:flex; align-items:center; gap:14px;
    padding:17px 30px; border-radius:16px; background:var(--jaune); color:#0b1a10;
    font:700 27px/1 Poppins, sans-serif; box-shadow:0 0 0 6px rgba(255,212,59,.12), 0 14px 40px rgba(255,212,59,.22); }
  .action svg { width:26px; height:26px; }
  .nom { position:absolute; right:40px; bottom:40px; padding:12px 20px 13px; border-radius:14px;
    background:rgba(6,13,9,.74); border:1px solid rgba(47,209,127,.38); }
  .nom small { display:block; font:600 14px/1 Inter, sans-serif; letter-spacing:2px; text-transform:uppercase; color:var(--vert); }
  .nom strong { display:block; margin-top:6px; font:700 27px/1 Poppins, sans-serif; color:var(--blanc); }
</style></head>
<body><div class="scene">
  <img class="frank" src="frank.jpg" alt="">
  <div class="fondu-gauche"></div><div class="fondu-bas"></div><div class="lumiere"></div>
  <div class="contenu">
    <div class="marque">
      <svg viewBox="0 0 64 64"><rect x="2" y="2" width="60" height="60" rx="16" fill="#2fd17f"/>
        <path d="M14 46C22 24 38 16 50 17" fill="none" stroke="#04130B" stroke-opacity="0.5" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 7"/>
        <circle cx="14" cy="46" r="5" fill="#FFD43B"/><path d="M52 12 34 22l8 3 2 9z" fill="#04130B"/></svg>
      Smart TRAVEL
    </div>
    <h1>Partir étudier<br>ou travailler<br><span>à l'étranger</span></h1>
    <p>Les vraies démarches et les vrais montants en FCFA, étape par étape.</p>
  </div>
  <div class="action">Inscription gratuite
    <svg viewBox="0 0 24 24" fill="none" stroke="#0b1a10" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
  </div>
  <div class="nom"><small>Avec</small><strong>Frank Simo</strong></div>
</div></body></html>`;
  const page = join(travail, "apercu.html");
  writeFileSync(page, html);

  const png = join(travail, "apercu.png");
  const profil = join(travail, "profil");
  const r = spawnSync(EDGE, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--window-size=1200,630", "--virtual-time-budget=12000", "--run-all-compositor-stages-before-draw",
    "--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-first-run", "--no-default-browser-check",
    `--user-data-dir=${profil}`, `--screenshot=${png}`, pathToFileURL(page).href,
  ], { timeout: 90_000, encoding: "utf8" });
  if (!existsSync(png)) throw new Error(`Edge n'a pas rendu l'image : ${r.stderr || r.error || ""}`);

  const { width, height } = await sharp(png).metadata();
  if (width < 1200 || height < 630) throw new Error(`capture trop petite : ${width} × ${height}`);
  await sharp(png).extract({ left: 0, top: 0, width: 1200, height: 630 }).jpeg({ quality: 84, mozjpeg: true }).toFile(sortie);
  console.log(`apercu-inscription.jpg : ${Math.round(statSync(sortie).size / 1024)} Ko (photo : ${photo.split(/[\\/]/).pop()})`);
} finally {
  rmSync(travail, { recursive: true, force: true });
}
