/**
 * media.ts — La DEMOSTRACIÓN de un ejercicio: qué se pinta para enseñar cómo se hace.
 *
 * Sale de lo que ya hay en la base: `strength_exercises.code` y `media_url`
 * (columna nullable desde el catálogo v2). No pide columnas nuevas: funciona
 * igual antes y después de cambiar la media del catálogo.
 *
 * Convención de nuestra media (ver `entrenos-archivo/2026-12-21-videos-ejercicios`):
 *   strength-media/<code>/loop.mp4    bucle sin audio, ≤ 1 MB
 *   strength-media/<code>/poster.webp primer fotograma, para pintar al instante
 * Con esa forma, el póster se deduce del vídeo y el crédito (`CREDITOS`) se
 * aplica. Cualquier otra URL (una foto suelta, un vídeo que suba el
 * entrenador) se pinta tal cual, sin póster deducido ni crédito inventado.
 *
 * PURO: lo prueba `media.test.ts`.
 */

import { CREDITOS, type CreditoDeMedia } from "./creditos";

export interface MediaDelEjercicio {
  tipo: "video" | "imagen";
  /** El vídeo o la imagen. */
  src: string;
  /** Imagen fija que se ve mientras carga el vídeo (o si no puede reproducirse). */
  poster: string | null;
  /** Autor y licencia, cuando la media es nuestra y la licencia pide citarla. */
  credito: CreditoDeMedia | null;
}

const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const NUESTRO_BUCLE = /\/strength-media\/([a-z0-9_]+)\/loop\.(mp4|webm)$/i;

function rutaDe(url: string): string | null {
  try {
    return new URL(url).pathname;
  } catch {
    return null;
  }
}

export function mediaDelEjercicio(
  ejercicio:
    { code?: string | null; media_url?: string | null } | null | undefined,
): MediaDelEjercicio | null {
  const url = ejercicio?.media_url?.trim();
  if (!url) return null;
  const ruta = rutaDe(url);
  if (ruta == null || !/^https?:/i.test(url)) return null;

  if (!VIDEO.test(ruta))
    return { tipo: "imagen", src: url, poster: null, credito: null };

  const nuestro = NUESTRO_BUCLE.exec(ruta);
  // El crédito solo si el bucle es el del MISMO ejercicio: un `code` que apunte
  // a la carpeta de otro (p. ej. press_banca_velocidad → press_banca) cita al
  // dueño de esa carpeta.
  const carpeta = nuestro?.[1] ?? null;
  return {
    tipo: "video",
    src: url,
    poster: carpeta
      ? url.replace(/loop\.(mp4|webm)(\?.*)?$/i, "poster.webp")
      : null,
    credito: carpeta ? (CREDITOS[carpeta] ?? null) : null,
  };
}

/** «Vídeo: Goulart · wger.de · CC BY-SA 4.0 (recortado)». */
export function textoDelCredito(c: CreditoDeMedia): string {
  const que = c.cambio === "recortado" ? "Vídeo" : "Dibujo";
  return `${que}: ${c.autor} · ${c.sitio} · ${c.licencia} (${c.cambio})`;
}
