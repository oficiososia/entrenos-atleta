/**
 * media.ts — La DEMOSTRACIÓN de un ejercicio: qué se pinta para enseñar cómo se hace.
 *
 * Sale de lo que ya hay en la base: `strength_exercises.code` y `media_url`
 * (columna nullable desde el catálogo v2). No pide columnas nuevas: funciona
 * igual antes y después de cambiar la media del catálogo.
 *
 * La media la sube el ENTRENADOR desde su app (`uploadGymExerciseMedia`), que
 * la guarda en `strength-media/<code>/…` con el nombre que toque: sirve
 * CUALQUIER ruta pública http(s), sea vídeo (mp4, webm, mov, m4v) o foto (jpg,
 * png, webp, avif…). Una foto se pinta fija.
 *
 * El crédito solo se pinta para los bucles que le dejamos preparados (wger y
 * Everkinetic, CC BY-SA, ver `entrenos-archivo/2026-12-21-videos-ejercicios`).
 * Se llaman `<carpeta>.cc-by-sa.mp4` y la app del entrenador conserva ESE
 * nombre al subirlos (lo demás lo renombra a `media.<ext>`), así que el nombre
 * del fichero dice de quién es. Lo que grabe el entrenador va sin crédito.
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
/** `…/strength-media/<code>/<carpeta>.cc-by-sa.mp4`: uno de nuestros bucles. */
const NUESTRO_BUCLE =
  /\/strength-media\/[^/]+\/([a-z0-9_]+)\.cc-by-sa\.(mp4|webm)$/i;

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

  // El crédito es el de la carpeta que nombra el FICHERO, no el del ejercicio:
  // si el entrenador pone el bucle de press_banca en press_banca_velocidad,
  // se cita al autor de ese bucle.
  const carpeta = NUESTRO_BUCLE.exec(ruta)?.[1]?.toLowerCase() ?? null;
  return {
    tipo: "video",
    src: url,
    poster: null,
    credito: carpeta ? (CREDITOS[carpeta] ?? null) : null,
  };
}

/** «Vídeo: Goulart · wger.de · CC BY-SA 4.0 (recortado)». */
export function textoDelCredito(c: CreditoDeMedia): string {
  const que = c.cambio === "recortado" ? "Vídeo" : "Dibujo";
  return `${que}: ${c.autor} · ${c.sitio} · ${c.licencia} (${c.cambio})`;
}
