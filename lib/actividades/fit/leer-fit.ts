/**
 * LEER UN .FIT SUBIDO A MANO (21-dic-2026). Mientras Nexo no pueda traer las
 * actividades de intervals.icu (desde el 20-dic solo vale el token OAuth de
 * cada atleta y aún nadie lo tiene), el atleta sube el .FIT que exporta de
 * Garmin Connect, COROS, Wahoo, Zwift… Este módulo lo lee EN EL SERVIDOR y lo
 * deja en la forma de una actividad de intervals.icu:
 *
 *   · los agregados (deporte, hora, duración, distancia, pulso, potencia,
 *     velocidad), con los nombres de `intervals_activities`;
 *   · los STREAMS a 1 s con el MISMO `compactarStreams` que la traída de
 *     intervals.icu (`streams.ts`), que es lo que leen el TSS (`computeTSS`),
 *     la curva de potencia, el sparkline y el detalle.
 *
 * El TSS no se guarda: lo calcula la cadena de siempre (`computeTSS`) con los
 * umbrales del atleta. Aquí solo se lee.
 *
 * Librería: `fit-file-parser` (MIT, la misma que ya usa la importación de
 * TrainingPeaks de la app del entrenador). Con `force: false` se comprueba el
 * CRC: un fichero cortado o que no es un .FIT se rechaza.
 */
import "server-only";

import FitParser from "fit-file-parser";

import { compactarStreams, type StreamsCompactos } from "../streams";
import { tipoDeDeporteDelFit } from "./deporte";

/** Tope de lo que se sube: por debajo del límite de cuerpo de una función de Vercel (4,5 MB). */
export const TAMANO_MAXIMO_SUBIDA = 4 * 1024 * 1024;

/** Tope del .FIT ya descomprimido (de un .zip o .fit.gz): un ZIP bomba se para aquí. */
export const TAMANO_MAXIMO_FIT = 16 * 1024 * 1024;

export type ErrorDeLectura =
  | "vacio"
  | "demasiado_grande"
  | "no_es_fit"
  | "danado"
  | "sin_actividad"
  | "varias_sesiones";

export class FitNoValido extends Error {
  constructor(
    public readonly motivo: ErrorDeLectura,
    mensaje?: string,
  ) {
    super(mensaje ?? motivo);
  }
}

/** Lo que se leyó del .FIT: agregados con los nombres de `intervals_activities`, y sus streams. */
export interface ActividadDeFit {
  /** `sport_type` del vocabulario común (`Ride`, `Run`, `Swim`…; `discipline.ts`). */
  sportType: string;
  /** El deporte tal como lo escribió el reloj (`cycling`/`indoor_cycling`…), para la vista previa. */
  deporteDelReloj: string | null;
  /** ISO en UTC. */
  startDateUtc: string;
  /** `YYYY-MM-DDTHH:mm:ss` en la hora del reloj (la de `intervals_activities.start_date_local`). */
  startDateLocal: string;
  /** Tiempo en marcha (cronómetro del reloj), s. */
  movingTimeS: number;
  /** Tiempo total (con pausas), s. */
  elapsedTimeS: number;
  distanceM: number | null;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  averageWatts: number | null;
  /** NP: sacada de la serie de vatios (30 s, 4.ª potencia), como el TSS. */
  weightedAverageWatts: number | null;
  maxWatts: number | null;
  averageSpeed: number | null;
  maxSpeed: number | null;
  averageCadence: number | null;
  totalElevationGain: number | null;
  calories: number | null;
  /** El aparato que lo grabó, si el fichero lo dice (`garmin`, `zwift`…). */
  dispositivo: string | null;
  streams: StreamsCompactos | null;
  /** Qué series trae, para la vista previa («pulso · potencia · GPS»). */
  series: { pulso: boolean; potencia: boolean; ritmo: boolean; gps: boolean; altitud: boolean };
}

