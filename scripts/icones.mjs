// Fabrique les icônes de l'application à partir d'un seul dessin :
//   node scripts/icones.mjs
// Logo : carré arrondi vert, trajectoire en pointillés, point de départ jaune, avion blanc.

import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const VERT = "#17B56A";
const JAUNE = "#FFD43B";
const BLANC = "#04130B";

const dessin = `
  <path d="M14 46C22 24 38 16 50 17" fill="none" stroke="${BLANC}" stroke-opacity="0.5" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 7"/>
  <circle cx="14" cy="46" r="5" fill="${JAUNE}"/>
  <path d="M52 12 34 22l8 3 2 9z" fill="${BLANC}"/>`;

// Icône normale : carré aux coins arrondis.
const normale = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="2" y="2" width="60" height="60" rx="16" fill="${VERT}"/>${dessin}
</svg>`;

// Icône « masquable » (Android la découpe en rond) : fond plein, dessin réduit au centre.
const masquable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${VERT}"/>
  <g transform="translate(32 32) scale(0.68) translate(-32 -32)">${dessin}</g>
</svg>`;

const dossier = new URL("../public/icones/", import.meta.url);
await mkdir(dossier, { recursive: true });
await writeFile(new URL("icone.svg", dossier), normale);

const sorties = [
  ["icone-192.png", normale, 192],
  ["icone-512.png", normale, 512],
  ["icone-masquable-512.png", masquable, 512],
  ["apple-touch-icon.png", masquable, 180],
];

for (const [nom, svg, taille] of sorties) {
  const image = await sharp(Buffer.from(svg), { density: 600 }).resize(taille, taille).png().toBuffer();
  await writeFile(new URL(nom, dossier), image);
  console.log(`${nom} : ${taille} px`);
}
