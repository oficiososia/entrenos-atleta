/**
 * El MANIFIESTO de la app instalable, en un solo sitio. Lo sirven
 * `app/manifest.webmanifest/route.ts` (el de siempre, arranca en `/`) y
 * `app/alta/[codigo]/manifest.webmanifest/route.ts` (el del enlace de alta:
 * arranca en ese alta, para que al abrir la app instalada siga donde se quedó).
 *
 * El `id` es SIEMPRE `/`: es la identidad de la app instalada, y con el mismo
 * id las dos variantes son la misma app (solo cambia por dónde arranca).
 */

export function manifiesto(startUrl = "/") {
  return {
    id: "/",
    name: "Entrenos · Atleta",
    short_name: "Entrenos",
    description: "Tus entrenos asignados por tu entrenador, con conexion a Strava.",
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAFAFA",
    theme_color: "#0F172A",
    lang: "es",
    categories: ["fitness", "health", "sports"],
    icons: [
      { src: "/icon-192.png", type: "image/png", sizes: "192x192", purpose: "any" },
      { src: "/icon-512.png", type: "image/png", sizes: "512x512", purpose: "any" },
      { src: "/icon-maskable-512.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any", purpose: "any" },
      { src: "/icon-maskable.svg", type: "image/svg+xml", sizes: "any", purpose: "maskable" },
    ],
  };
}

/** Por dónde arranca la app instalada desde un enlace de alta. `?app=1` le dice a la página que viene de la app. */
export function inicioDelAlta(codigo: string): string {
  return `/alta/${encodeURIComponent(codigo.toLowerCase())}?app=1`;
}

export function respuestaManifiesto(startUrl: string, cacheControl: string): Response {
  return new Response(JSON.stringify(manifiesto(startUrl)), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": cacheControl },
  });
}
