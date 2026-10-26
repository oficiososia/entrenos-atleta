/**
 * Tests de `agenda.ts`.
 *
 * ## `eventCountdownLabel`
 * Antes vivía duplicado con reglas distintas en dos pantallas del mismo
 * producto: la portada (`GoalCard`) medía siempre en semanas y `/objetivos`
 * cambiaba a meses pasadas las 12 semanas. El mismo evento (ej. una carrera a
 * 44 semanas) leía "en 44 semanas" en una pantalla y "En 10 meses" en la otra.
 * Estos tests fijan la escala ÚNICA resultante para que no vuelva a divergir.
 *
 * ## `weeklySummary`
 * Bug original (agosto 2026): `count` solo incrementaba si el assignment tenía
 * actividad emparejada — así que una sesión de FUERZA marcada como hecha nunca
 * contaba. Fix: `count` = declaración del atleta (`status === "completed"`);
 * `tss`/tiempo/distancia/desnivel = solo de la actividad emparejada (cada número
 * dice la verdad de su fuente y no se mezclan).
 */

import { describe, expect, it } from "vitest";

import { estaHecha, eventCountdownLabel, weeklySummary } from "./agenda";
import type { AthleteAssignment } from "./queries";

const TODAY = "2026-01-01";

/** `TODAY` + n días, en UTC (mismo criterio que `parseIso`/`isoOfUtc`). */
function plusDays(n: number): string {
  const d = new Date(Date.UTC(2026, 0, 1));
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

describe("eventCountdownLabel", () => {
  it("un evento pasado siempre es 'Pasado', sin importar cuánto hace", () => {
    expect(eventCountdownLabel(plusDays(-1), TODAY)).toBe("Pasado");
    expect(eventCountdownLabel(plusDays(-400), TODAY)).toBe("Pasado");
  });

  it("hoy y mañana son casos con nombre propio, no '0 semanas' ni '1 día'", () => {
    expect(eventCountdownLabel(TODAY, TODAY)).toBe("Hoy");
    expect(eventCountdownLabel(plusDays(1), TODAY)).toBe("Mañana");
  });

  it("de 2 a 6 días muestra DÍAS — lo inminente no se redondea a semanas", () => {
    expect(eventCountdownLabel(plusDays(2), TODAY)).toBe("En 2 días");
    expect(eventCountdownLabel(plusDays(6), TODAY)).toBe("En 6 días");
  });

  it("de 1 a 12 semanas muestra SEMANAS — el rango en el que se organiza un plan", () => {
    expect(eventCountdownLabel(plusDays(7), TODAY)).toBe("En 1 semana");
    expect(eventCountdownLabel(plusDays(8), TODAY)).toBe("En 2 semanas"); // redondea hacia arriba
    expect(eventCountdownLabel(plusDays(13), TODAY)).toBe("En 2 semanas");
    expect(eventCountdownLabel(plusDays(14), TODAY)).toBe("En 2 semanas");
    expect(eventCountdownLabel(plusDays(84), TODAY)).toBe("En 12 semanas"); // 12 semanas exactas: aún semanas
  });

  it("pasadas las 12 semanas cambia a MESES — el caso que motivó el bug", () => {
    // Antes: GoalCard seguía diciendo "en 13 semanas"; /objetivos ya decía
    // "En 3 meses". Con el helper único ambas pantallas leen esto.
    expect(eventCountdownLabel(plusDays(85), TODAY)).toBe("En 3 meses");
    expect(eventCountdownLabel(plusDays(200), TODAY)).toBe("En 7 meses");
    expect(eventCountdownLabel(plusDays(300), TODAY)).toBe("En 10 meses");
  });

  it("el mínimo de meses alcanzable es 3 — nunca hay singular 'En 1 mes'", () => {
    // weeks<=12 se queda con TODO lo <=12 semanas; en cuanto se pasa a meses
    // weeks ya es >=13, y round(13/4.345)=3. "En 1/2 mes(es)" es inalcanzable
    // por construcción — ver comentario en la implementación.
    expect(eventCountdownLabel(plusDays(85), TODAY)).not.toMatch(/1 mes\b/);
    expect(eventCountdownLabel(plusDays(85), TODAY)).not.toMatch(/2 meses/);
  });

  it("el caso real del bug — 44 semanas — da la MISMA unidad que antes divergía", () => {
    // 44 semanas ≈ 308 días. Antes: GoalCard "en 44 semanas", /objetivos
    // "En 10 meses". Ahora es un único valor determinista.
    const eventIso = plusDays(44 * 7);
    expect(eventCountdownLabel(eventIso, TODAY)).toBe("En 10 meses");
  });

  it("a un año o más, sin desglosar meses de más", () => {
    expect(eventCountdownLabel(plusDays(364), TODAY)).toBe("En 12 meses");
    expect(eventCountdownLabel(plusDays(400), TODAY)).toBe("Más de un año");
  });
});

// ─────────────────────────────────────────────────── weeklySummary tests ─────

/**
 * Fixture mínimo de AthleteAssignment. Solo los campos que usa `weeklySummary`.
 * Todos los demás quedan vacíos/null para no enmascarar el campo que se testa.
 */
function makeAssignment(
  overrides: Partial<AthleteAssignment> & {
    scheduled_date: string;
    status: AthleteAssignment["status"];
  },
): AthleteAssignment {
  const base: AthleteAssignment = {
    id: "test-id",
    scheduled_date: overrides.scheduled_date,
    scheduled_time: null,
    status: overrides.status,
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    title: "Test",
    discipline_code: null,
    description: "",
    structure: null,
    strength: [],
    bloques: null,
    planned: null,
    planned_tss: null,
    sin_datos_del_reloj: false,
    actividades_emparejadas: [],
    compliance: { kind: "pending", pct: null, basis: null },
  };
  return { ...base, ...overrides };
}

/** Actividad mínima para los tests. */
function makeActivity(
  overrides: Partial<{
    moving_time_s: number;
    total_elevation_gain: number;
    distance_m: number;
    tss: number;
  }> = {},
) {
  return {
    id: "1",
    name: "Test activity",
    sport_type: "Run",
    start_date_local: "2026-01-05T10:00:00",
    distance_m: overrides.distance_m ?? null,
    moving_time_s: overrides.moving_time_s ?? null,
    total_elevation_gain: overrides.total_elevation_gain ?? null,
    average_speed_ms: null,
    average_heartrate: null,
    max_heartrate: null,
    average_watts: null,
    max_watts: null,
    calories: null,
    has_heartrate: null,
    sin_hora: false,
    tss: overrides.tss ?? null,
    fuentes: ["intervals" as const],
    origen: "GARMIN_CONNECT",
  };
}

const WEEK = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"];

describe("weeklySummary — lo marcado sin datos del reloj cuenta lo planificado (26-oct)", () => {
  it("el nado de Alejandro: marcado, sin actividad → su tiempo, distancia y TSS planificados, y `segun_plan`", () => {
    const r = weeklySummary(
      [
        makeAssignment({
          scheduled_date: "2026-01-06",
          status: "completed",
          planned: { duration_s: 3117, distance_m: 3200 },
          planned_tss: 40,
          sin_datos_del_reloj: true,
        }),
        makeAssignment({
          id: "con-reloj",
          scheduled_date: "2026-01-07",
          status: "completed",
          planned: { duration_s: 3600, distance_m: 10000 },
          planned_tss: 50,
          actividades_emparejadas: [{ activity: makeActivity({ moving_time_s: 3000, distance_m: 9000, tss: 45 }), verdict: null as never }],
        }),
      ],
      WEEK,
    );
    expect(r).toMatchObject({ count: 2, time_s: 6117, distance_m: 12200, tss: 85, segun_plan: 1 });
  });
});

describe("weeklySummary — dos fuentes, dos verdades", () => {
  it("EL BUG: fuerza marcada como hecha sin actividad emparejada DEBE contar en 'count'", () => {
    // Este es el caso que motivó todo. Antes `count` permanecía en 0 porque el
    // loop hacía `if (!m) continue` antes de incrementarlo.
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "fuerza-1",
        scheduled_date: "2026-01-06",
        status: "completed",
        title: "Fuerza",
        actividades_emparejadas: [], // sin GPS, sin match
      }),
    ];

    const result = weeklySummary(items, WEEK);

    expect(result.count).toBe(1); // el atleta lo marcó hecho → cuenta
    expect(result.tss).toBe(0);   // sin actividad medida → 0, no inventado
    expect(result.time_s).toBe(0);
    expect(result.elev_m).toBe(0);
    expect(result.distance_m).toBe(0);
  });

  it("REGRESIÓN: un entreno con actividad emparejada sigue contando en AMBAS fuentes", () => {
    // Verifica que la separación no rompe el caso normal: un entreno de
    // resistencia con actividad emparejada debe contar en count Y aportar métricas.
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "run-1",
        scheduled_date: "2026-01-07",
        status: "completed",
        title: "Carrera",
        actividades_emparejadas: [
          {
            activity: makeActivity({
              moving_time_s: 3600,
              total_elevation_gain: 150,
              distance_m: 12000,
              tss: 85,
            }),
            verdict: { kind: "ok", label: "ok", reasons: [], expectedZones: [] },
          },
        ],
      }),
    ];

    const result = weeklySummary(items, WEEK);

    expect(result.count).toBe(1);
    expect(result.time_s).toBe(3600);
    expect(result.elev_m).toBe(150);
    expect(result.distance_m).toBe(12000);
    expect(result.tss).toBe(85);
  });

  it("semana mixta: fuerza (sin GPS) + carrera (con actividad) — count=2, TSS solo de la carrera", () => {
    // El caso más representativo de una semana real de triatleta.
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "fuerza-1",
        scheduled_date: "2026-01-05",
        status: "completed",
        title: "Fuerza",
        actividades_emparejadas: [], // sin GPS
      }),
      makeAssignment({
        id: "run-1",
        scheduled_date: "2026-01-07",
        status: "completed",
        title: "Carrera",
        actividades_emparejadas: [
          {
            activity: makeActivity({ moving_time_s: 2700, tss: 60, distance_m: 9000, total_elevation_gain: 50 }),
            verdict: { kind: "ok", label: "ok", reasons: [], expectedZones: [] },
          },
        ],
      }),
    ];

    const result = weeklySummary(items, WEEK);

    expect(result.count).toBe(2);       // fuerza + carrera, ambos hechos
    expect(result.tss).toBe(60);         // solo de la carrera; fuerza aporta 0
    expect(result.time_s).toBe(2700);    // solo de la carrera
    expect(result.distance_m).toBe(9000);
    expect(result.elev_m).toBe(50);
  });

  it("un entreno planeado (status 'planned') CON actividad emparejada SÍ cuenta (25-oct)", () => {
    // Antes no contaba si no lo marcaba: a quien entrena sin tocar la app (lo
    // suyo llega por TrainingPeaks o intervals.icu) le salía «0/13 hechos».
    // Lo hecho es lo hecho: `estaHecha`.
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "planned-1",
        scheduled_date: "2026-01-08",
        status: "planned",
        actividades_emparejadas: [
          {
            activity: makeActivity({ moving_time_s: 3600, tss: 100 }),
            verdict: { kind: "ok", label: "ok", reasons: [], expectedZones: [] },
          },
        ],
      }),
    ];

    const result = weeklySummary(items, WEEK);
    expect(result.count).toBe(1);
    expect(result.tss).toBe(100);
    expect(result.time_s).toBe(3600);
  });

  it("un entreno 'skipped' NO cuenta en hechos ni aporta métricas", () => {
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "skipped-1",
        scheduled_date: "2026-01-09",
        status: "skipped",
        actividades_emparejadas: [],
      }),
    ];

    const result = weeklySummary(items, WEEK);
    expect(result.count).toBe(0);
    expect(result.tss).toBe(0);
  });

  it("entrenos FUERA de la semana no se cuentan aunque estén completados", () => {
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "outside",
        scheduled_date: "2026-01-12", // fuera de WEEK (2026-01-05 a 11)
        status: "completed",
        actividades_emparejadas: [],
      }),
    ];

    const result = weeklySummary(items, WEEK);
    expect(result.count).toBe(0);
  });

  it("múltiples sesiones de fuerza en la misma semana acumulan en count correctamente", () => {
    const items: AthleteAssignment[] = [
      makeAssignment({ id: "f1", scheduled_date: "2026-01-06", status: "completed", actividades_emparejadas: [] }),
      makeAssignment({ id: "f2", scheduled_date: "2026-01-09", status: "completed", actividades_emparejadas: [] }),
      makeAssignment({ id: "f3", scheduled_date: "2026-01-11", status: "completed", actividades_emparejadas: [] }),
    ];

    const result = weeklySummary(items, WEEK);
    expect(result.count).toBe(3);
    expect(result.tss).toBe(0);
  });

  it("tss se redondea al entero más cercano (comportamiento pre-existente conservado)", () => {
    const items: AthleteAssignment[] = [
      makeAssignment({
        id: "r1",
        scheduled_date: "2026-01-07",
        status: "completed",
        actividades_emparejadas: [
          {
            activity: makeActivity({ tss: 84.6 }),
            verdict: { kind: "ok", label: "ok", reasons: [], expectedZones: [] },
          },
        ],
      }),
    ];

    const result = weeklySummary(items, WEEK);
    expect(result.tss).toBe(85);
  });
});

