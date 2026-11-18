import "server-only";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";

import type { LuzDelDia } from "./luz-del-dia";
import {
  claveOpenMeteo,
  hostOpenMeteo,
  mapearRespuesta,
  redondearCoordenada,
  VARIABLES_HORARIAS,
} from "./open-meteo";
import { calcularWbgt } from "./wbgt";

/**
 * LA PREVISIÓN, HORA A HORA Y EN HORA DE MADRID — lo que pinta el tiempo de la
 * sesión en «Hoy» y en el detalle del día (`components/meteo/tiempo-de-la-sesion.tsx`)
 * y, resumida por días (`resumen-del-dia.ts`), «Próximos días» en «Hoy» y la
 * semana del calendario. Los siete días salen de UNA petición
 * (`urlDeLaPrevision`), y el día suelto lee de esa misma respuesta en caché.
 *
 * Hora de Madrid, y cómo: se sigue pidiendo en UTC (como el resto del
 * módulo) y se convierte aquí con `Intl` (`Europe/Madrid`). Con
 * `timezone=Europe/Madrid` el JSON trae horas locales SIN desfase, y el último
 * domingo de octubre (25 horas, las 2:00 dos veces) dos horas distintas
 * llegarían con la misma etiqueta. Con UTC cada hora es un instante único y el
 * cambio de hora lo resuelve `Intl`, no nosotros. El día local D cae entre
 * las 22:00/23:00 UTC de D-1 y las de D: se pide desde la fecha UTC anterior a
 * hoy y de cada día se quedan las horas cuya fecha en Madrid es D.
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
  /**
   * El WBGT (estrés térmico, `wbgt.ts`) al empezar la franja, si se pidió con
   * la posición; `confianzaBaja` es la marca de ese módulo (humedad < 30 % o
   * sin radiación). Opcional: solo lo calcula la petición con posición.
   */
  wbgt?: { c: number; confianzaBaja: boolean } | null;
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


/** Días de `desde` a `hasta` (fechas `YYYY-MM-DD`). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

/** ¿Hay previsión que enseñar para `fecha` mirando desde `hoy`? Hoy y los seis siguientes. */
export function dentroDeLaPrevision(fecha: string, hoy: string): boolean {
  const d = diasEntre(hoy, fecha);
  return d >= 0 && d < DIAS_DE_PREVISION;
}

/**
 * La URL de los `DIAS_DE_PREVISION` días que empiezan en `hoy` (Madrid), en UNA
 * petición: en UTC, del día anterior a `hoy` (el día local empieza a las
 * 22:00/23:00 UTC del anterior) al último. Coordenadas a 2 decimales. Es la
 * MISMA URL para la tira por horas del día y para el resumen por días, así que
 * comparten la entrada de caché (por coordenada redondeada y `hoy`).
 */
export function urlDeLaPrevision(lat: number, lon: number, hoy: string, clave: string | null): string {
  return urlDeVariosSitios([{ lat, lon }], hoy, clave);
}

/**
 * La MISMA petición para VARIOS sitios a la vez (la comparativa de una ruta,
 * `comparativa.ts`): Open-Meteo admite varias coordenadas separadas por comas
 * en una sola llamada y responde una lista, una entrada por sitio, en el mismo
 * orden. Con un solo sitio la URL es exactamente la de `urlDeLaPrevision` (la
 * misma caché).
 */
export function urlDeVariosSitios(
  puntos: ReadonlyArray<{ lat: number; lon: number }>,
  hoy: string,
  clave: string | null,
): string {
  const params = new URLSearchParams({
    latitude: puntos.map((p) => redondearCoordenada(p.lat).toFixed(2)).join(","),
    longitude: puntos.map((p) => redondearCoordenada(p.lon).toFixed(2)).join(","),
    hourly: [...VARIABLES_HORARIAS, "is_day"].join(","),
    timezone: "UTC",
    models: "best_match",
    // Amanecer y atardecer en la MISMA petición (en UTC, como lo horario).
    daily: "sunrise,sunset",
    start_date: sumarDias(hoy, -1),
    end_date: sumarDias(hoy, DIAS_DE_PREVISION - 1),
  });
  if (clave) params.set("apikey", clave);
  return `${hostOpenMeteo("api", clave)}/v1/forecast?${params.toString()}`;
}

/**
 * JSON de Open-Meteo → las franjas del día local `fecha`, en orden. `null` si
 * la forma no es la esperada (un FALLO, no «no hay horas»).
 */