type Registro = Record<string, unknown>;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const pos = (v: unknown): number | null => {
  const n = num(v);
  return n != null && n > 0 ? n : null;
};
const fecha = (v: unknown): Date | null => (v instanceof Date && Number.isFinite(v.getTime()) ? v : null);
const redondea = (v: number | null, dec = 0): number | null =>
  v == null ? null : Math.round(v * 10 ** dec) / 10 ** dec;

/** ¿Empieza como un .FIT? Cabecera de 12 o 14 bytes con «.FIT» en los bytes 8-11. */
export function pareceFit(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 14) return false;
  const cabecera = bytes[0];
  if (cabecera !== 12 && cabecera !== 14) return false;
  return bytes[8] === 0x2e && bytes[9] === 0x46 && bytes[10] === 0x49 && bytes[11] === 0x54;
}

/** `YYYY-MM-DDTHH:mm:ss` de un instante desplazado `offsetS` segundos (la hora «de pared»). */
function horaDePared(d: Date, offsetS: number): string {
  return new Date(d.getTime() + offsetS * 1000).toISOString().slice(0, 19);
}

/** El desfase de Europe/Madrid en ese instante, en segundos (si el reloj no dice su hora local). */
function desfaseDeMadrid(d: Date): number {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(d);
  const v = (t: string) => Number(partes.find((p) => p.type === t)?.value);
  const comoUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return Math.round((comoUtc - Math.floor(d.getTime() / 1000) * 1000) / 1000);
}

/**
 * La pendiente (%) por muestra, de la altitud y la distancia (ventana de ~10 m
 * recorridos hacia atrás), como el `grade_smooth` de intervals.icu: la usa el
 * rTSS para la velocidad ajustada por pendiente. `null` sin altitud o distancia.
 */
export function pendienteSuavizada(
  distancia: ReadonlyArray<number> | undefined,
  altitud: ReadonlyArray<number> | undefined,
): number[] | null {
  if (!distancia || !altitud || distancia.length !== altitud.length || distancia.length < 2) return null;
  const n = distancia.length;
  const out: number[] = new Array(n).fill(0);
  let j = 0;
  let alguna = false;
  for (let i = 0; i < n; i++) {
    const di = distancia[i];
    const ai = altitud[i];
    if (!Number.isFinite(di) || !Number.isFinite(ai)) {
      out[i] = Number.NaN;
      continue;
    }
    while (j < i && di - distancia[j] > 20) j++;
    let k = j;
    while (k < i && !(Number.isFinite(distancia[k]) && Number.isFinite(altitud[k]))) k++;
    const dd = di - distancia[k];
    if (k < i && dd >= 10) {
      out[i] = Math.max(-45, Math.min(45, ((ai - altitud[k]) / dd) * 100));
      alguna = true;
    } else {
      out[i] = i > 0 ? out[i - 1] : 0;
    }
  }
  return alguna ? out.map((g) => (Number.isFinite(g) ? Math.round(g * 100) / 100 : Number.NaN)) : null;
}

/** La NP (W) de una serie de vatios a 1 s: media móvil de 30 s, media de la 4.ª potencia, raíz cuarta. */
export function potenciaNormalizada(vatios: ReadonlyArray<number> | undefined): number | null {
  if (!vatios || vatios.length < 30) return null;
  const v = vatios.map((x) => (Number.isFinite(x) && x > 0 ? x : 0));
  if (!v.some((x) => x > 0)) return null;
  let suma = 0;
  let suma4 = 0;
  let n = 0;
  for (let i = 0; i < v.length; i++) {
    suma += v[i];
    if (i >= 30) suma -= v[i - 30];
    if (i >= 29) {
      suma4 += (suma / 30) ** 4;
      n++;
    }
  }
  return n > 0 ? Math.round((suma4 / n) ** 0.25) : null;
}

function mediaDe(serie: ReadonlyArray<number> | undefined, { sinCeros = false } = {}): number | null {
  if (!serie) return null;
  let s = 0;
  let n = 0;
  for (const x of serie) {
    if (!Number.isFinite(x) || (sinCeros && x <= 0)) continue;
    s += x;
    n++;
  }
  return n > 0 ? s / n : null;
}

