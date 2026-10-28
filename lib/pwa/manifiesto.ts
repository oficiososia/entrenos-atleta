/**
 * El MANIFIESTO de la app instalable, en un solo sitio. Lo sirve
 * `app/manifest.webmanifest/route.ts` (arranca en `/`).
 *
 * El `id` es `/`: es la identidad de la app instalada; no se cambia, o las
 * instalaciones que ya existen pasarían a ser otra app.
 */

export function manifiesto(startUrl = "/") {
  return {
    id: "/",
    name: "Nexo",
    short_name: "Nexo",
    description: "Tus entrenos asignados por tu entrenador, en tu reloj.",
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // Noche: el splash de la PWA es el fondo de la marca (Nexo, 28-oct).
    background_color: "#121A26",
    theme_color: "#121A26",
    lang: "es",
    categories: ["fitness", "health", "sports"],
    icons: [
      { src: "/icon-nexo-192.png", type: "image/png", sizes: "192x192", purpose: "any" },
      { src: "/icon-nexo-512.png", type: "image/png", sizes: "512x512", purpose: "any" },
      { src: "/icon-nexo-maskable-512.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any", purpose: "any" },
      { src: "/icon-maskable.svg", type: "image/svg+xml", sizes: "any", purpose: "maskable" },
    ],
  };
}

export function respuestaManifiesto(startUrl: string, cacheControl: string): Response {
  return new Response(JSON.stringify(manifiesto(startUrl)), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": cacheControl },
  });
}
