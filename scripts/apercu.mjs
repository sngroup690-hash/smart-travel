// Fabrique l'image d'aperçu des liens partagés (WhatsApp, Facebook, SMS) : public/apercu.jpg, 1200 × 630.
//   node scripts/apercu.mjs
// Charte des Smart : fond nuit, texte blanc, un seul vert lumineux, le jaune pour le point de départ.
// Ancienne image, gardée pour les liens déjà partagés : les pages utilisent public/apercu-inscription.jpg
// (Frank à l'image, scripts/apercu-inscription.mjs). Jamais « 7 jours gratuits » avant l'entrée (règle de Frank).

import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const sortie = fileURLToPath(new URL("../public/apercu.jpg", import.meta.url));
const POLICE = "Segoe UI, Arial, Helvetica, sans-serif";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="lueur" cx="50%" cy="-10%" r="90%">
      <stop offset="0" stop-color="#12402b"/>
      <stop offset="0.62" stop-color="#060d09"/>
    </radialGradient>
    <linearGradient id="carte" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#13221a"/>
      <stop offset="1" stop-color="#0c1711"/>
    </linearGradient>
    <linearGradient id="bouton" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3fe08e"/>
      <stop offset="1" stop-color="#2fd17f"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#060d09"/>
  <rect width="1200" height="630" fill="url(#lueur)"/>

  <!-- Logo et nom -->
  <g transform="translate(72 64)">
    <rect width="64" height="64" rx="17" fill="#2fd17f"/>
    <path d="M13 47C21 24 38 16 51 17" fill="none" stroke="#04130b" stroke-opacity="0.5" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 7"/>
    <circle cx="13" cy="47" r="5.5" fill="#ffd43b"/>
    <path d="M54 11 35 22l8.500 3 2 9.500z" fill="#04130b"/>
    <text x="84" y="43" font-family="${POLICE}" font-size="34" font-weight="700" fill="#f2f7f4">Smart TRAVEL</text>
  </g>

  <!-- Titre -->
  <text font-family="${POLICE}" font-weight="700" fill="#f2f7f4" font-size="68">
    <tspan x="72" y="246">Votre projet à l'étranger,</tspan>
    <tspan x="72" y="328" fill="#3fe08e">étape par étape.</tspan>
  </text>
  <text x="72" y="388" font-family="${POLICE}" font-size="29" fill="#9db0a5">Études, travail, langue, voyage : les vraies démarches,</text>
  <text x="72" y="428" font-family="${POLICE}" font-size="29" fill="#9db0a5">les vrais montants, les adresses de votre ville.</text>

  <!-- Billet du trajet -->
  <g transform="translate(72 472)">
    <rect width="1056" height="104" rx="24" fill="url(#carte)" stroke="#1f4a35" stroke-width="2"/>
    <text x="36" y="44" font-family="${POLICE}" font-size="17" fill="#9db0a5" letter-spacing="2">DÉPART</text>
    <text x="36" y="80" font-family="${POLICE}" font-size="31" font-weight="700" fill="#f2f7f4">Douala</text>
    <circle cx="232" cy="64" r="8" fill="#ffd43b"/>
    <path d="M250 64 Q380 -6 510 64" fill="none" stroke="#3fe08e" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 13"/>
    <path d="M396 20 372 34l11 4 3 12z" fill="#3fe08e"/>
    <circle cx="528" cy="64" r="8" fill="#3fe08e"/>
    <text x="556" y="44" font-family="${POLICE}" font-size="17" fill="#9db0a5" letter-spacing="2">ARRIVÉE</text>
    <text x="556" y="80" font-family="${POLICE}" font-size="31" font-weight="700" fill="#f2f7f4">Montréal</text>
    <rect x="764" y="24" width="256" height="56" rx="16" fill="url(#bouton)"/>
    <text x="892" y="61" text-anchor="middle" font-family="${POLICE}" font-size="24" font-weight="700" fill="#04130b">Inscription gratuite</text>
  </g>
</svg>`;

await sharp(Buffer.from(svg), { density: 96 }).resize(1200, 630).jpeg({ quality: 88, mozjpeg: true }).toFile(sortie);
console.log(`apercu.jpg : ${Math.round(statSync(sortie).size / 1024)} Ko`);
