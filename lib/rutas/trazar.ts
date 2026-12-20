/**
 * TRAZAR UN RECORRIDO («Mis rutas», encargo del 20-dic-2026): el atleta toca
 * puntos en el mapa —o parte de un segmento, o de una ruta guardada— y el
 * recorrido sale por las carreteras y caminos que existen, con BRouter (el
 * mismo motor que los pueblos de paso y los bucles: gratis, sin clave, en el
 * servidor). En bici, el perfil de carretera con poco tráfico; a pie, el de
 * andar, que va por caminos y aceras (`PERFIL` de `bucles.ts`).
 *
 * Aquí, lo puro:
 *   · `urlDelTrazado`: UNA petición con todos los puntos de paso, en orden;
 *   · `puntosDePasoDeUnaLinea`: los puntos de paso que hacen que BRouter siga
 *     una línea ya conocida (un segmento, una ruta): su principio, su final y
 *     unos pocos por medio;
 *   · `perfilDelTrazado`: distancia acumulada y altitud para el dibujo;
 *   · `gpxDelRecorrido`: el GPX 1.1 (un `<trk>`) que se manda al reloj.
 *
 * PRIVACIDAD: a BRouter solo viajan coordenadas y el perfil, sin nada del
 * atleta (como con Nominatim y Open-Meteo); la llamada la hace el servidor.
 *
 * PURO, con su test al lado.
 */
import { distanciaHaversineM, type Punto } from "@/lib/geo";

import { construirUrl, PERFIL } from "./bucles";
import type { PuntoDeRuta } from "./forma-de-la-ruta";
import type { DeporteDeRuta } from "./paso-por-la-ruta";
import { PUEBLOS_MAX_M } from "./pueblos";

export type PuntoDePaso = Punto;

export const TRAZADO = {
  minPuntos: 2,
  /** Más puntos no hacen falta para una salida y alargan la petición a BRouter. */
  maxPuntos: 30,
  /** Lo más largo que se pide (suma de rectas): lo mismo que con los pueblos. */
  maxM: PUEBLOS_MAX_M,
  /** Al seguir una línea, un punto de paso cada esto (m)… */
  seguirCadaM: 1_000,
  /** …y como mucho estos por medio (BRouter traza bien entre puntos cercanos de una misma carretera). */
  seguirMaxIntermedios: 8,
} as const;

/** La suma de las rectas entre puntos seguidos (m). */
export function largoEnRectaDe(puntos: readonly PuntoDePaso[]): number {
  let m = 0;
  for (let i = 1; i < puntos.length; i++) m += distanciaHaversineM(puntos[i - 1], puntos[i]);
  return m;
}

/** Por qué no se puede trazar (o `null` si sí). */
export function problemaDelTrazado(puntos: readonly PuntoDePaso[], deporte: DeporteDeRuta): string | null {
  if (puntos.length < TRAZADO.minPuntos) return "Toca al menos dos puntos.";
  if (puntos.length > TRAZADO.maxPuntos) return `Como mucho ${TRAZADO.maxPuntos} puntos.`;
  if (largoEnRectaDe(puntos) > TRAZADO.maxM[deporte]) return `Demasiado largo: como mucho ${TRAZADO.maxM[deporte] / 1000} km en línea recta.`;
  return null;
}

/** La URL de BRouter con todos los puntos de paso, en orden, con el perfil de su deporte. */
export function urlDelTrazado(puntos: readonly PuntoDePaso[], deporte: DeporteDeRuta): string {
  return construirUrl(
    puntos.map(({ lat, lon }) => ({ lat, lon })),
    PERFIL[deporte === "bici" ? "riding" : "running"],
  );
}

/**
 * Los puntos de paso para que el trazado siga una línea conocida: el primero,
 * el último y uno cada `cadaM` por medio (como mucho `maxIntermedios`,
 * repartidos a lo largo). Si la línea es una vuelta cerrada, su último punto
 * es el primero.
 */
export function puntosDePasoDeUnaLinea(
  linea: readonly PuntoDePaso[],
  cadaM: number = TRAZADO.seguirCadaM,
  maxIntermedios: number = TRAZADO.seguirMaxIntermedios,
): PuntoDePaso[] {
  if (linea.length < 2) return linea.map(({ lat, lon }) => ({ lat, lon }));
  const acumulado = [0];
  for (let i = 1; i < linea.length; i++) acumulado.push(acumulado[i - 1] + distanciaHaversineM(linea[i - 1], linea[i]));
  const total = acumulado.at(-1)!;
  const intermedios = Math.min(maxIntermedios, Math.max(0, Math.floor(total / cadaM) - 1));
  const out: PuntoDePaso[] = [{ lat: linea[0].lat, lon: linea[0].lon }];
  let j = 0;
  for (let k = 1; k <= intermedios; k++) {
    const objetivo = (total * k) / (intermedios + 1);
    while (j < acumulado.length - 1 && acumulado[j + 1] < objetivo) j++;
    const p = linea[Math.min(j + 1, linea.length - 1)];
    out.push({ lat: p.lat, lon: p.lon });
  }
  const ultimo = linea.at(-1)!;
  out.push({ lat: ultimo.lat, lon: ultimo.lon });
  return out;
}

/** Distancia acumulada (m) y altitud de cada punto; `alturas` es `null` si falta la de alguno. */
export function perfilDelTrazado(puntos: readonly PuntoDeRuta[]): { distancias: number[]; alturas: number[] | null } {
  const distancias = [0];
  for (let i = 1; i < puntos.length; i++) distancias.push(distancias[i - 1] + distanciaHaversineM(puntos[i - 1], puntos[i]));
  const alturas = puntos.every((p) => p.ele != null && Number.isFinite(p.ele)) ? puntos.map((p) => p.ele as number) : null;
  return { distancias, alturas };
}

const escaparXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/**
 * El GPX 1.1 del recorrido: un solo `<trk>` con su nombre y sus puntos (con
 * `<ele>` si se sabe). Es lo que importan Garmin Connect, Coros, Suunto,
 * Polar y Wahoo como «recorrido» o «ruta» para seguir en el reloj. Sin
 * tiempos: es un camino por hacer, no una salida hecha.
 */
export function gpxDelRecorrido(nombre: string, puntos: readonly PuntoDeRuta[]): string {
  const nombreLimpio = escaparXml(nombre.trim() || "Recorrido");
  const filas = puntos.map((p) => {
    const ele = p.ele != null && Number.isFinite(p.ele) ? `<ele>${Math.round(p.ele * 10) / 10}</ele>` : "";
    return `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${ele}</trkpt>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Nexo" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${nombreLimpio}</name></metadata>`,
    "  <trk>",
    `    <name>${nombreLimpio}</name>`,
    "    <trkseg>",
    ...filas,
    "    </trkseg>",
    "  </trk>",
    "</gpx>",
    "",
  ].join("\n");
}

/** «Vuelta por Clavijo» → «vuelta-por-clavijo.gpx». */
export function ficheroGpx(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "recorrido"}.gpx`;
}

/** Un nombre que proponer: «Recorrido de 42 km». */
export function nombrePropuesto(largoM: number, desdeSegmento: string | null): string {
  const km = Math.round(largoM / 1000);
  return (desdeSegmento ? `Por ${desdeSegmento}` : `Recorrido de ${km} km`).slice(0, 80);
}
