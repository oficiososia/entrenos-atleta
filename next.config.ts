import { execSync } from "node:child_process";
import type { NextConfig } from "next";

/**
 * La versión que viaja dentro del service worker y se enseña en /ajustes
 * (`lib/pwa/version.ts`): `APP_VERSION` si se fija a mano, si no el sha corto
 * del commit (Vercel lo da en `VERCEL_GIT_COMMIT_SHA`; en local, git). Que
 * cambie en cada despliegue es lo que hace que la app instalada se actualice.
 */
function versionDeLaApp(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return `local-${Date.now().toString(36)}`;
  }
}

const nextConfig: NextConfig = {
  // Cache Components (Next 16): habilita la directiva `'use cache'`,
  // `cacheTag` / `cacheLife` / `revalidateTag`. Los helpers cacheados
  // del feed Strava viven en `lib/strava/cached-queries.ts` y son
  // por-atleta (tag `strava:athlete:<id>`).
  cacheComponents: true,

  // Next 16.3+ pide decidir el Partial Prefetching junto a Cache Components.
  // `false` conserva el prefetch de antes (por enlace), el que la app tenía
  // con 16.2; activarlo cambia qué se precarga y hay que probarlo aparte.
  partialPrefetching: false,

  env: { NEXT_PUBLIC_APP_VERSION: versionDeLaApp() },

  // Bundle JS más pequeño: tree-shaking agresivo de paquetes con muchos
  // named exports. `lucide-react` ya está optimizado por defecto en Next 16,
  // pero añadir `sonner` evita arrastrar utilidades no usadas.
  experimental: {
    optimizePackageImports: ["sonner", "lucide-react"],
  },

  // Soporta avatares/fotos remotas de Strava si en el futuro usamos
  // <Image src="https://..." /> (mapa de polyline incluido).
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.cloudfront.net" },
      { protocol: "https", hostname: "dgalywyr863hv.cloudfront.net" },
      { protocol: "https", hostname: "strava-photos.s3.amazonaws.com" },
    ],
  },

  // Cabeceras de cache para assets estáticos del PWA.
  async headers() {
    return [
      {
        // `icon.svg` e `icon-maskable.svg`: los dos los pide el manifest y los
        // dos los guarda el service worker. La regla de abajo solo cubre los
        // PNG, así que sin este comodín el maskable se servía con
        // `max-age=0, must-revalidate` (el defecto de Vercel para /public).
        source: "/:icon(icon.*\\.svg)",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, immutable" }],
      },
      {
        // El navegador lo pide por su nombre fijo aunque no esté en el HTML.
        // Un día, sin `immutable`: puede cambiar sin cambiar de nombre.
        source: "/favicon.ico",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        // Iconos PNG del PWA (icon-192, icon-512, icon-maskable-512).
        // Son inmutables: si cambia el logo, cambia el nombre del fichero.
        source: "/:icon(icon-.*\\.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // iOS lo pide por su nombre fijo; cachear un año.
        source: "/apple-touch-icon.png",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // Splash screens de iOS: pesados y nunca cambian sin renombrar.
        source: "/splash/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // `/manifest.webmanifest` y `/sw.js` ponen sus propias cabeceras en su
      // ruta (`app/manifest.webmanifest/route.ts`, `app/sw.js/route.ts`).
    ];
  },
};

export default nextConfig;
