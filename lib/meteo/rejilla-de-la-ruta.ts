/**
 * LA PREVISIÓN DE UNA RUTA EN UNA SOLA PETICIÓN («Mis rutas», 18-nov-2026).
 *
 * La ruta se muestrea en una REJILLA fija a lo largo de su recorrido (un punto
 * cada `REJILLA.cadaM`, como mucho `REJILLA.maxPuntos`, la salida y la llegada
 * incluidas) y se pide la previsión de todos esos puntos en UNA llamada a
 * Open-Meteo (`obtenerFranjasDeVariosSitios`, que trae los siete días de una
 * vez). De esa respuesta sale TODO lo demás sin pedir nada más:
 *   · cada tramo toma la franja del punto de la rejilla MÁS CERCANO a su punto
 *     medio, a la hora a la que pasas (`franjasDeLosTramos`);
 *   · el viento de cada paso del horario sale igual (`vientoDeLaPrevision`),
 *     así que el horario ya va más lento de cara;
 *   · los dos sentidos usan la misma rejilla (el punto más cercano no depende
 *     de por dónde se entre), y el barrido de horas de salida y la
 *     comparativa de rutas, la misma respuesta.
 * Se usa el punto más cercano y no una interpolación: la previsión ya es de
 * una celda de ~1 km (`redondearCoordenada`) y de una hora entera.
 *
 * Lo que viaja al navegador se recorta a las horas que puede usar una salida
 * de ese día (`recortarPrevision`): de `VENTANA.desde` del día a
 * `VENTANA.hasta` del siguiente.
 *
 * Hora de Madrid (`instanteDeMadrid`): una ruta fuera de esa zona horaria
 * (Canarias, el extranjero) sale con la hora de la península. Límite conocido.
 *
 * La lectura (con la red) vive en `prevision-de-la-ruta.ts`; esto es lo que se
 * hace con ella. Lo usan esa lectura y `salida-en-ruta.ts`.
 *
 * PURO, con su test al lado. Vale en el cliente (nada de `server-only`).
 */
import { distanciaM } from "@/lib/actividades/traza";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import type { PuntoDeRuta } from "@/lib/rutas/gpx";
import type { TramoDeRuta, VientoEnElCamino } from "@/lib/rutas/paso-por-la-ruta";

import type { FranjaHoraria } from "./prevision-del-dia";
import { instanteDeMadrid } from "./tiempo-en-ruta";

export const REJILLA = {
  /** Un punto cada 5 km: menos que lo que cambia la previsión de una celda a la de al lado. Valor nuestro. */
  cadaM: 5_000,
  /** Como mucho 40 puntos (una ruta de 200 km sale cada 5 km; una de 300, cada 7,7). Valor nuestro. */
  maxPuntos: 40,
} as const;

/** Las horas que viajan al navegador: una salida de 6 a 21 h y una ruta de hasta ~15 h. */
export const VENTANA = { desde: "04:00", hasta: "14:00" } as const;

export interface PuntoDeRejilla {
  lat: number;
  lon: number;
}

/** La previsión de la rejilla: por punto, sus franjas en orden. */
export interface PrevisionDeLaRuta {
  rejilla: PuntoDeRejilla[];
  franjas: FranjaHoraria[][];
}

const pos = (p: PuntoDeRejilla) => [p.lat, p.lon] as const;

