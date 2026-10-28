import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { Suspense } from "react";
import { Toaster } from "sonner";
import { LucideProvider } from "lucide-react";
import "./globals.css";
import { Actualizador } from "@/components/pwa/actualizador";
import { TRAZO_ICONO } from "@/components/ui/icon";

// Tipografía de Nexo (`docs/marca/HANDOFF.md`, 28-oct-2026): familia ÚNICA,
// Schibsted Grotesk 400/500/600/700. Sustituye a Geist y a Geist Mono: ya no
// hay monoespaciada propia, y las cifras de datos tampoco son tabulares (ver globals.css).
//
// OJO, decisión revisable: hasta ahora las fuentes iban con `next/font/local`
// desde el paquete npm `geist` porque el 2026-10-11 un despliegue falló al no
// poder descargar Geist Mono de Google Fonts durante el build. Schibsted no
// tiene paquete npm en el repo y el handoff pide `next/font/google`, así que
// el build vuelve a depender de la red de Google. Si vuelve a fallar, el
// remedio es el mismo de entonces: copiar los woff2 al repo y `localFont`.
const nexoSans = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-nexo",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${nexoSans.variable} h-full antialiased`}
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
          <Actualizador />
        </Suspense>
      </body>
    </html>
  );
}