export function franjasDelDia(
  json: unknown,
  fecha: string,
  capturadoEn: string,
  /** Con la posición se calcula el WBGT de cada franja; sin ella, no. */
  posicion: { lat: number; lon: number } | null = null,
): FranjaHoraria[] | null {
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
      ...(posicion ? { wbgt: wbgtDe(c, posicion, new Date(inicio).toISOString()) } : {}),
    });
  });
  return franjas;
}

function wbgtDe(
  c: Parameters<typeof calcularWbgt>[0],
  p: { lat: number; lon: number },
  instanteIso: string,
): FranjaHoraria["wbgt"] {
  try {
    const w = calcularWbgt(c, p.lat, p.lon, instanteIso);
    return Number.isFinite(w.wbgtC) ? { c: w.wbgtC, confianzaBaja: w.confianza === "baja" } : null;
  } catch {
    return null;
  }
}

/**
 * JSON de Open-Meteo → el amanecer y el atardecer del día local `fecha`, o
 * `null` si no vienen. Llegan en UTC («2026-11-02T06:59», sin «Z»): se toma
 * el amanecer cuya fecha en Madrid es `fecha`, y el atardecer igual.
 */
export function luzDelDia(json: unknown, fecha: string): LuzDelDia | null {
  const d = (json as { daily?: { sunrise?: unknown[]; sunset?: unknown[] } } | null)?.daily;
  const leer = (xs: unknown[] | undefined) =>
    (xs ?? [])
      .filter((x): x is string => typeof x === "string")
      .map((x) => new Date(`${x}:00Z`))
      .find((t) => !Number.isNaN(t.getTime()) && enMadrid(t).fecha === fecha);
  const amanecer = leer(d?.sunrise);
  const atardecer = leer(d?.sunset);
  return amanecer && atardecer ? { amanecerUtc: amanecer.toISOString(), atardecerUtc: atardecer.toISOString() } : null;
}

export type PrevisionDelDia =
  | { ok: true; franjas: FranjaHoraria[]; luz: LuzDelDia | null }
  | { ok: false; error: string };

export type PrevisionDeLaSemana =
  | { ok: true; dias: { fecha: string; franjas: FranjaHoraria[]; luz: LuzDelDia | null }[] }
  | { ok: false; error: string };

/** La respuesta cruda de los 7 días (o por qué no la hay). Una sola llamada, con 30 min de caché. */
async function pedirLaPrevision(
  lat: number,
  lon: number,
  hoy: string,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; json: unknown } | { ok: false; error: string }> {
  return pedir([{ lat, lon }], hoy, fetchImpl);
}

