import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { Toaster } from "sonner";
import "./globals.css";
import { Actualizador } from "@/components/pwa/actualizador";
import { PuertaDeInstalar } from "@/components/pwa/puerta-de-instalar";
import { SCRIPT_SIN_PUERTA } from "@/lib/pwa/puerta";

// Fuentes servidas desde el repo, no desde Google. El 2026-10-11 un despliegue
// de Vercel falló porque el build no pudo descargar Geist Mono de Google Fonts
// («next/font/google queries have exactly one entry»): con `next/font/google`
// cada build depende de la red de Google, y su caída tumba el despliegue
// aunque el código esté bien. Los ficheros salen del paquete npm `geist`
// (los mismos woff2 que publica Vercel) y `next/font/local` los copia al
// build, así que el build no sale a la red.
//
// Se usa `localFont` sobre los ficheros del paquete y no sus exports
// `GeistSans`/`GeistMono` porque estos fijan las opciones (precargan las dos)
// y la mono debe ir sin precarga (ver abajo). Son las fuentes VARIABLES
// (pesos 100-900), así que cubren los 400-700 que se pedían a Google: el
// resultado visual es el mismo. Lo que cambia es el tamaño: Google servía
// recortado al subconjunto latino y el paquete trae el juego completo
// (~70 KB por fuente en vez de ~25 KB).
const geistSans = localFont({
  src: "../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
  // Reduce el CLS aplicando métricas del fallback más cercanas a Geist.
  adjustFontFallback: "Arial",
});

const geistMono = localFont({
  src: "../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  // Sin precarga, A PROPÓSITO. Medido en las nueve pantallas: la mono solo
  // llega a pintar algo en dos —las iniciales de los días en /calendario y una
  // etiqueta en /objetivos— y en «Hoy» únicamente en la pantalla de error.
  // Precargada, viajaba en la ruta crítica de las nueve (con Google eran
  // 23.108 B, un ~10% de la primera carga) para no verse. Así baja solo donde
  // una regla la reclama y, con `display: swap`, mientras tanto se lee en la
  // mono del sistema. `adjustFontFallback` no aplica: no es la fuente del cuerpo.
  adjustFontFallback: false,
  preload: false,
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
    default: "Entrenos · Atleta",
    template: "%s · Entrenos",
  },
  description: "Tus entrenos asignados por tu entrenador y conexion con Strava.",
  applicationName: "Entrenos · Atleta",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      // PNG primero: es lo que entienden todos los navegadores y Android.
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // El SVG y el .ico se quedan como extras (escritorio, navegadores modernos).
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    // iOS NO usa SVG para el icono de la pantalla de inicio: sin este PNG de
    // 180x180 acabaria poniendo una captura de la pagina como icono.
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Entrenos",
    // Pantallas de arranque de iOS: sin ellas, al abrir la app instalada se ve
    // un blanco hasta que hidrata. Cada media query apunta a un tamano de iPhone.
    startupImage: [
      {
        url: "/splash/apple-splash-1206x2622.png",
        media:
          "(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1320x2868.png",
        media:
          "(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1179x2556.png",
        media:
          "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1290x2796.png",
        media:
          "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1170x2532.png",
        media:
          "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1284x2778.png",
        media:
          "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1125x2436.png",
        media:
          "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1242x2688.png",
        media:
          "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-828x1792.png",
        media:
          "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-750x1334.png",
        media:
          "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)",
      },
      {
        url: "/splash/apple-splash-1242x2208.png",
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAFAFA" },
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
  ],
  width: "device-width",
  initialScale: 1,
  // Permite al usuario hacer zoom (accesibilidad)
  maximumScale: 5,
  // Imprescindible para que env(safe-area-inset-*) devuelva algo distinto de 0
  // en modo standalone (notch e indicador de inicio del iPhone).
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // El script de abajo puede poner `data-sin-puerta` antes de hidratar.
      suppressHydrationWarning
    >
      <head>
        {/* Antes de pintar: ¿se esconde la puerta de instalar? (lib/pwa/puerta.ts) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_SIN_PUERTA }} />
        {SUPABASE_HOST && (
          <>
            <link rel="preconnect" href={SUPABASE_HOST} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={SUPABASE_HOST} />
          </>
        )}
      </head>
      <body className="min-h-full flex flex-col bg-[color:var(--color-bg)] text-[color:var(--color-fg)]">
        <Suspense>
          {children}
        </Suspense>
        <Toaster
          richColors
          closeButton
          position="bottom-right"
          toastOptions={{
            classNames: {
              toast:
                "!bg-[color:var(--color-surface)] !border-[color:var(--color-border)] !text-[color:var(--color-fg)]",
            },
          }}
        />
        <Suspense>
          <PuertaDeInstalar />
          <Actualizador />
        </Suspense>
      </body>
    </html>
  );
}
