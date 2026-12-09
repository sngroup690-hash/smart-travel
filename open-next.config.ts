import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Mise en ligne chez Cloudflare (08/12/2026) : Vercel mettait les sites en pause (limite gratuite dépassée).
// « npm run build » lance la construction Cloudflare (réglage par défaut de Cloudflare : rien à changer).
export default { ...defineCloudflareConfig(), buildCommand: "npx vitest run && npx next build" };