function maximoDe(serie: ReadonlyArray<number> | undefined): number | null {
  if (!serie) return null;
  let m = Number.NEGATIVE_INFINITY;
  for (const x of serie) if (Number.isFinite(x) && x > m) m = x;
  return Number.isFinite(m) && m > 0 ? m : null;
}

/** Desnivel positivo de una altitud a 1 s, con un umbral de 1 m contra el ruido del barómetro. */
function desnivelDe(altitud: ReadonlyArray<number> | undefined): number | null {
  if (!altitud) return null;
  let sube = 0;
  let ref: number | null = null;
  for (const a of altitud) {
    if (!Number.isFinite(a)) continue;
    if (ref == null) ref = a;
    else if (a - ref >= 1) {
      sube += a - ref;
      ref = a;
    } else if (a < ref) ref = a;
  }
  return ref == null ? null : Math.round(sube);
}

/** Los streams de los `records` del .FIT, con la pendiente añadida. `null` sin dos muestras con hora. */
export function streamsDeRegistros(registros: ReadonlyArray<Registro>): StreamsCompactos | null {
  const conTiempo = registros.filter((r) => fecha(r.timestamp) != null);
  if (conTiempo.length < 2) return null;
  const t0 = fecha(conTiempo[0].timestamp)!.getTime();
  const col = (f: (r: Registro) => unknown) => conTiempo.map((r) => num(f(r)));
  const compactos = compactarStreams({
    time: conTiempo.map((r) => (fecha(r.timestamp)!.getTime() - t0) / 1000),
    distance: col((r) => r.distance),
    velocity_smooth: col((r) => r.enhanced_speed ?? r.speed),
    lat: col((r) => r.position_lat),
    lng: col((r) => r.position_long),
    altitude: col((r) => r.enhanced_altitude ?? r.altitude),
    heartrate: col((r) => r.heart_rate),
    watts: col((r) => r.power),
    cadence: col((r) => r.cadence),
    temp: col((r) => r.temperature),
  });
  if (!compactos) return null;
  // Una serie sin ni un dato no se guarda (un `NaN` por segundo no aporta nada).
  const escribible = compactos as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(escribible)) {
    if (Array.isArray(v) && k !== "sampled_at_s" && !v.some((x) => Number.isFinite(x))) delete escribible[k];
  }
  const grado = pendienteSuavizada(compactos.distance, compactos.altitude);
  if (grado) compactos.grade_smooth = grado;
  return compactos;
}

/**
 * Lee un .FIT y devuelve la actividad en la forma de intervals.icu. Lanza
 * `FitNoValido` con el motivo (para el mensaje al atleta) si no se puede.
 */
