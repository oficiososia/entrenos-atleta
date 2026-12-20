import { execSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

import { CABECERAS_DE_LA_PAGINA_PUBLICA, CABECERAS_DE_SEGURIDAD } from "./lib/seguridad/cabeceras";
import { MARCA_DE_ESTE_REPO, MARCA_POR_DEFECTO, marcaDelEntorno } from "./marcas";

/**
 * La MARCA de este despliegue (`marcas/`): `NEXT_PUBLIC_MARCA` o la de este repo. Un id
 * que no existe LANZA aquí y tumba el build, antes de compilar nada.
 */
const MARCA = marcaDelEntorno(process.env.NEXT_PUBLIC_MARCA || MARCA_DE_ESTE_REPO);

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

/**
 * Las capturas reales del asistente de Integraciones que haya en
 * `public/tutorial/` (`<pantalla>.png`, ver `lib/integraciones/tutorial.ts`):
 * se leen al compilar para que dejar una imagen ahí la sustituya a la
 * ilustración sin tocar código. Sin carpeta, ninguna.
 */
function capturasDelTutorial(): string {
  try {
    return readdirSync(join(process.cwd(), "public", "tutorial")).join(",");
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  // Cache Components (Next 16): habilita la directiva `'use cache'`,
  // `cacheTag` / `cacheLife` / `revalidateTag`.
  cacheComponents: true,

  // Next 16.3+ pide decidir el Partial Prefetching junto a Cache Components.
  // `false` conserva el prefetch de antes (por enlace), el que la app tenía
  // con 16.2; activarlo cambia qué se precarga y hay que probarlo aparte.
  partialPrefetching: false,

  env: {
    NEXT_PUBLIC_APP_VERSION: versionDeLaApp(),
    NEXT_PUBLIC_TUTORIAL_CAPTURAS: capturasDelTutorial(),
    // Normalizada (vacía = Nexo), para que servidor y cliente lean el mismo kit.
    NEXT_PUBLIC_MARCA: MARCA.id,
  },

  // Bundle JS más pequeño: tree-shaking agresivo de paquetes con muchos
  // named exports. `lucide-react` ya está optimizado por defecto en Next 16,
  // pero añadir `sonner` evita arrastrar utilidades no usadas.
  experimental: {
    optimizePackageImports: ["sonner", "lucide-react"],
    // VOLVER A UNA PESTAÑA YA VISTA, SIN PEDIRLA OTRA VEZ (14-nov-2026, carga).
    // Por defecto (`dynamic: 0`) cada toque en la barra volvía a pedir la
    // pantalla entera al servidor —y con ella todas sus lecturas de Supabase—
    // aunque se hubiera visto hacía cinco segundos. Con 30 s, ir de «Hoy» a
    // «Calendario» y volver pinta al instante lo ya leído: menos espera y
    // MENOS lecturas a la base (plan Nano). No se queda viejo: toda acción que
    // escribe hace `revalidatePath` (y eso vacía esta caché), «Tirar para
    // recargar» y `RefrescarAlVolver` siguen pidiendo datos frescos, y pasado
    // ese medio minuto se vuelve a pedir como antes.
    staleTimes: { dynamic: 30 },
    // SIN caché persistente de Turbopack en `next build` (11-nov-2026). Viene
    // encendida por defecto desde Next 16.3 y Vercel restaura `.next/cache`
    // entre despliegues. El despliegue de 1623ef5 salió con el `app/globals.css`
    // de 0ac65dc compilado (sin `--radio-*`, `--control-*`, `.concentrica` ni
    // `.diana`) y con las utilidades de Tailwind y los CSS Modules ya nuevos:
    // la tira de días en pico, el segmentado seleccionado tapado por su
    // pastilla y los avisos cuadrados, solo en producción. Un `next build`
    // limpio del mismo commit sale bien. Cada build parte de cero; el
    // guardián `scripts/comprobar-css-del-build.mjs` (en `npm run build`)
    // tumba el build si vuelve a faltar algo de `globals.css`.
    turbopackFileSystemCacheForBuild: false,
  },

  // La pantalla de actividades vivió en `/strava` hasta el 24-oct-2026 (la
  // integración se retiró). Un enlace viejo —un aviso push ya entregado, un
  // marcador— lleva a la de ahora en vez de a un 404. Los ids de actividad de
  // entonces ya no existen: van a la lista, no a un detalle.
  async redirects() {
    return [
      { source: "/strava", destination: "/actividades", permanent: true },
      // «Mi semana» dejó de ser una sección propia: su formulario vive en Ajustes.
      { source: "/mi-semana", destination: "/ajustes/disponibilidad", permanent: true },
      { source: "/strava/:resto*", destination: "/actividades", permanent: true },
      // `/tramos` e `/instalaciones` se unieron en «Dónde entrenar» el 26-oct-2026.
      { source: "/tramos", destination: "/donde-entrenar?en=aire-libre", permanent: true },
      {
        source: "/instalaciones",
        has: [{ type: "query", key: "tipo", value: "(?<tipo>piscina|gimnasio|pista-atletismo)" }],
        destination: "/donde-entrenar?en=interior&tipo=:tipo",
        permanent: true,
      },
      { source: "/instalaciones", destination: "/donde-entrenar?en=interior", permanent: true },
      // «Mi perfil» se unió a «Ajustes» el 28-oct-2026 (rebranding de Nexo): la
      // quinta pestaña es Ajustes y todo lo que tenía Perfil vive allí.
      { source: "/perfil", destination: "/ajustes", permanent: true },
    ];
  },

  // Los iconos que el navegador pide por NOMBRE FIJO, sin mirar el HTML, van
  // a los de la marca. En Nexo no hace falta: los de `public/` ya son suyos.
  async rewrites() {
    if (MARCA.id === MARCA_POR_DEFECTO) return [];
    return {
      beforeFiles: [
        { source: "/apple-touch-icon.png", destination: MARCA.iconos.apple180 },
        { source: "/favicon.ico", destination: MARCA.iconos.favicon },
      ],
    };
  },

  // Cabeceras de seguridad y de caché de los assets estáticos del PWA.
  async headers() {
    return [
      // SEGURIDAD (lib/seguridad/cabeceras.ts; SEGURIDAD-FORMULARIO.md S-10): en todas las rutas.
      { source: "/:path*", headers: [...CABECERAS_DE_SEGURIDAD] },
      // La página pública y su API: sin Referer (la ficha va en la URL). Va después y la pisa.
      { source: "/preparar/:path*", headers: [...CABECERAS_DE_LA_PAGINA_PUBLICA] },
      { source: "/api/preparar/:path*", headers: [...CABECERAS_DE_LA_PAGINA_PUBLICA] },
      // La página para quien anima (F6): la ficha también va en la URL.
      { source: "/animar/:path*", headers: [...CABECERAS_DE_LA_PAGINA_PUBLICA] },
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
        // Iconos PNG del PWA (icon-nexo-192, icon-nexo-512, icon-nexo-maskable-512,
        // icon-nexo-180).
        // Son inmutables: si cambia el logo, cambia el nombre del fichero.
        source: "/:icon(icon-.*\\.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // Los iconos de las marcas que no son Nexo (`public/marcas/<id>/`):
        // un día, sin `immutable`, porque mientras un kit es provisional sus
        // iconos cambian sin cambiar de nombre.
        source: "/marcas/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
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
