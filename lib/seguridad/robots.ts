import type { MetadataRoute } from "next";

/**
 * EL `robots.txt` de Nexo (6-dic-2026, copia y rastreo). Puro; lo sirve
 * `app/robots.ts`.
 *
 *   · Los RASTREADORES QUE ENTRENAN IA, fuera de todo: la guía y el formulario
 *     no son material de entrenamiento. Solo los que se identifican y lo
 *     respetan; el que mienta lo frenan las cabeceras (`noindex`), BotID y los
 *     topes. NO entran aquí los de vista previa al compartir (WhatsApp,
 *     `facebookexternalhit`, Twitterbot…), que la campaña necesita.
 *   · Los demás: `/api/` no se rastrea. Las páginas con la FICHA en la URL NO
 *     se listan aquí a propósito: un `Disallow` impide leer su `noindex` y el
 *     buscador podría enseñar la dirección sin contenido; con el `noindex`
 *     (metadatos y `X-Robots-Tag`, `cabeceras.ts`) no la enseña nunca.
 */
export const RASTREADORES_DE_IA: readonly string[] = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "PerplexityBot",
  "Bytespider",
  "meta-externalagent",
  "Amazonbot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "omgili",
  "img2dataset",
];

export function reglasDeRobots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: [...RASTREADORES_DE_IA], disallow: "/" },
      { userAgent: "*", allow: "/", disallow: "/api/" },
    ],
  };
}
