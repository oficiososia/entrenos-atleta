/**
 * Geometría de andar por casa: lo mínimo para ordenar cosas por cercanía.
 *
 * Vive suelto y no dentro de un dominio porque ya lo usan dos —instalaciones
 * (piscinas cerca) y rutas (tramos cerca, puertos, el paso por una ruta)— y
 * nació dentro del cliente de Overpass, donde no pintaba nada. `rumboHacia`
 * vivía en `lib/rutas/bucles.ts` (lo de BRouter) hasta el 18-nov-2026: lo usan
 * los puertos y el paso por una ruta, que no tienen nada que ver con bucles.
 *
 * Si algún día hace falta geometría de verdad (buffers, intersecciones,
 * índices espaciales), eso NO se escribe aquí: eso es PostGIS.
 */

const RADIO_TIERRA_M = 6_371_000;

export type Punto = { lat: number; lon: number };

/**
 * Distancia en línea recta entre dos puntos, en metros.
 *
 * NO es distancia de camino: dos puntos separados por un río están «cerca» y
 * a media hora andando. Quien lo pinte tiene que decir «en línea recta».
 */
export function distanciaHaversineM(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(s)));
}

/** Rumbo inicial de `a` hacia `b`, en grados (0 = norte, 90 = este). */
export function rumboHacia(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
  const x =
    Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
