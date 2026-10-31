import "server-only";

import {
  claveOpenMeteo,
  hostOpenMeteo,
  mapearRespuesta,
  redondearCoordenada,
  VARIABLES_HORARIAS,
} from "./open-meteo";

/**
 * LA PREVISIÓN DE UN DÍA, HORA A HORA Y EN HORA DE MADRID — lo que pinta el
 * tiempo de la sesión en «Hoy» y en el detalle del día
 * (`components/meteo/tiempo-de-la-sesion.tsx`).
 *
 * Hora de Madrid, y cómo: se sigue pidiendo en UTC (como el resto del
 * módulo) y se convierte aquí con `Intl` (`Europe/Madrid`). Con
 * `timezone=Europe/Madrid` el JSON trae horas locales SIN desfase, y el último
 * domingo de octubre (25 horas, las 2:00 dos veces) dos horas distintas
 * llegarían con la misma etiqueta. Con UTC cada hora es un instante único y el
 * cambio de hora lo resuelve `Intl`, no nosotros. El día local D cae entre
 * las 22:00/23:00 UTC de D-1 y las de D: se piden esas dos fechas UTC y se
 * quedan las horas cuya fecha en Madrid es D.
 *
 * LA FRANJA. Cada franja es «de h a h+1». Open-Meteo da la lluvia
 * (`precipitation`, `precipitation_probability`) como «la hora ANTERIOR»: lo
 * que cae de 9 a 10 viene en el registro de las 10:00 (verificado contra
 * `open-meteo.com/en/docs` el 2026-10-31). Así que la lluvia y el icono de la
 * franja de las 9 salen del registro de las 10, y la temperatura y el viento,
 * que son del instante, del de las 9. Leerlo al revés corría la ventana seca
 * una hora entera.
 *
 * Solo hasta `DIAS_DE_PREVISION` días (hoy incluido): una previsión de lluvia
 * por horas a más distancia no sostiene la decisión de a qué hora salir.
 */

/** Hoy y los seis días siguientes. Valor elegido por nosotros, no de literatura. */
export const DIAS_DE_PREVISION = 7;

/** Media hora de caché por URL (coordenadas a 2 decimales + fechas): abrir y cerrar la pantalla no gasta llamadas. */
const REVALIDAR_S = 1800;

const TIMEOUT_MS = 10_000;

const ZONA = "Europe/Madrid";

export interface FranjaHoraria {
  /** Inicio de la franja, instante UTC (`2026-11-02T06:00:00.000Z`). */
  inicioUtc: string;
  /** Hora local de Madrid en la que empieza (0–23). */
  horaLocal: number;
  temperaturaC: number;
  vientoKmh: number;
  vientoDirGrados: number;
  rachaKmh: number | null;
  /** Probabilidad de lluvia de la franja (0–100); `null` si no viene. */
  probLluviaPct: number | null;
  /** Lluvia de la franja en mm; `null` si no viene. */
  lluviaMm: number | null;
  /** Código WMO de la franja; `null` si no viene. */
  codigoTiempo: number | null;
  /** Es de día al empezar la franja (`is_day`); `null` si no viene. */
  deDia: boolean | null;
}

const formatoMadrid = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

/** Fecha (`YYYY-MM-DD`) y hora (0–23) de Madrid de un instante. */
export function enMadrid(instante: Date): { fecha: string; hora: number } {
  const partes = Object.fromEntries(formatoMadrid.formatToParts(instante).map((p) => [p.type, p.value]));
  return { fecha: `${partes.year}-${partes.month}-${partes.day}`, hora: Number(partes.hour) };
}

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Días de `desde` a `hasta` (fechas `YYYY-MM-DD`). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

/** ¿Hay previsión que enseñar para `fecha` mirando desde `hoy`? Hoy y los seis siguientes. */
export function dentroDeLaPrevision(fecha: string, hoy: string): boolean {
  const d = diasEntre(hoy, fecha);
  return d >= 0 && d < DIAS_DE_PREVISION;
}

