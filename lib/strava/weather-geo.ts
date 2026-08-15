/**
 * Ayudantes PUROS para la captura de clima de actividades Strava.
 *
 * Deliberadamente separado de `weather-capture.ts` (que sí toca red y BD):
 * todo lo de aquí es determinista, sin efectos, y NO depende de `lib/meteo/`
 * (construido en paralelo por otro agente) — así se puede testear hoy mismo,
 * exista ya ese módulo o no.
 */

import { decodePolyline, type LatLng } from "./polyline";

export interface PuntoDeCaptura {
  lat: number;
  lon: number;
}

/**
 * Redondea una coordenada a 2 decimales — precisión de PRIVACIDAD, no de
 * cálculo.
 *
 * El modelo meteorológico (Open-Meteo / reanálisis ERA5) resuelve en una
 * rejilla de ~7 km. A 2 decimales el error de posición es de ~1,1 km en
 * latitud — dentro de esa misma celda —, así que 2 y 4 decimales devuelven
 * EXACTAMENTE el mismo dato: mandar más cifras no compra precisión, solo
 * expone ubicación de más (5 decimales geolocalizan un domicilio con margen
 * de metros).
 */
export function redondearCoordenada(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Extrae el punto de arranque de la ruta a partir de `map_polyline`, ya
 * redondeado a 2 decimales — listo para viajar en el CUERPO de una petición,
 * nunca en query string.
 *
 * `null` cuando no hay nada que consultar: actividad sin polilínea (rodillo,
 * piscina — cualquier sesión sin GPS) o polilínea que no decodifica a ningún
 * punto utilizable. Esto NO es un error: es el caso normal para media app, y
 * `capturarClimaDeActividad` lo trata como "sin captura", no como fallo.
 */
export function primerPuntoDeRuta(mapPolyline: string | null): PuntoDeCaptura | null {
  if (!mapPolyline) return null;

  let puntos: LatLng[];
  try {
    puntos = decodePolyline(mapPolyline);
  } catch {
    // Una polilínea corrupta no debe tumbar nada aguas arriba: se trata igual
    // que "no hay polilínea utilizable".
    return null;
  }

  if (puntos.length === 0) return null;
  const [lat, lon] = puntos[0];
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  return { lat: redondearCoordenada(lat), lon: redondearCoordenada(lon) };
}

/**
 * Idempotencia: si la actividad YA tiene clima guardado, no se vuelve a
 * pedir.
 *
 * Es a propósito una comprobación distinta de la de TSS/zonas: aquellas SÍ se
 * recalculan (el atleta cambia sus umbrales y el pasado se reinterpreta). El
 * clima no — es un hecho del instante en que ocurrió la actividad, no cambia
 * nunca una vez capturado. Repetir la consulta no solo sería gasto de cuota
 * de Open-Meteo: sería preguntarle al pronóstico por un pasado cada vez más
 * lejano, que es justo la API que no tenemos gratis (ver cabecera de la
 * migración `20260815120000_strava_activities_weather.sql`).
 */
export function debeCapturar(weatherActual: unknown): boolean {
  return weatherActual === null || weatherActual === undefined;
}
