/**
 * LA CASA, REDONDEADA. El punto de salida de «Dónde hacerlo» es casi siempre
 * el portal del atleta: es el dato más sensible que maneja una app de rutas.
 * Se redondea a `DECIMALES_DEL_HOTEL` (3) decimales, ~110 m de latitud y ~80 m
 * de longitud en España, lo mismo que el hotel de «Preparar la carrera»
 * (`lib/preparacion-carrera/hotel/respuesta.ts`): basta para salir de casa y
 * no señala el portal.
 *
 * Se redondea ANTES de que salga del teléfono (el navegador) y otra vez en el
 * servidor, por si acaso. Lo que se guarda en el dispositivo («Guardar como
 * casa») ya va redondeado y no sale de él.
 *
 * PURO, con su test al lado.
 */
import type { Punto } from "@/lib/geo";
import { DECIMALES_DEL_HOTEL } from "@/lib/preparacion-carrera/hotel/respuesta";

export const DECIMALES_DE_LA_CASA = DECIMALES_DEL_HOTEL;
const FACTOR = 10 ** DECIMALES_DE_LA_CASA;

export function redondearCasa(p: Punto): Punto {
  return { lat: Math.round(p.lat * FACTOR) / FACTOR, lon: Math.round(p.lon * FACTOR) / FACTOR };
}

/** Un punto válido (en rango y finito), o `null`. */
export function puntoValido(x: unknown): Punto | null {
  if (!x || typeof x !== "object") return null;
  const { lat, lon } = x as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/** La clave en el almacenamiento del dispositivo. */
export const CLAVE_DE_LA_CASA = "nexo:donde-hacerlo:casa";

/** Lo guardado en el dispositivo → la casa (redondeada), o `null`. */
export function leerCasaGuardada(texto: string | null): Punto | null {
  if (!texto) return null;
  try {
    const p = puntoValido(JSON.parse(texto));
    return p ? redondearCasa(p) : null;
  } catch {
    return null;
  }
}

export function escribirCasa(p: Punto): string {
  return JSON.stringify(redondearCasa(p));
}
