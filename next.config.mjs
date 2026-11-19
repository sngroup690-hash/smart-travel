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
      { urlPattern: ({ url }) => url.hostname.endsWith(".supabase.co"), handler: "NetworkOnly" },
      { urlPattern: ({ url }) => url.pathname.startsWith("/api/"), handler: "NetworkOnly" },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

export default withPWA(nextConfig);
