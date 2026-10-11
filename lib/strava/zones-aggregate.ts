// ESPEJO de entrenos-online/lib/strava/zones-aggregate.ts — adaptado: + pickDefaultTimeframe, el rango por defecto de /analitica. Un arreglo aquí debe llevarse allí (y al revés).
/**
 * Agregador puro de tiempo-en-zonas a partir de filas de
 * `strava_activity_details` (join con `strava_activities`).
 *
 * Sin dependencias de Supabase ni de Next; vale para server y testing.
 * Cross-repo: duplicado en `entrenos-online/lib/strava/zones-aggregate.ts`.
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";
import { sportToDiscipline } from "@/lib/strava/discipline";

export type ZoneMetric = "hr" | "power" | "pace";
/** 9999 = "All" (sin límite temporal). */
export type Timeframe = 7 | 30 | 90 | 9999;

export interface ZoneBucket {
  zone?: string;
  time: number;
}

export interface AggregateZoneRow {
  hr_zone_buckets: ZoneBucket[] | null;
  power_zone_buckets: ZoneBucket[] | null;
  sport_type: string | null;
  start_date_local: string;
}

export interface AggregatedZones {
  metric: ZoneMetric;
  totalSeconds: number;
  perZone: { z: number; seconds: number; pct: number }[];
  activitiesIncluded: number;
}

/**
 * Suma tiempos por zona aplicando el filtro de disciplina (`"all"` = sin
 * filtrar). Si una actividad no tiene buckets para la métrica solicitada,
 * se ignora.
 *
 * TODO: actualmente `metric === "pace"` retorna 0s/0 actividades — no hay
 * `pace_zone_buckets` persistido en `strava_activity_details`. Cuando se
 * añadan habrá que extender `AggregateZoneRow` y el switch interno.
 */
const MS_PER_DAY = 86_400_000;

/**
 * Periodo por defecto cuando el atleta no ha elegido ninguno explícitamente:
 * el más corto de los fijos (7/30/90/Todo) que SÍ contiene su última
 * actividad conocida.
 *
 * Sin esto, un atleta cuya última actividad tiene más de 30 días (fuera de
 * temporada, lesión, viaje...) abría "Tiempo en zonas" en blanco por
 * defecto aunque tuviera historial de sobra un poco más atrás — el filtro
 * más corto no es "el normal", es simplemente el primero que probamos.
 *
 * `lastActivityIso === null` (nunca ha sincronizado nada) cae en "Todo":
 * ningún periodo más corto va a encontrar algo que el más largo no
 * encuentre. El llamante debe tratar ese mismo `null` como señal para
 * explicar el vacío como "no hay actividades" y no como "cambia el
 * filtro" — ver `AnaliticaPage`.
 *
 * Pura y sin acceso a datos a propósito: quien la llama decide CÓMO
 * consigue `lastActivityIso` (una sola fila, sin disparar el agregado de
 * zonas una vez por cada rango candidato).
 */
export function pickDefaultTimeframe(
  lastActivityIso: string | null,
  now: Date = new Date(),
): Timeframe {
  if (!lastActivityIso) return 9999;
  const lastMs = new Date(lastActivityIso).getTime();
  if (Number.isNaN(lastMs)) return 9999;
  const daysSince = (now.getTime() - lastMs) / MS_PER_DAY;
  if (daysSince <= 7) return 7;
  if (daysSince <= 30) return 30;
  if (daysSince <= 90) return 90;
  return 9999;
}

export function aggregateZones(
  rows: AggregateZoneRow[],
  metric: ZoneMetric,
  discipline: DisciplineCode | "all",
  maxZones?: number,
): AggregatedZones {
  const max = maxZones ?? (metric === "power" ? 7 : 5);
  const filtered =
    discipline === "all"
      ? rows
      : rows.filter((r) => sportToDiscipline(r.sport_type) === discipline);

  const sums = new Array<number>(max).fill(0);
  let included = 0;

  if (metric !== "pace") {
    for (const r of filtered) {
      const b = metric === "power" ? r.power_zone_buckets : r.hr_zone_buckets;
      if (!b || b.length === 0) continue;
      included++;
      for (let i = 0; i < Math.min(b.length, max); i++) {
        sums[i] += b[i].time ?? 0;
      }
    }
  }

  const total = sums.reduce((a, x) => a + x, 0);
  return {
    metric,
    totalSeconds: total,
    activitiesIncluded: included,
    perZone: sums.map((s, i) => ({
      z: i + 1,
      seconds: s,
      pct: total > 0 ? (s / total) * 100 : 0,
    })),
  };
}
