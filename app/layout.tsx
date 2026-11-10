import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { LucideProvider } from "lucide-react";
import "./globals.css";
import { ActivarPulsado } from "@/components/layout/activar-pulsado";
import { Actualizador } from "@/components/pwa/actualizador";
import { Avisos } from "@/components/ui/avisos";
import { TRAZO_ICONO } from "@/components/ui/icon";

// Tipografía de Nexo (`docs/marca/HANDOFF.md`, 28-oct-2026): familia ÚNICA,
// Schibsted Grotesk 400/500/600/700. Sustituye a Geist y a Geist Mono: ya no
// hay monoespaciada propia, y las cifras de datos tampoco son tabulares (ver globals.css).
//
// LOCAL y no `next/font/google`: el 2026-10-11 un despliegue falló al no poder
// descargar una fuente de Google Fonts durante el build, y con Google el build
// vuelve a depender de su red. Los woff2 de `app/fonts/` son los mismos que
// servía `next/font/google` (sacados de su propio build, no descargados): la
// fuente VARIABLE (eje wght 400–900) en sus dos subconjuntos, latin y
// latin-ext, con los `unicode-range` que Google les pone.
//
// Dos `localFont` y no uno porque `next/font/local` no admite un
// `unicode-range` por fichero. Cada uno lleva el suyo en `declarations`, y
// `--font-nexo` los encadena en `globals.css`: primero latin, luego
// latin-ext. Solo el segundo lleva la familia de reserva ajustada (y
// system-ui): si la llevara el primero, sus métricas de Arial se quedarían
// con los glifos de latin-ext antes de llegar a su fichero.
const nexoLatin = localFont({
  src: "./fonts/schibsted-grotesk-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-nexo-latin",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});
const nexoLatinExt = localFont({
  src: "./fonts/schibsted-grotesk-latin-ext.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-nexo-latin-ext",
  display: "swap",
  // Solo hace falta si la página trae una letra de latin-ext: que no se precargue.
  preload: false,
  fallback: ["system-ui", "sans-serif"],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

// El dominio Supabase es el primer fetch en cada request autenticada;
// abrirle el túnel TCP/TLS antes ahorra ~100-200ms en mobile 4G.
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    // Deliberado: sin URL válida solo se pierde el `preconnect`, que es una
    // optimización. El fallo de verdad lo dará el cliente de Supabase.
    return null;
  }
})();

export const metadata: Metadata = {
  title: {
    // El nombre de la app del atleta es «Nexo» (decisión del dueño, 26-oct-2026).
    default: "Nexo",
    template: "%s · Nexo",
  },
  description: "Tus entrenos asignados por tu entrenador, en tu reloj.",
  applicationName: "Nexo",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      // PNG primero: es lo que entienden todos los navegadores y Android.
      { url: "/icon-nexo-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-nexo-512.png", sizes: "512x512", type: "image/png" },
      // El SVG y el .ico se quedan como extras (escritorio, navegadores modernos).
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    // iOS NO usa SVG para el icono de la pantalla de inicio: sin este PNG de
    // 180x180 acabaria poniendo una captura de la pagina como icono.
    // Con nombre de la marca: los PNG se sirven `immutable` un año
    // (next.config.ts), así que un logo nuevo exige un nombre nuevo. El
    // `/apple-touch-icon.png` de nombre fijo sigue en public/ (ya con el logo
    // de Nexo) para iOS cuando lo pide sin mirar el HTML.
    apple: [{ url: "/icon-nexo-180.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nexo",
    // Pantallas de arranque de iOS: sin ellas, al abrir la app instalada se ve
    // un blanco hasta que hidrata. Cada media query apunta a un tamano de iPhone.
    startupImage: [
      {
        url: "/splash/nexo-splash-1206x2622.png",
        media:
          "(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1320x2868.png",
        media:
          "(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1179x2556.png",
        media:
          "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1290x2796.png",
        media:
          "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1170x2532.png",
        media:
          "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1284x2778.png",
        media:
          "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1125x2436.png",
        media:
          "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1242x2688.png",
        media:
          "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-828x1792.png",
        media:
          "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-750x1334.png",
        media:
          "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/splash/nexo-splash-1242x2208.png",
        media:
          "(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  // La barra del sistema lleva el color de la marca (Noche), el mismo que el
  // `theme_color` del manifiesto y el fondo del icono (Nexo, 28-oct).
  themeColor: "#121A26",
  width: "device-width",
  initialScale: 1,
  // Permite al usuario hacer zoom (accesibilidad)
  maximumScale: 5,
  // Imprescindible para que env(safe-area-inset-*) devuelva algo distinto de 0
  // en modo standalone (notch e indicador de inicio del iPhone).
  viewportFit: "cover",
  // El teclado del móvil ENCOGE el contenido (y con él `dvh`) en vez de
  // taparlo: así el compositor del chat sube con el teclado (QA 9-nov, B-10).
  // Chrome Android lo respeta; Safari iOS lo ignora y ya redimensiona `dvh`.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${nexoLatin.variable} ${nexoLatinExt.variable} h-full antialiased`}
    >
      <head>
        {SUPABASE_HOST && (
          <>
            <link rel="preconnect" href={SUPABASE_HOST} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={SUPABASE_HOST} />
          </>
        )}
      </head>
      <body className="min-h-full flex flex-col bg-[color:var(--color-bg)] text-[color:var(--color-fg)]">
        {/* El trazo de la marca (1.75, el de `components/ui/icon`) para los
            iconos de lucide que siguen sin equivalente en el set de Nexo. En la
            RAÍZ y no en el layout de (app): así también lo llevan el acceso, el
            alta y las pantallas de error. Es solo el valor por defecto: quien
            pasa `strokeWidth` sigue mandando. */}
        <LucideProvider strokeWidth={TRAZO_ICONO}>
          <Suspense>
            {children}
          </Suspense>
        </LucideProvider>
        {/* Los avisos (sonner): dónde se posan y cómo se cierran, en `components/ui/avisos.tsx`. */}
        <Avisos />
        <Suspense>
          <Actualizador />
          <ActivarPulsado />
        </Suspense>
      </body>
    </html>
  );
}
