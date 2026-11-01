/**
 * «USAR MI UBICACIÓN» COMO PERMISO DEL DISPOSITIVO — la regla pura de cuándo
 * el tiempo deja la localidad guardada y pasa a ser el de DONDE ESTÁS
 * (decisión del usuario, 1-nov-2026: se concede una vez y no se vuelve a
 * preguntar en cada sesión).
 *
 * El atleta lo activa en la invitación o en Ajustes; desde entonces, en ese
 * dispositivo y si el navegador YA tiene el permiso concedido, el vigía
 * (`components/meteo/vigia-de-la-ubicacion.tsx`) lee la posición al abrir la
 * app y decide con esto:
 *   · a más de `DISTANCIA_PARA_DONDE_ESTAS_KM` de la localidad guardada →
 *     «usar»: el tiempo pasa a ser el de donde está;
 *   · cerca de la guardada → «dejar»: vuelve la guardada;
 *   · si ya se está usando una posición y la nueva no se ha movido más de
 *     `MOVIMIENTO_MINIMO_KM` → «nada» (no se repite la petición).
 * Los dos números son nuestros, no de literatura.
 *
 * PURO, con su test al lado. Vale en el cliente (no importa nada de servidor).
 */
import { distanciaHaversineM, type Punto } from "@/lib/geo";

export const DISTANCIA_PARA_DONDE_ESTAS_KM = 20;
export const MOVIMIENTO_MINIMO_KM = 2;

export type QueHacer = "usar" | "dejar" | "nada";

export function queHacerConLaPosicion({
  posicion,
  guardada,
  actual,
}: {
  /** Donde está el dispositivo ahora; `null` = no se puede saber (sin permiso, sin API). */
  posicion: Punto | null;
  /** La localidad guardada; `null` = no hay (entonces no se hace nada: sale la invitación). */
  guardada: Punto | null;
  /** La posición del dispositivo que el servidor está usando ya; `null` = usa la guardada. */
  actual: Punto | null;
}): QueHacer {
  if (!guardada) return "nada";
  if (!posicion) return actual ? "dejar" : "nada";
  const lejos = distanciaHaversineM(posicion, guardada) / 1000 > DISTANCIA_PARA_DONDE_ESTAS_KM;
  if (!lejos) return actual ? "dejar" : "nada";
  if (actual && distanciaHaversineM(posicion, actual) / 1000 <= MOVIMIENTO_MINIMO_KM) return "nada";
  return "usar";
}

/** 2 decimales (~1 km): la misma cuenta que `redondearCoordenada`, que es server-only. */
export function aDosDecimales(p: Punto): Punto {
  return { lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100 };
}

/** El punto como se guarda en la cookie («40.55,-3.64»). */
export function escribirPunto(p: Punto): string {
  const d = aDosDecimales(p);
  return `${d.lat},${d.lon}`;
}

/** «40.55,-3.64» → el punto, o `null` si no tiene la forma (o se sale de rango). */
export function leerPunto(valor: string | undefined | null): Punto | null {
  if (!valor) return null;
  const m = /^(-?\d{1,2}(?:\.\d{1,2})?),(-?\d{1,3}(?:\.\d{1,2})?)$/.exec(valor);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
