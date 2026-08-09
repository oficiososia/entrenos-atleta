/**
 * TEMPORAL — banco de pruebas visual. Se borra tras el visto bueno.
 *
 * La app vive detrás de login y no hay credenciales en el entorno, así que
 * las pantallas reales no se pueden fotografiar. Estas fixtures alimentan a
 * los componentes REALES (`HeroCard`, `WeekHeader`, `WeekStrip`,
 * `CompactCard`, `GoalCard`) con la MISMA forma de dato que devuelve
 * `fetchMyAssignments`, para poder medir el DOM que renderizan de verdad
 * (tamaños de fuente, alturas de toque, contraste) en vez de leer el CSS.
 */
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { WorkoutStructure } from "@/lib/workouts/structure";

/** Lunes de la semana que contiene `d`, en ISO. */
function isoAt(offsetDays: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export const TODAY = isoAt(0);
export function weekIsos(): string[] {
  const d = new Date(TODAY + "T12:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7; // 0 = lunes
  const monday = new Date(d);
  monday.setUTCDate(monday.getUTCDate() - dow);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday);
    x.setUTCDate(x.getUTCDate() + i);
    return x.toISOString().slice(0, 10);
  });
}

const seriesStructure: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "interval", duration_s: 900, target: { zone: "Z1" } },
    {
      type: "repeat",
      reps: 6,
      children: [
        { type: "interval", duration_s: 240, target: { zone: "Z4" } },
        { type: "rest", duration_s: 120, target: { zone: "Z1" } },
      ],
    },
    { type: "interval", duration_s: 600, target: { zone: "Z2" } },
    { type: "interval", duration_s: 600, target: { zone: "Z1" } },
  ],
};

const swimStructure: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "interval", distance_m: 400, target: { zone: "Z1" } },
    {
      type: "repeat",
      reps: 8,
      children: [
        { type: "interval", distance_m: 100, target: { zone: "Z3" }, send_off_s: 105 },
      ],
    },
    { type: "interval", distance_m: 200, target: { zone: "Z1" } },
  ],
};

const longRunStructure: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "interval", duration_s: 600, target: { zone: "Z1" } },
    { type: "interval", duration_s: 4200, target: { zone: "Z2" } },
    { type: "interval", duration_s: 600, target: { zone: "Z1" } },
  ],
};

function base(
  over: Partial<AthleteAssignment> & Pick<AthleteAssignment, "id" | "scheduled_date" | "title">,
): AthleteAssignment {
  return {
    scheduled_time: null,
    status: "planned",
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    discipline_code: null,
    description: "",
    structure: null,
    strength: [],
    planned: null,
    strava_matches: [],
    compliance: { kind: "pending", pct: null, basis: null },
    ...over,
  };
}

/** El entreno de HOY — el que el atleta abre sudando para ver qué le toca. */
export const HOY: AthleteAssignment = base({
  id: "hoy",
  scheduled_date: TODAY,
  title: "Series de umbral en llano",
  discipline_code: "ciclismo",
  description:
    "Calienta 15' suave. Luego 6 bloques de 4' al umbral con 2' de recuperación entre ellos. Mantén la cadencia por encima de 85 rpm en los bloques y no te vayas de vatios en el primero.",
  structure: seriesStructure,
  planned: { distance_m: 48_000, duration_s: 4_260 },
});

export const HOY_HECHO: AthleteAssignment = base({
  ...HOY,
  id: "hoy-hecho",
  status: "completed",
  athlete_rpe: 7,
  athlete_feeling: "good",
  athlete_feedback: "Los tres últimos bloques me costaron. Piernas cargadas del rodillo de ayer.",
  compliance: { kind: "ok", pct: 98, basis: "duration" },
  strava_matches: [
    {
      activity: {
        id: 123456,
        name: "Rodaje con series",
        sport_type: "Ride",
        start_date_local: TODAY + "T07:12:00",
        distance_m: 47_100,
        moving_time_s: 4_190,
        total_elevation_gain: 320,
        average_speed_ms: 11.2,
        average_heartrate: 148,
        max_heartrate: 176,
        average_watts: 212,
        max_watts: 540,
        calories: 890,
        has_heartrate: true,
        tss: 78,
      },
      verdict: "ok" as never,
    },
  ],
});

export const SEMANA: AthleteAssignment[] = (() => {
  const w = weekIsos();
  return [
    base({
      id: "a1",
      scheduled_date: w[0],
      title: "Natación · Técnica y ritmo",
      discipline_code: "natacion",
      description: "400 suave. 8x100 a ritmo de umbral saliendo cada 1:45. 200 suelto.",
      structure: swimStructure,
      planned: { distance_m: 1_400, duration_s: 2_700 },
      status: "completed",
      compliance: { kind: "ok", pct: 100, basis: "distance" },
    }),
    base({
      id: "a2",
      scheduled_date: w[1],
      title: "Rodaje suave",
      discipline_code: "carrera",
      description: "Rodaje continuo en Z2. Sin mirar el ritmo.",
      structure: longRunStructure,
      planned: { distance_m: 12_000, duration_s: 3_600 },
      status: "completed",
      compliance: { kind: "partial", pct: 74, basis: "duration" },
    }),
    base({
      id: "a3",
      scheduled_date: w[2],
      title: "Fuerza · Fuerza máxima",
      description: "4 x 6 (12) ~75% 1RM. R:2m",
      strength: [
        { ord: 1, name: "Sentadilla trasera", regimen: "carga", sets: 4, reps: 6, duration_s: null, pct_1rm: 75, rest_s: 120, principal: true, note: null },
        { ord: 2, name: "Peso muerto", regimen: "carga", sets: 3, reps: 6, duration_s: null, pct_1rm: 85, rest_s: 120, principal: false, note: null },
        { ord: 3, name: "Plancha frontal", regimen: "tiempo", sets: 3, reps: null, duration_s: 45, pct_1rm: null, rest_s: 60, principal: false, note: null },
      ],
      planned: { distance_m: 0, duration_s: 3_000 },
      status: "completed",
      compliance: { kind: "off", pct: 130, basis: "duration" },
    }),
    HOY,
    base({
      id: "a5",
      scheduled_date: w[4],
      title: "Natación · Fondo",
      discipline_code: "natacion",
      structure: swimStructure,
      description: "Continuo largo en Z2.",
      planned: { distance_m: 2_500, duration_s: 3_300 },
    }),
    base({
      id: "a6",
      scheduled_date: w[5],
      title: "Salida larga con grupo",
      discipline_code: "ciclismo",
      description: "3 h en Z2 con los repechos a rueda. Come cada 45'.",
      structure: longRunStructure,
      planned: { distance_m: 95_000, duration_s: 10_800 },
    }),
    base({
      id: "a7",
      scheduled_date: w[6],
      title: "Tirada larga",
      discipline_code: "carrera",
      description: "90' en Z2 acabando los últimos 10' a ritmo de maratón.",
      structure: longRunStructure,
      planned: { distance_m: 18_000, duration_s: 5_400 },
    }),
  ];
})();

/** Índice del día de hoy dentro de la semana (0 = lunes). */
export const TODAY_INDEX = weekIsos().indexOf(TODAY);

export const NEXT_A = {
  id: "evt-a",
  name: "Ironman 70.3 Barcelona",
  event_date: isoAt(38),
  priority: "A" as const,
  discipline_code: null,
};