/** Los puntos de la rejilla: a lo largo del recorrido, cada `cadaM` (o más, para no pasar de `maxPuntos`). */
export function rejillaDeLaRuta(puntos: readonly PuntoDeRuta[], p: { cadaM: number; maxPuntos: number } = REJILLA): PuntoDeRejilla[] {
  if (puntos.length === 0) return [];
  const acumulada = [0];
  for (let i = 1; i < puntos.length; i++) acumulada.push(acumulada[i - 1] + distanciaM(pos(puntos[i - 1]), pos(puntos[i])));
  const largo = acumulada.at(-1)!;
  if (largo === 0) return [{ lat: puntos[0].lat, lon: puntos[0].lon }];
  const n = Math.max(1, Math.min(p.maxPuntos - 1, Math.ceil(largo / p.cadaM)));
  const out: PuntoDeRejilla[] = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const m = (largo * k) / n;
    while (j < acumulada.length - 2 && acumulada[j + 1] < m) j++;
    const tramo = acumulada[j + 1] - acumulada[j];
    const f = tramo > 0 ? Math.max(0, Math.min(1, (m - acumulada[j]) / tramo)) : 0;
    const a = puntos[j];
    const b = puntos[j + 1] ?? a;
    out.push({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f });
  }
  return out;
}

/** El índice del punto de la rejilla más cercano a `lat`,`lon` (plano local: bastan unas decenas de km). */
export function puntoMasCercano(rejilla: readonly PuntoDeRejilla[], lat: number, lon: number): number {
  const k = Math.cos((lat * Math.PI) / 180);
  let mejor = 0;
  let dMin = Infinity;
  for (let i = 0; i < rejilla.length; i++) {
    const dx = (rejilla[i].lon - lon) * k;
    const dy = rejilla[i].lat - lat;
    const d = dx * dx + dy * dy;
    if (d < dMin) {
      dMin = d;
      mejor = i;
    }
  }
  return mejor;
}

const HORA_MS = 3_600_000;

/** La previsión preparada para buscar rápido: por punto, sus franjas por hora de inicio. */
export interface PrevisionIndexada {
  rejilla: readonly PuntoDeRejilla[];
  porHora: Map<number, FranjaHoraria>[];
}

export function indexar(p: PrevisionDeLaRuta): PrevisionIndexada {
  return {
    rejilla: p.rejilla,
    porHora: p.franjas.map((fs) => new Map(fs.map((f) => [Date.parse(f.inicioUtc), f]))),
  };
}

/** La franja del punto más cercano a `lat`,`lon` que contiene el instante `ms`; `null` si no hay. */
export function franjaEn(p: PrevisionIndexada, lat: number, lon: number, ms: number): FranjaHoraria | null {
  if (p.rejilla.length === 0) return null;
  const i = puntoMasCercano(p.rejilla, lat, lon);
  return p.porHora[i]?.get(Math.floor(ms / HORA_MS) * HORA_MS) ?? null;
}

/** La franja de cada tramo: la del punto más cercano a su medio, a la hora en que pasas por él. */
export function franjasDeLosTramos(
  tramos: readonly TramoDeRuta[],
  salidaMs: number,
  p: PrevisionIndexada,
): (FranjaHoraria | null)[] {
  return tramos.map((t) => franjaEn(p, t.medio.lat, t.medio.lon, salidaMs + t.medioS * 1000));
}

/** El viento de la previsión en cada paso del horario (`pasoPorLaRuta`), saliendo a `salidaMs`. */
export function vientoDeLaPrevision(p: PrevisionIndexada, salidaMs: number): VientoEnElCamino {
  return (lat, lon, s) => {
    const f = franjaEn(p, lat, lon, salidaMs + s * 1000);
    return f ? { kmh: f.vientoKmh, dirGrados: f.vientoDirGrados } : null;
  };
}

/** Solo las franjas que puede usar una salida del día `fecha` (ver `VENTANA`). */
export function recortarPrevision(p: PrevisionDeLaRuta, fecha: string): PrevisionDeLaRuta {
  const desde = instanteDeMadrid(fecha, VENTANA.desde) ?? -Infinity;
  const hasta = instanteDeMadrid(sumarDias(fecha, 1), VENTANA.hasta) ?? Infinity;
  return {
    rejilla: p.rejilla,
    franjas: p.franjas.map((fs) =>
      fs.filter((f) => {
        const t = Date.parse(f.inicioUtc);
        return t >= desde && t < hasta;
      }),
    ),
  };
}
