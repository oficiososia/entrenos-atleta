/**
 * UNA RUTA POR SUS PUEBLOS DE PASO («Mis rutas», decisión del dueño del
 * 18-nov-2026): el atleta dice por qué pueblos pasa, en orden (cada uno ya
 * buscado con el geocoding de `lib/meteo/localidad.ts`), y la ruta sale de
 * BRouter por carretera, con su altitud, en UNA sola petición con todos los
 * pueblos como vía-puntos (`urlDePueblos`; la instancia pública corta tras ~20
 * rutas seguidas, ver `brouter-consulta.ts`). Si BRouter falla, la ruta va en
 * LÍNEA RECTA de pueblo a pueblo, sin altitud (`enLineaRecta`), y se dice en la
 * ruta: no se finge una carretera.
 *
 * El perfil, el mismo de los bucles (`PERFIL` de `bucles.ts`): en bici, el de
 * poco tráfico; a pie, el de andar.
 *
 * Lo llama la action de crear la ruta (`app/(app)/rutas/actions.ts`), que es
 * quien hace la llamada (`consultarBrouter`, solo servidor).
 *
 * PURO, con su test al lado.
 */
import { distanciaHaversineM } from "@/lib/geo";

import { construirUrl, parsearTrazado, PERFIL, type RespuestaBrouter } from "./bucles";
import type { PuntoDeRuta } from "./gpx";
import type { DeporteDeRuta } from "./paso-por-la-ruta";

export interface PuebloDePaso {
  nombre: string;
  lat: number;
  lon: number;
}

export const MIN_PUEBLOS = 2;
export const MAX_PUEBLOS = 8;

/**
 * Lo más largo que se pide (suma de las rectas entre pueblos; por carretera
 * sale más). En bici, 250 km: la instancia pública responde rutas de 200 km
 * en segundos (medido el 26-oct-2026, ver `bucles.ts`). A pie, 80 km.
 */
export const PUEBLOS_MAX_M: Record<DeporteDeRuta, number> = { bici: 250_000, carrera: 80_000 };

/** La suma de las rectas entre pueblos seguidos (m). */
export function largoEnRecta(pueblos: readonly PuebloDePaso[]): number {
  let m = 0;
  for (let i = 1; i < pueblos.length; i++) m += distanciaHaversineM(pueblos[i - 1], pueblos[i]);
  return m;
}

/** La URL de BRouter con todos los pueblos como vía-puntos, en orden. */
export function urlDePueblos(pueblos: readonly PuebloDePaso[], deporte: DeporteDeRuta): string {
  return construirUrl(
    pueblos.map(({ lat, lon }) => ({ lat, lon })),
    PERFIL[deporte === "bici" ? "riding" : "running"],
  );
}

/** Los puntos de la respuesta de BRouter (`[lon, lat, ele]`), o `null` si no trae una ruta. */
export function puntosDeBrouter(datos: RespuestaBrouter): PuntoDeRuta[] | null {
  const t = parsearTrazado(datos);
  if (!t) return null;
  const puntos = t.coords
    .filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]))
    .map((c) => ({ lat: c[1], lon: c[0], ele: Number.isFinite(c[2]) ? c[2] : null }));
  return puntos.length >= 2 ? puntos : null;
}

/** El último recurso: de pueblo a pueblo en línea recta, sin altitud. */
export function enLineaRecta(pueblos: readonly PuebloDePaso[]): PuntoDeRuta[] {
  return pueblos.map(({ lat, lon }) => ({ lat, lon, ele: null }));
}

/** «Tres Cantos · Colmenar · Soto»: el nombre que se propone a una ruta de pueblos. */
export function nombreDePueblos(pueblos: readonly PuebloDePaso[]): string {
  const nombres = pueblos.map((p) => p.nombre);
  // Una vuelta (sale y llega al mismo) no repite el pueblo al final.
  if (nombres.length > 2 && nombres[0] === nombres.at(-1)) nombres.pop();
  return nombres.join(" · ").slice(0, 80);
}
