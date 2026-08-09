/**
 * TEMPORAL — banco de pruebas de la app completa. Se borra tras el visto bueno.
 *
 * Extiende `app/preview-diseno/fixtures.ts` en vez de tocarlo: las direcciones
 * A/B/C se fotografiaron con esos datos exactos y cambiarlos ahí movería
 * pantallas ya revisadas.
 *
 * Qué añade y POR QUÉ:
 *
 *  1. Matches de Strava en los entrenos completados de la semana. No es
 *     decoración: `weeklySummary()` solo suma un entreno si tiene
 *     `strava_matches[0].activity` (es de ahí de donde salen tiempo, desnivel,
 *     distancia y TSS reales). Con las fixtures desnudas la tarjeta «Esta
 *     semana» sale a CEROS y no hay nada que revisar.
 *
 *  2. Una semana ANTERIOR. `weekTrend()` compara dos resúmenes; sin la semana
 *     de antes no hay flechas de tendencia que mirar.
 *
 *  3. El objetivo del microciclo, con la MISMA forma que devuelve
 *     `fetchCurrentMicrocycleTarget()`.
 *
 * Los números son inventados —son fixtures— pero la FORMA es la que devuelve
 * `fetchMyAssignments()`, que es lo que se está probando.
 */
import type {
  AthleteAssignment,
  StravaActivityLite,
} from "@/lib/athlete/queries";
import type { CurrentMicrocycleTarget } from "@/lib/athlete/microcycle";

import { SEMANA, TODAY, weekIsos } from "../fixtures";

type Match = AthleteAssignment["strava_matches"][number];

function activity(
  iso: string,
  over: Partial<StravaActivityLite> & Pick<StravaActivityLite, "id" | "sport_type">,
): StravaActivityLite {
  return {
    name: "Actividad",
    start_date_local: `${iso}T07:30:00`,
    distance_m: null,
    moving_time_s: null,
    total_elevation_gain: null,
    average_speed_ms: null,
    average_heartrate: null,
    max_heartrate: null,
    average_watts: null,
    max_watts: null,
    calories: null,
    has_heartrate: true,
    tss: null,
    ...over,
  };
}

function match(a: StravaActivityLite): Match {
  return {
    activity: a,
    verdict: { kind: "ok", label: "Cumplido", reasons: [], expectedZones: [] },
  };
}

/** Semana actual con los completados ya "casados" con su actividad. */
export const SEMANA_FULL: AthleteAssignment[] = SEMANA.map((a) => {
  if (a.status !== "completed") return a;
  const seed: Record<string, Partial<StravaActivityLite>> = {
    a1: {
      id: 9_001,
      name: "Nado técnico",
      sport_type: "Swim",
      distance_m: 1_400,
      moving_time_s: 2_640,
      total_elevation_gain: 0,
      average_heartrate: 132,
      tss: 46,
    },
    a2: {
      id: 9_002,
      name: "Rodaje de tarde",
      sport_type: "Run",
      distance_m: 8_900,
      moving_time_s: 2_660,
      total_elevation_gain: 84,
      average_heartrate: 139,
      tss: 41,
    },
    a3: {
      id: 9_003,
      name: "Fuerza máxima",
      sport_type: "WeightTraining",
      distance_m: 0,
      moving_time_s: 3_900,
      total_elevation_gain: 0,
      average_heartrate: 118,
      tss: 38,
    },
  };
  const s = seed[a.id];
  if (!s) return a;
  return {
    ...a,
    strava_matches: [
      match(
        activity(a.scheduled_date, {
          id: s.id as number,
          sport_type: s.sport_type as string,
          ...s,
        }),
      ),
    ],
  };
});

/** Semana anterior — solo existe para que `weekTrend()` tenga con qué comparar. */
export const SEMANA_PREV: AthleteAssignment[] = (() => {
  const prev = weekIsos().map((iso) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  // Calibrada a propósito para que las CUATRO tendencias no salgan iguales: la
  // semana en curso queda por encima en tiempo y TSS, por debajo en desnivel e
  // igualada en número de entrenos. Así se ve una flecha de cada clase (y la
  // ausencia de flecha cuando `weekTrend` dice "flat").
  const seed: Array<[number, string, string, number, number, number, number]> = [
    // [díaIdx, título, sport, distancia_m, tiempo_s, desnivel_m, tss]
    [1, "Rodaje suave", "Run", 9_400, 3_000, 60, 42],
    [3, "Series de umbral", "Ride", 30_000, 2_700, 80, 44],
    [5, "Natación · Fondo", "Swim", 2_000, 2_500, 0, 32],
  ];
  return seed.map(([idx, title, sport, dist, time, elev, tss]) => ({
    id: `p${idx}`,
    scheduled_date: prev[idx],
    scheduled_time: null,
    status: "completed" as const,
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    title,
    discipline_code: null,
    description: "",
    structure: null,
    strength: [],
    planned: { distance_m: dist, duration_s: time },
    strava_matches: [
      match(
        activity(prev[idx], {
          id: 8_000 + idx,
          name: title,
          sport_type: sport,
          distance_m: dist,
          moving_time_s: time,
          total_elevation_gain: elev,
          tss,
        }),
      ),
    ],
    compliance: { kind: "ok" as const, pct: 100, basis: "duration" as const },
  }));
})();

/** Lo que devolvería `fetchCurrentMicrocycleTarget()` para esta semana. */
export const MICROCICLO: CurrentMicrocycleTarget = {
  targetTss: 640,
  microcycleId: "micro-fixture",
  mesocycleLabel: "Construcción",
  weekStart: weekIsos()[0],
};

/** El nombre del atleta lo da `requireAthlete()`; aquí va a mano. */
export const ATLETA_NOMBRE = "Marta Ibáñez";

export { TODAY };
