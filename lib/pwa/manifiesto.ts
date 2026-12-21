/**
 * El MANIFIESTO de la app instalable, en un solo sitio. Lo sirve
 * `app/manifest.webmanifest/route.ts` (arranca en `/`).
 *
 * El `id` es `/`: es la identidad de la app instalada; no se cambia, o las
 * instalaciones que ya existen pasarían a ser otra app.
 *
 * Colores e iconos: del KIT DE MARCA de este despliegue (`marcas/`).
 */
import { marca } from "@/marcas";
import { DESCRIPCION_DE_LA_APP } from "@/lib/intervals-icu/textos-del-reloj";

export function manifiesto(startUrl = "/") {
  return {
    id: "/",
    name: "Nexo",
    short_name: "Nexo",
    // Cierta con el reloj automático y sin él (lib/intervals-icu/textos-del-reloj.ts).
    description: DESCRIPCION_DE_LA_APP,
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // La tinta de la marca (en Nexo, Noche): el splash de la PWA es su fondo.
    background_color: marca.colores.tinta,
    theme_color: marca.colores.tinta,
    lang: "es",
    categories: ["fitness", "health", "sports"],
    icons: [
      { src: marca.iconos.png192, type: "image/png", sizes: "192x192", purpose: "any" },
      { src: marca.iconos.png512, type: "image/png", sizes: "512x512", purpose: "any" },
      { src: marca.iconos.maskable512, type: "image/png", sizes: "512x512", purpose: "maskable" },
      { src: marca.iconos.svg, type: "image/svg+xml", sizes: "any", purpose: "any" },
      { src: marca.iconos.svgMaskable, type: "image/svg+xml", sizes: "any", purpose: "maskable" },
    ],
  };
}

export function respuestaManifiesto(startUrl: string, cacheControl: string): Response {
  return new Response(JSON.stringify(manifiesto(startUrl)), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": cacheControl },
  });
}
