// Contrôles automatiques (19/11/2026) : ils tournent avant chaque construction (npm run build), sur le PC comme sur Vercel.
// Sur Vercel, les dossiers supabase/ et data/langues/sujets ne sont pas envoyés (.vercelignore) : les contrôles qui les
// lisent ne tournent que sur le PC.
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const SUR_VERCEL = Boolean(process.env.VERCEL);
const LISENT_DES_FICHIERS = [
  "lib/travel/guide.test.ts",
  "lib/travel/parrainage.test.ts",
  "lib/travel/langues/sujets.test.ts",
  "lib/travel/langues/formats.test.ts",
  "lib/travel/langues/jeu/contenu.test.ts",
];

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: { exclude: [...configDefaults.exclude, ...(SUR_VERCEL ? LISENT_DES_FICHIERS : [])] },
});
