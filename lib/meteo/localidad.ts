import "server-only";

import { distanciaHaversineM } from "@/lib/geo";
import { consultarOverpass } from "@/lib/overpass";

import { claveOpenMeteo, hostOpenMeteo, redondearCoordenada } from "./open-meteo";

/**
 * LA LOCALIDAD DEL TIEMPO DEL ATLETA — la de por defecto para el tiempo de
 * sus sesiones (decisión del entrenador, 2026-10-31: la guardada manda, y el
 * GPS la sustituye en el momento si él lo pide).
 *
 * UNA sola fuente: `athletes.weather_place_name/weather_lat/weather_lon`
 * (migración `entrenos-online` 20261031130000), escrita solo por
 * `athlete_update_own_profile`. Las coordenadas se guardan YA redondeadas a 2
 * decimales.
 *
 *   · Del nombre a las coordenadas, el geocoding de Open-Meteo (con la clave,
 *     `customer-geocoding-api`), solo España (`countryCode=ES`), como el resto
 *     de «Dónde entrenar».
 *   · De las coordenadas (el GPS) al nombre, el pueblo o ciudad de
 *     OpenStreetMap más cercano (Overpass, ver `municipioDe`): Open-Meteo no
 *     tiene geocoding inverso. Si Overpass no contesta, se guarda con un
 *     nombre genérico.
 *
 * Lo llaman la página de Ajustes y su action (`app/(app)/ajustes/tiempo/`) y
 * la tarjeta del tiempo (`components/meteo/tiempo-de-la-sesion.tsx`).
 */

export interface Localidad {
  nombre: string;
  /** Provincia o comunidad, para distinguir homónimos («Villanueva…»). */
  zona: string | null;
  lat: number;
  lon: number;
}

/** El nombre que se guarda cuando el GPS no da municipio. */
export const NOMBRE_SIN_MUNICIPIO = "Tu ubicación";

/**
 * La localidad guardada en la ficha, o `null`. Lee la fila sin suponer que las
 * columnas existen: hasta que se aplique la migración, no vienen.
 */
export function localidadGuardada(fila: unknown): Localidad | null {
  if (!fila || typeof fila !== "object") return null;
  const o = fila as Record<string, unknown>;
  const nombre = typeof o.weather_place_name === "string" ? o.weather_place_name.trim() : "";
  const lat = Number(o.weather_lat);
  const lon = Number(o.weather_lon);
  if (!nombre || o.weather_lat == null || o.weather_lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  return { nombre, zona: null, lat, lon };
}

interface ResultadoGeocoding {
  name?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  country_code?: unknown;
  admin1?: unknown;
  admin2?: unknown;
}

/** JSON del geocoding → localidades de España, coordenadas a 2 decimales. `null` = forma inesperada. */
export function mapearGeocoding(json: unknown): Localidad[] | null {
  if (!json || typeof json !== "object") return null;
  const r = (json as { results?: unknown }).results;
  // Sin coincidencias, Open-Meteo devuelve el objeto SIN `results`: es «nada», no un fallo.
  if (r === undefined) return [];
  if (!Array.isArray(r)) return null;
  const vistas = new Set<string>();
  const out: Localidad[] = [];
  for (const x of r as ResultadoGeocoding[]) {
    if (x.country_code !== "ES") continue;
    if (typeof x.name !== "string" || typeof x.latitude !== "number" || typeof x.longitude !== "number") continue;
    const zona = typeof x.admin2 === "string" ? x.admin2 : typeof x.admin1 === "string" ? x.admin1 : null;
    const l = { nombre: x.name, zona, lat: redondearCoordenada(x.latitude), lon: redondearCoordenada(x.longitude) };
    const k = `${l.nombre}|${l.lat}|${l.lon}`;
    if (vistas.has(k)) continue;
    vistas.add(k);
    out.push(l);
  }
  return out;
}

export function urlGeocoding(texto: string, clave: string | null): string {
  const params = new URLSearchParams({
    name: texto,
    count: "8",
    language: "es",
    countryCode: "ES",
    format: "json",
  });
  if (clave) params.set("apikey", clave);
  return `${hostOpenMeteo("geocoding-api", clave)}/v1/search?${params.toString()}`;
}

export async function buscarLocalidades(
  texto: string,
): Promise<{ ok: true; localidades: Localidad[] } | { ok: false; error: string }> {
  try {
    const r = await fetch(urlGeocoding(texto, claveOpenMeteo()), {
      headers: { "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)" },
      signal: AbortSignal.timeout(8_000),
      // Un día: los municipios no se mueven.
      next: { revalidate: 86_400 },
    });
    if (!r.ok) return { ok: false, error: `El buscador ha respondido ${r.status}.` };
    const localidades = mapearGeocoding(await r.json());
    if (!localidades) return { ok: false, error: "El buscador ha devuelto una forma inesperada." };
    return { ok: true, localidades };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Respuesta de Overpass → el nombre del pueblo o ciudad MÁS CERCANO a `origen`
 * (`name:es` si lo tiene, si no `name`), o `null`.
 */
export function lugarMasCercano(json: unknown, origen: { lat: number; lon: number }): string | null {
  const els = (json as { elements?: Array<{ lat?: unknown; lon?: unknown; tags?: Record<string, string> }> } | null)
    ?.elements;
  if (!Array.isArray(els)) return null;
  let mejor: { nombre: string; d: number } | null = null;
  for (const el of els) {
    const nombre = (el.tags?.["name:es"] ?? el.tags?.name ?? "").trim();
    if (!nombre || typeof el.lat !== "number" || typeof el.lon !== "number") continue;
    const d = distanciaHaversineM(origen, { lat: el.lat, lon: el.lon });
    if (!mejor || d < mejor.d) mejor = { nombre, d };
  }
  return mejor?.nombre ?? null;
}

/**
 * El pueblo o ciudad donde está `lat`,`lon` (ya redondeadas), o `null`.
 *
 * Es el `place=city|town|village` de OpenStreetMap más cercano, NO el término
 * municipal por `is_in`: la consulta por áreas falla en silencio en el primer
 * espejo (`overpass.openstreetmap.fr` responde 200 con `elements: []` y un
 * `remark` «area_blocks.bin: No such file», comprobado el 2026-10-31), y
 * `consultarOverpass` lo da por bueno. La de nodos funciona en todos. Para un
 * nombre que ve el atleta («en València») basta el núcleo más cercano.
 */
export async function municipioDe(lat: number, lon: number): Promise<string | null> {
  const la = redondearCoordenada(lat);
  const lo = redondearCoordenada(lon);
  const consulta = `[out:json][timeout:10];node(around:8000,${la.toFixed(2)},${lo.toFixed(2)})["place"~"^(city|town|village)$"];out;`;
  const r = await consultarOverpass<unknown>(consulta, { presupuestoMs: 12_000, intentoMs: 8_000, revalidateS: 86_400 });
  if (r.estado === "error") {
    console.warn("[meteo.localidad] municipio desde el GPS:", r.motivo);
    return null;
  }
  const nombre = lugarMasCercano(r.datos, { lat: la, lon: lo });
  if (!nombre) console.warn("[meteo.localidad] ningún pueblo a 8 km de la posición (o el espejo no contestó bien)");
  return nombre;
}
