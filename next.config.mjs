import withPWAInit from "@ducanh2912/next-pwa";

// Application installable et utilisable sans réseau (section 3).
// Le « service worker » n'est fabriqué qu'à la construction, pas en développement.
const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: false,
  // la vidéo d'explication (plusieurs Mo) ne part pas dans la copie hors connexion
  publicExcludes: ["!noprecache/**/*", "!videos/**/*", "!drapeaux/**/*", "!i18n/**/*"],
  fallbacks: {
    document: "/hors-ligne",
  },
  // Les données privées et l'IA ne passent jamais par le cache du navigateur :
  // la copie hors connexion est gérée par l'application elle-même (lib/offline.ts).
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      // la base : chez Supabase avant le 07/12/2026, sur notre serveur (base.smartbookcm.com) depuis
      { urlPattern: ({ url }) => url.hostname === "base.smartbookcm.com" || url.hostname.endsWith(".supabase.co"), handler: "NetworkOnly" },
      { urlPattern: ({ url }) => url.pathname.startsWith("/api/"), handler: "NetworkOnly" },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [],
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  // Protections du navigateur (19/11/2026) : aucun autre site ne peut afficher Smart TRAVEL dans une fenêtre piégée
  // (seuls nos propres sites le peuvent), le navigateur ne devine jamais le type d'un fichier, et l'adresse complète
  // des pages n'est pas transmise aux autres sites. Micro, caméra et position restent permis à Smart TRAVEL lui-même.
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://smartbookcm.com https://*.smartbookcm.com" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default withPWA(nextConfig);
