/**
 * LOS SITIOS DEL TIEMPO DEL ATLETA — hasta `MAX_SITIOS` sitios guardados en su
 * CUENTA (se ven en el móvil y en el ordenador), uno de ellos el PRINCIPAL: el
 * de «Hoy», la cabecera, «Próximos días», el calendario y la mejor hora
 * (decisión del 1-nov-2026, encargo 5). Los demás, para mirar el tiempo de
 * otro sitio en `/tiempo` o comparar los pueblos de una ruta.
 *
 * Una sola fuente: la tabla `athlete_weather_places` (migración
 * `entrenos-online` 20261101140000), que hace cumplir en la base el tope de 5
 * y el principal único. Aquí, la misma regla para pintar y para decidir antes
 * de pedir (si hay hueco, cuál es el principal), y el orden de la fila: el
 * principal primero y los demás por su `orden`. Si la base devolviera algo
 * raro (dos principales, ninguno), aquí no se inventa: manda el primero en
 * orden, y una sola vez.
 *
 * PURO, con su test al lado. Vale en el cliente.
 */

export const MAX_SITIOS = 5;

export interface SitioGuardado {
  id: string;
  nombre: string;
  /** A 2 decimales. */
  lat: number;
  lon: number;
  principal: boolean;
  orden: number;
}

/** Lo que vuelve de la base → los sitios, con UN solo principal y en el orden de la fila. */
export function ordenarSitios(filas: readonly SitioGuardado[]): SitioGuardado[] {
  const porOrden = [...filas].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));
  const principal = porOrden.find((s) => s.principal) ?? porOrden[0];
  if (!principal) return [];
  return [
    { ...principal, principal: true },
    ...porOrden.filter((s) => s.id !== principal.id).map((s) => ({ ...s, principal: false })),
  ];
}

export function principalDe(sitios: readonly SitioGuardado[]): SitioGuardado | null {
  return ordenarSitios(sitios)[0] ?? null;
}

/** ¿Cabe uno más? */
export function hayHueco(sitios: readonly SitioGuardado[]): boolean {
  return sitios.length < MAX_SITIOS;
}

/** ¿Ese punto (a 2 decimales) ya está guardado? Devuelve el sitio, o `null`. */
export function yaGuardado(
  sitios: readonly SitioGuardado[],
  punto: { lat: number; lon: number },
): SitioGuardado | null {
  const r = (x: number) => Math.round(x * 100);
  return sitios.find((s) => r(s.lat) === r(punto.lat) && r(s.lon) === r(punto.lon)) ?? null;
}

/** Fila de la base → sitio; `null` si no tiene la forma. */
export function sitioDeFila(f: unknown): SitioGuardado | null {
  if (!f || typeof f !== "object") return null;
  const o = f as Record<string, unknown>;
  const lat = Number(o.lat);
  const lon = Number(o.lon);
  if (typeof o.id !== "string" || typeof o.nombre !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  return { id: o.id, nombre: o.nombre, lat, lon, principal: o.es_principal === true, orden: Number(o.orden) || 0 };
}
