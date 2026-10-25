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
    name: "Entrenos · Atleta",
    short_name: "Entrenos",
    description: "Tus entrenos asignados por tu entrenador, en tu reloj.",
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

export function respuestaManifiesto(startUrl: string, cacheControl: string): Response {
  return new Response(JSON.stringify(manifiesto(startUrl)), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": cacheControl },
  });
}
