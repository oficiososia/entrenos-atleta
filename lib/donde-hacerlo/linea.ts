/**
 * Medir, recortar y unir líneas de «Dónde hacerlo». Distancias SIN redondear
 * (`distanciaHaversineM` redondea a metros, y en una línea de cientos de
 * puntos el error se suma).
 *
 * PURO, con su test al lado (`serie.test.ts`).
 */
import type { Punto } from "@/lib/geo";

export type PuntoConAltura = Punto & { ele?: number | null };

const R = 6_371_000;
const RAD = Math.PI / 180;

export function metrosEntre(a: Punto, b: Punto): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function largoDe(linea: readonly Punto[]): number {
  let m = 0;
  for (let i = 1; i < linea.length; i++) m += metrosEntre(linea[i - 1], linea[i]);
  return m;
}

function entre<T extends PuntoConAltura>(a: T, b: T, f: number): T {
  const ele = a.ele != null && b.ele != null ? a.ele + (b.ele - a.ele) * f : (a.ele ?? null);
  return { ...a, lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, ele };
}

/** El trozo de la línea entre `desdeM` y `hastaM` (metros desde su principio), con los cortes interpolados. */
export function recortarLinea<T extends PuntoConAltura>(linea: readonly T[], desdeM: number, hastaM: number): T[] {
  if (linea.length < 2 || hastaM <= desdeM) return linea.slice(0, 1);
  const out: T[] = [];
  let acumulado = 0;
  for (let i = 1; i < linea.length; i++) {
    const a = linea[i - 1];
    const b = linea[i];
    const d = metrosEntre(a, b);
    const ini = acumulado;
    const fin = acumulado + d;
    if (out.length === 0 && fin >= desdeM) out.push(d > 0 ? entre(a, b, (desdeM - ini) / d) : a);
    if (out.length > 0) {
      if (fin >= hastaM) {
        out.push(d > 0 ? entre(a, b, (hastaM - ini) / d) : b);
        return out;
      }
      out.push(b);
    }
    acumulado = fin;
  }
  return out.length > 0 ? out : [linea[linea.length - 1]];
}

/** Une trozos seguidos sin repetir el punto de la junta. */
export function unirTrozos<T extends Punto>(trozos: ReadonlyArray<readonly T[]>): T[] {
  const out: T[] = [];
  for (const t of trozos) {
    for (const p of t) {
      const ultimo = out[out.length - 1];
      if (ultimo && Math.abs(ultimo.lat - p.lat) < 1e-7 && Math.abs(ultimo.lon - p.lon) < 1e-7) continue;
      out.push(p);
    }
  }
  return out;
}