/** La URL del día local `fecha`: las dos fechas UTC que lo cubren, coordenadas a 2 decimales. */
export function urlDelDia(lat: number, lon: number, fecha: string, clave: string | null): string {
  const params = new URLSearchParams({
    latitude: redondearCoordenada(lat).toFixed(2),
    longitude: redondearCoordenada(lon).toFixed(2),
    hourly: [...VARIABLES_HORARIAS, "is_day"].join(","),
    timezone: "UTC",
    models: "best_match",
    start_date: sumarDias(fecha, -1),
    end_date: fecha,
  });
  if (clave) params.set("apikey", clave);
  return `${hostOpenMeteo("api", clave)}/v1/forecast?${params.toString()}`;
}

/**
 * JSON de Open-Meteo → las franjas del día local `fecha`, en orden. `null` si
 * la forma no es la esperada (un FALLO, no «no hay horas»).
 */
export function franjasDelDia(json: unknown, fecha: string, capturadoEn: string): FranjaHoraria[] | null {
  const m = mapearRespuesta(json, capturadoEn);
  if (!m) return null;

  // `is_day` no está en `CondicionMeteo` (solo lo usa esta tira); se lee del crudo.
  const crudo = (json as { hourly?: { time?: unknown[]; is_day?: unknown[] } }).hourly;
  const deDia = new Map<string, boolean>();
  crudo?.time?.forEach((t, i) => {
    const v = crudo.is_day?.[i];
    if (typeof t === "string" && (v === 0 || v === 1)) deDia.set(t, v === 1);
  });

  const porInstante = new Map<number, number>();
  m.horas.forEach((h, i) => porInstante.set(Date.parse(`${h}:00Z`), i));

  const franjas: FranjaHoraria[] = [];
  m.horas.forEach((h, i) => {
    const inicio = Date.parse(`${h}:00Z`);
    const local = enMadrid(new Date(inicio));
    if (local.fecha !== fecha) return;
    const c = m.condiciones[i];
    // La lluvia de «h a h+1» viene en el registro de h+1 (ver la cabecera).
    const j = porInstante.get(inicio + 3_600_000);
    const siguiente = j === undefined ? null : m.condiciones[j];
    franjas.push({
      inicioUtc: new Date(inicio).toISOString(),
      horaLocal: local.hora,
      temperaturaC: c.temperaturaC,
      vientoKmh: c.vientoKmh,
      vientoDirGrados: c.vientoDirGrados,
      rachaKmh: c.rachaKmh,
      probLluviaPct: siguiente?.probPrecipitacionPct ?? null,
      lluviaMm: siguiente?.precipitacionMm ?? null,
      codigoTiempo: siguiente?.codigoTiempo ?? c.codigoTiempo,
      deDia: deDia.get(h) ?? null,
    });
  });
  return franjas;
}

export type PrevisionDelDia = { ok: true; franjas: FranjaHoraria[] } | { ok: false; error: string };

/**
 * La previsión del día local `fecha` en `lat`,`lon`. `ok: false` = la petición
 * falló (se dice; nunca se hace pasar por «seco»). Fuera de los
 * `DIAS_DE_PREVISION` días no se pide nada.
 */
export async function obtenerPrevisionDelDia(
  lat: number,
  lon: number,
  fecha: string,
  hoy: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PrevisionDelDia> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !dentroDeLaPrevision(fecha, hoy)) {
    return { ok: false, error: "Fuera del alcance de la previsión." };
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return { ok: false, error: "Posición ilegible." };
  }
  let r: Response;
  try {
    // GET: `next.revalidate` solo cachea GET. La URL lleva la coordenada ya
    // redondeada, así que la caché es por celda de ~1 km y día.
    r = await fetchImpl(urlDelDia(lat, lon, fecha, claveOpenMeteo()), {
      headers: { "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: REVALIDAR_S },
    });
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error && e.name === "TimeoutError"
          ? "El servicio meteorológico ha tardado demasiado en responder."
          : "No se ha podido contactar con el servicio meteorológico.",
    };
  }
  if (!r.ok) return { ok: false, error: `El servicio meteorológico ha respondido ${r.status}.` };
  let json: unknown;
  try {
    json = await r.json();
  } catch {
    return { ok: false, error: "El servicio meteorológico ha devuelto algo ilegible." };
  }
  const franjas = franjasDelDia(json, fecha, new Date().toISOString());
  if (!franjas) return { ok: false, error: "El servicio meteorológico ha devuelto una forma inesperada." };
  return { ok: true, franjas };
}