/** La respuesta cruda de los 7 días de uno o varios sitios. Una sola llamada, con 30 min de caché. */
async function pedir(
  puntos: ReadonlyArray<{ lat: number; lon: number }>,
  hoy: string,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; json: unknown } | { ok: false; error: string }> {
  if (
    puntos.length === 0 ||
    puntos.some((p) => !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180)
  ) {
    return { ok: false, error: "Posición ilegible." };
  }
  let r: Response;
  try {
    // GET: `next.revalidate` solo cachea GET. La URL lleva las coordenadas ya
    // redondeadas y `hoy`, así que la caché es por celda de ~1 km y día.
    r = await fetchImpl(urlDeVariosSitios(puntos, hoy, claveOpenMeteo()), {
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
  try {
    return { ok: true, json: await r.json() };
  } catch {
    return { ok: false, error: "El servicio meteorológico ha devuelto algo ilegible." };
  }
}

const FORMA_INESPERADA = "El servicio meteorológico ha devuelto una forma inesperada.";

/**
 * La previsión del día local `fecha` en `lat`,`lon` — de la MISMA respuesta
 * (y caché) que la de la semana. `ok: false` = la petición falló (se dice;
 * nunca se hace pasar por «seco»). Fuera de los `DIAS_DE_PREVISION` días no
 * se pide nada.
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
  const r = await pedirLaPrevision(lat, lon, hoy, fetchImpl);
  if (!r.ok) return r;
  const franjas = franjasDelDia(r.json, fecha, new Date().toISOString(), { lat, lon });
  if (!franjas) return { ok: false, error: FORMA_INESPERADA };
  return { ok: true, franjas, luz: luzDelDia(r.json, fecha) };
}

/**
 * Los `DIAS_DE_PREVISION` días que empiezan en `hoy` (Madrid), cada uno con
 * sus franjas (`franjasDelDia`), en UNA llamada a Open-Meteo y no siete.
 */
export async function obtenerPrevisionDeLaSemana(
  lat: number,
  lon: number,
  hoy: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PrevisionDeLaSemana> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hoy)) return { ok: false, error: "Fecha ilegible." };
  const r = await pedirLaPrevision(lat, lon, hoy, fetchImpl);
  if (!r.ok) return r;
  const capturadoEn = new Date().toISOString();
  const dias: { fecha: string; franjas: FranjaHoraria[]; luz: LuzDelDia | null }[] = [];
  for (let i = 0; i < DIAS_DE_PREVISION; i++) {
    const fecha = sumarDias(hoy, i);
    const franjas = franjasDelDia(r.json, fecha, capturadoEn, { lat, lon });
    if (!franjas) return { ok: false, error: FORMA_INESPERADA };
    dias.push({ fecha, franjas, luz: luzDelDia(r.json, fecha) });
  }
  return { ok: true, dias };
}

export type PrevisionDeVariosSitios =
  | { ok: true; sitios: { franjas: FranjaHoraria[]; luz: LuzDelDia | null }[] }
  | { ok: false; error: string };

/**
 * El día local `fecha` en VARIOS sitios, en UNA llamada (`urlDeVariosSitios`):
 * una entrada por sitio, en el orden de `puntos`, con sus franjas y su luz.
 */
export async function obtenerPrevisionDeVariosSitios(
  puntos: ReadonlyArray<{ lat: number; lon: number }>,
  fecha: string,
  hoy: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PrevisionDeVariosSitios> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !dentroDeLaPrevision(fecha, hoy)) {
    return { ok: false, error: "Fuera del alcance de la previsión." };
  }
  const r = await pedir(puntos, hoy, fetchImpl);
  if (!r.ok) return r;
  // Con un sitio Open-Meteo responde un objeto; con varios, una lista.
  const respuestas = Array.isArray(r.json) ? r.json : [r.json];
  if (respuestas.length !== puntos.length) return { ok: false, error: FORMA_INESPERADA };
  const capturadoEn = new Date().toISOString();
  const sitios: { franjas: FranjaHoraria[]; luz: LuzDelDia | null }[] = [];
  for (let i = 0; i < puntos.length; i++) {
    const franjas = franjasDelDia(respuestas[i], fecha, capturadoEn, puntos[i]);
    if (!franjas) return { ok: false, error: FORMA_INESPERADA };
    sitios.push({ franjas, luz: luzDelDia(respuestas[i], fecha) });
  }
  return { ok: true, sitios };
}

/**
 * Las franjas de VARIOS sitios en VARIOS días (el tiempo en una ruta,
 * `tiempo-en-ruta.ts`: una ruta que acaba pasada la medianoche cae en dos
 * días), en UNA llamada: una lista por sitio, en el orden de `puntos`, con las
 * franjas de los `fechas` seguidas. Los días fuera de la previsión no se
 * piden (sus horas no estarán: quien busque la suya no la encontrará).
 */
export async function obtenerFranjasDeVariosSitios(
  puntos: ReadonlyArray<{ lat: number; lon: number }>,
  fechas: readonly string[],
  hoy: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true; sitios: FranjaHoraria[][] } | { ok: false; error: string }> {
  const validas = [...new Set(fechas)].filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && dentroDeLaPrevision(f, hoy)).sort();
  if (validas.length === 0) return { ok: true, sitios: puntos.map(() => []) };
  const r = await pedir(puntos, hoy, fetchImpl);
  if (!r.ok) return r;
  const respuestas = Array.isArray(r.json) ? r.json : [r.json];
  if (respuestas.length !== puntos.length) return { ok: false, error: FORMA_INESPERADA };
  const capturadoEn = new Date().toISOString();
  const sitios: FranjaHoraria[][] = [];
  for (let i = 0; i < puntos.length; i++) {
    const franjas: FranjaHoraria[] = [];
    for (const fecha of validas) {
      const delDia = franjasDelDia(respuestas[i], fecha, capturadoEn, puntos[i]);
      if (!delDia) return { ok: false, error: FORMA_INESPERADA };
      franjas.push(...delDia);
    }
    sitios.push(franjas);
  }
  return { ok: true, sitios };
}