describe("weeklySummary — lo planificado (los Libres de TrainingPeaks también)", () => {
  it("suma la duración planificada de lo no saltado, hecho o no", () => {
    const items: AthleteAssignment[] = [
      makeAssignment({ id: "a", scheduled_date: "2026-01-06", status: "planned", planned: { duration_s: 2400, distance_m: 0 } }),
      makeAssignment({ id: "b", scheduled_date: "2026-01-07", status: "completed", planned: { duration_s: 3600, distance_m: 30000 } }),
      makeAssignment({ id: "c", scheduled_date: "2026-01-08", status: "skipped", planned: { duration_s: 1800, distance_m: 0 } }),
    ];
    expect(weeklySummary(items, WEEK).planned_time_s).toBe(6000);
  });
});

describe("estaHecha", () => {
  const act = { activity: makeActivity({ moving_time_s: 60 }), verdict: { kind: "ok", label: "ok", reasons: [], expectedZones: [] } } as AthleteAssignment["actividades_emparejadas"][number];
  it("marcada, o con actividad y no saltada", () => {
    expect(estaHecha({ status: "completed", actividades_emparejadas: [] })).toBe(true);
    expect(estaHecha({ status: "planned", actividades_emparejadas: [act] })).toBe(true);
    expect(estaHecha({ status: "planned", actividades_emparejadas: [] })).toBe(false);
    expect(estaHecha({ status: "skipped", actividades_emparejadas: [act] })).toBe(false);
  });
});