export async function leerFit(bytes: Uint8Array): Promise<ActividadDeFit> {
  if (bytes.byteLength === 0) throw new FitNoValido("vacio");
  if (bytes.byteLength > TAMANO_MAXIMO_FIT) throw new FitNoValido("demasiado_grande");
  if (!pareceFit(bytes)) throw new FitNoValido("no_es_fit");

  let datos: Awaited<ReturnType<FitParser["parseAsync"]>>;
  try {
    const copia = bytes.slice().buffer as ArrayBuffer;
    datos = await new FitParser({ force: false, mode: "list" }).parseAsync(copia);
  } catch (e) {
    throw new FitNoValido("danado", e instanceof Error ? e.message : String(e));
  }

  const sesiones = (datos.sessions ?? []) as Registro[];
  // Un multideporte (triatlón con transiciones) son varias sesiones: hoy no se parte.
  if (sesiones.length > 1) throw new FitNoValido("varias_sesiones");
  const sesion: Registro | undefined = sesiones[0];
  const registros = (datos.records ?? []) as Registro[];
  const streams = streamsDeRegistros(registros);

  const primerRegistro = registros.map((r) => fecha(r.timestamp)).find((d) => d != null) ?? null;
  const inicio = fecha(sesion?.start_time) ?? primerRegistro;
  if (!inicio) throw new FitNoValido("sin_actividad");

  const ultimo = streams ? streams.sampled_at_s[streams.sampled_at_s.length - 1] : null;
  const movingTimeS = Math.round(pos(sesion?.total_timer_time) ?? pos(sesion?.total_moving_time) ?? ultimo ?? 0);
  const elapsedTimeS = Math.round(pos(sesion?.total_elapsed_time) ?? ultimo ?? movingTimeS);
  if (movingTimeS < 60) throw new FitNoValido("sin_actividad");

  // La hora local: la del propio reloj (`activity.local_timestamp` − `timestamp`)
  // si la trae; si no, la de Madrid (el club es de Logroño).
  const actividad = datos.activity as Registro | undefined;
  const local = fecha(actividad?.local_timestamp);
  const marca = fecha(actividad?.timestamp);
  const desfase =
    local && marca && Math.abs(local.getTime() - marca.getTime()) <= 14 * 3600 * 1000
      ? Math.round((local.getTime() - marca.getTime()) / 1000)
      : desfaseDeMadrid(inicio);

  const deporte = typeof sesion?.sport === "string" ? sesion.sport : null;
  const subDeporte = typeof sesion?.sub_sport === "string" ? sesion.sub_sport : null;
  const sport = deporte ?? (typeof (datos.sports as Registro[] | undefined)?.[0]?.sport === "string"
    ? ((datos.sports as Registro[])[0].sport as string)
    : null);

  const distanciaDeLaSerie = streams?.distance ? maximoDe(streams.distance) : null;
  const distanceM = redondea(pos(sesion?.total_distance) ?? distanciaDeLaSerie, 1);
  const np = potenciaNormalizada(streams?.watts);

  const fabricante = (datos.file_ids as Registro[] | undefined)?.[0]?.manufacturer;

  return {
    sportType: tipoDeDeporteDelFit(sport, subDeporte),
    deporteDelReloj: [sport, subDeporte && subDeporte !== "generic" ? subDeporte : null].filter(Boolean).join(" · ") || null,
    startDateUtc: inicio.toISOString(),
    startDateLocal: horaDePared(inicio, desfase),
    movingTimeS,
    elapsedTimeS: Math.max(elapsedTimeS, movingTimeS),
    distanceM: distanceM != null && distanceM > 0 ? distanceM : null,
    averageHeartrate: redondea(pos(sesion?.avg_heart_rate) ?? mediaDe(streams?.heartrate, { sinCeros: true })),
    maxHeartrate: redondea(pos(sesion?.max_heart_rate) ?? maximoDe(streams?.heartrate)),
    averageWatts: redondea(pos(sesion?.avg_power) ?? mediaDe(streams?.watts)),
    weightedAverageWatts: np ?? redondea(pos(sesion?.normalized_power)),
    maxWatts: redondea(pos(sesion?.max_power) ?? maximoDe(streams?.watts)),
    averageSpeed: redondea(
      pos(sesion?.enhanced_avg_speed) ??
        pos(sesion?.avg_speed) ??
        (distanceM != null && movingTimeS > 0 ? distanceM / movingTimeS : null),
      3,
    ),
    maxSpeed: redondea(pos(sesion?.enhanced_max_speed) ?? pos(sesion?.max_speed) ?? maximoDe(streams?.velocity_smooth), 3),
    averageCadence: redondea(pos(sesion?.avg_cadence) ?? mediaDe(streams?.cadence, { sinCeros: true })),
    totalElevationGain: redondea(pos(sesion?.total_ascent) ?? desnivelDe(streams?.altitude)),
    calories: redondea(pos(sesion?.total_calories)),
    dispositivo: typeof fabricante === "string" ? fabricante : null,
    streams,
    series: {
      pulso: !!streams?.heartrate,
      potencia: !!streams?.watts?.some((w) => Number.isFinite(w) && w > 0),
      ritmo: !!streams?.velocity_smooth,
      gps: !!streams?.lat,
      altitud: !!streams?.altitude,
    },
  };
}
