/**
 * Emparejar lo que llega por intervals.icu con lo que ya teníamos por Strava.
 * PURO (sin red, sin BD).
 *
 * EL PROBLEMA: el atleta hace UNA salida. Si tiene Strava conectado aquí y
 * también dentro de intervals.icu, esa salida llega por dos caminos. Sin
 * emparejar, el histórico la contaría dos veces y toda la carga saldría
 * inflada.
 *
 * DOS FORMAS DE EMPAREJAR, y la primera es la buena:
 *
 *  1. **Por id (exacta).** Cuando intervals.icu dice `source: "STRAVA"`, su
 *     `external_id` ES el id de la actividad en Strava. No hay margen de error:
 *     o coincide o no.
 *  2. **Por coincidencia (aproximada).** Para lo que entró por otra vía —el
 *     Garmin del atleta subiendo a los dos sitios— no hay id común. Se comparan
 *     comienzo, deporte y duración con tolerancia.
 *
 * La tolerancia no es un gusto: los relojes y las plataformas recortan la
 * actividad de forma distinta (auto-pausa, el "guardar" tardío), así que la
 * misma sesión aparece con minutos de diferencia. Se admite hasta 20 minutos de
 * separación en el comienzo y un 10% de diferencia de duración; por debajo de
 * eso son duplicados de verdad, y por encima son dos entrenos distintos del
 * mismo día. Son PARÁMETROS, no verdades: si un caso real los desmiente, se
 * cambian aquí y en un solo sitio.
 */

/** Lo mínimo que hace falta de una actividad para emparejarla. */
export interface CandidataDedupe {
  /** Comienzo en hora local, en ISO. */
  startLocal: string;
  /** Duración en movimiento, en segundos. */
  movingTimeS: number | null;
  /** Deporte, en el vocabulario de cada plataforma. */
  type: string | null;
}

export interface StravaCandidata extends CandidataDedupe {
  id: number;
}

export interface IcuCandidata extends CandidataDedupe {
  id: string;
  source: string | null;
  externalId: string | null;
}

/** Cuánto puede separarse el comienzo de la misma sesión, en minutos. */
export const TOLERANCIA_INICIO_MIN = 20;
/** Cuánto puede diferir la duración, en tanto por uno. */
export const TOLERANCIA_DURACION = 0.1;

/**
 * Deporte normalizado. intervals.icu usa `Ride`/`Run`/`Swim` y Strava
 * `Ride`/`Run`/`Swim`/`VirtualRide`… — se reduce a la familia, que es lo único
 * que necesita el emparejado (una salida en rodillo y la misma en carretera no
 * son la misma sesión, pero tampoco van a coincidir en hora).
 */
export function familiaDeporte(type: string | null): string | null {
  if (!type) return null;
  const t = type.toLowerCase();
  if (t.includes("swim")) return "swim";
  if (t.includes("ride") || t.includes("bike") || t.includes("cycl")) return "ride";
  if (t.includes("run") || t.includes("walk") || t.includes("hike")) return "run";
  return t;
}

function minutosEntre(a: string, b: string): number | null {
  const ta = new Date(a).getTime();
  const tb = new Date(b).getTime();
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return null;
  return Math.abs(ta - tb) / 60000;
}

/** ¿Son plausiblemente la misma sesión? (sin id común) */
export function pareceLaMisma(
  icu: CandidataDedupe,
  strava: CandidataDedupe,
): boolean {
  const separacion = minutosEntre(icu.startLocal, strava.startLocal);
  if (separacion === null || separacion > TOLERANCIA_INICIO_MIN) return false;

  const fi = familiaDeporte(icu.type);
  const fs = familiaDeporte(strava.type);
  // Si alguna de las dos no dice deporte, no se descarta por eso: la hora ya es
  // una señal fuerte. Si las dos lo dicen y no coinciden, son distintas.
  if (fi && fs && fi !== fs) return false;

  const di = icu.movingTimeS;
  const ds = strava.movingTimeS;
  if (di && ds) {
    const mayor = Math.max(di, ds);
    if (Math.abs(di - ds) / mayor > TOLERANCIA_DURACION) return false;
  }

  return true;
}

/**
 * Para cada actividad de intervals.icu, el id de Strava que le corresponde (o
 * `null`). Prioriza el emparejado exacto por `external_id`.
 *
 * Cada actividad de Strava se empareja UNA sola vez: dos sesiones de icu no
 * pueden reclamar la misma de Strava, que es lo que pasaría un día de doble
 * sesión con horas parecidas.
 */
export function emparejarConStrava(
  icuActividades: readonly IcuCandidata[],
  stravaActividades: readonly StravaCandidata[],
): Map<string, number | null> {
  const porId = new Map<string, StravaCandidata>();
  for (const s of stravaActividades) porId.set(String(s.id), s);

  const yaUsadas = new Set<number>();
  const resultado = new Map<string, number | null>();

  // Primera pasada: los exactos, que no admiten discusión.
  for (const a of icuActividades) {
    if (a.source === "STRAVA" && a.externalId && porId.has(a.externalId)) {
      const s = porId.get(a.externalId)!;
      resultado.set(a.id, s.id);
      yaUsadas.add(s.id);
    }
  }

  // Segunda: los aproximados, sobre lo que quede libre.
  for (const a of icuActividades) {
    if (resultado.has(a.id)) continue;
    const candidata = stravaActividades.find(
      (s) => !yaUsadas.has(s.id) && pareceLaMisma(a, s),
    );
    if (candidata) {
      resultado.set(a.id, candidata.id);
      yaUsadas.add(candidata.id);
    } else {
      resultado.set(a.id, null);
    }
  }

  return resultado;
}
