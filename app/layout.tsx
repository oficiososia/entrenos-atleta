import type { Metadata, Viewport } from "next";
import { DESCRIPCION_DE_LA_APP } from "@/lib/intervals-icu/textos-del-reloj";
import localFont from "next/font/local";
import { Suspense } from "react";
import { LucideProvider } from "lucide-react";
import "./globals.css";
import "@/marcas/fuentes.css";
import { ActivarPulsado } from "@/components/layout/activar-pulsado";
import { Actualizador } from "@/components/pwa/actualizador";
import { TemaVivo } from "@/components/tema/tema-vivo";
import { Avisos } from "@/components/ui/avisos";
import { TRAZO_ICONO } from "@/components/ui/icon";
import { BARRAS_DEL_TEMA } from "@/lib/tema/barras";
import { guionDelTema } from "@/lib/tema/tema";
import { arranqueDe } from "@/marcas/arranque";
import { cssDeMarca, marca } from "@/marcas";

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
  // Nexo va en la letra del sistema desde el 23-dic (`marcas/nexo/kit.ts`):
  // que no se precargue una fuente que nadie pinta.
  preload: false,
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
  description: DESCRIPCION_DE_LA_APP,
  applicationName: "Nexo",
  manifest: "/manifest.webmanifest",
  // Los iconos son del KIT DE MARCA (`marcas/<id>/kit.ts`). Los PNG se
  // sirven `immutable` un año (next.config.ts): un logo nuevo exige un nombre
  // de fichero nuevo.
  icons: {
    icon: [
      // PNG primero: es lo que entienden todos los navegadores y Android.
      { url: marca.iconos.png192, sizes: "192x192", type: "image/png" },
      { url: marca.iconos.png512, sizes: "512x512", type: "image/png" },
      // El SVG y el favicon se quedan como extras (escritorio, navegadores modernos).
      { url: marca.iconos.svg, type: "image/svg+xml" },
      { url: marca.iconos.favicon, sizes: "any" },
    ],
    // iOS NO usa SVG para el icono de la pantalla de inicio: sin este PNG de
    // 180x180 acabaria poniendo una captura de la pagina como icono. El
    // `/apple-touch-icon.png` de nombre fijo lo reescribe next.config.ts al
    // de la marca.
    apple: [{ url: marca.iconos.apple180, sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nexo",
    // Pantallas de arranque de iOS: sin ellas, al abrir la app instalada se ve
    // un blanco hasta que hidrata. Los tamaños de iPhone, en `marcas/arranque.ts`.
    startupImage: arranqueDe(marca.arranque),
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  // La barra del sistema lleva el FONDO de la app en el tema que se esté
  // viendo (23-dic, `lib/tema/tema.ts`). Estas dos siguen al sistema; con el
  // tema elegido a mano, el guion del `<head>` pone delante la suya.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BARRAS_DEL_TEMA.light },
    { media: "(prefers-color-scheme: dark)", color: BARRAS_DEL_TEMA.dark },
  ],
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
      // La marca de este despliegue (`NEXT_PUBLIC_MARCA`): el `<style>` de
      // abajo pisa las `--marca-*` de globals.css bajo este atributo.
      data-marca={marca.id}
      className={`${nexoLatin.variable} ${nexoLatinExt.variable} h-full antialiased`}
      // El tema (`data-theme`, `data-tema`) lo pone el guion de abajo antes de
      // que React hidrate: que no lo tome por un desajuste.
      suppressHydrationWarning
    >
      <head>
        {/* EL TEMA (`lib/tema/tema.ts`): lee la cookie y pone `data-theme` en
            `<html>` antes del primer pintado, sin destello. En línea y lo
            primero del `<head>`: nada se pinta hasta que corre. */}
        <script dangerouslySetInnerHTML={{ __html: guionDelTema(BARRAS_DEL_TEMA) }} />
        {/* Las primitivas del KIT DE MARCA (`marcas/index.ts`). En Nexo repiten
            los valores de serie de globals.css; en otra marca, los suyos. */}
        <style id="kit-de-marca">{cssDeMarca(marca)}</style>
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
          {/* Sigue al sistema en vivo cuando el tema es «Sistema». */}
          <TemaVivo barras={BARRAS_DEL_TEMA} />
          <Actualizador />
          <ActivarPulsado />
        </Suspense>
      </body>
    </html>
  );
}
