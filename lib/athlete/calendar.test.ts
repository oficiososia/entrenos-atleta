import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests para `fetchCalendarMonthOrThrow`.
 *
 * Verifica que:
 *  - Cuando ambas lecturas tienen éxito el resultado es un CalendarMonth con
 *    los días correctamente populados.
 *  - Si la query de assignments falla, la función lanza.
 *  - Si la lectura de actividades falla (cualquiera de sus dos fuentes), lanza.
 *  - Las actividades son de CUALQUIER fuente: una que solo llega por
 *    intervals.icu sale, y la misma sesión por Strava y por intervals.icu sale
 *    UNA vez.
 */

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: vi.fn(async () => "ath-1") }));

import { fetchCalendarMonthOrThrow } from "@/lib/athlete/calendar";
import { createClient } from "@/lib/supabase/server";

type QueryResult = { data: unknown; error: unknown };

/**
 * Construye un objeto que simula una query encadenada de Supabase.
 * Cada método del builder devuelve el mismo objeto; `await chain` se resuelve
 * con `result`.
 */
function makeChain(result: QueryResult) {
  const methods = [
    "select",
    "gte",
    "lte",
    "order",
    "limit",
    "range",
    "maybeSingle",
    "in",
    "eq",
    "single",
    "gt",
  ] as const;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chain: any = {};
  for (const m of methods) {
    chain[m] = vi.fn(() => chain);
  }
  chain.then = (
    resolve: (v: QueryResult) => unknown,
    reject: (e: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

/** Un cliente cuyo `from(tabla)` responde lo que diga `porTabla`. */
function cliente(porTabla: Record<string, QueryResult>) {
  const from = vi.fn((tabla: string) => makeChain(porTabla[tabla] ?? { data: [], error: null }));
  vi.mocked(createClient).mockResolvedValue(
    { from } as unknown as Awaited<ReturnType<typeof createClient>>,
  );
}

const assignmentRow = {
  id: "aaa-111",
  scheduled_date: "2026-08-05",
  status: "planned",
  custom_description: null,
  workouts: null,
  workout_sessions: { name: "Test session", disciplines: { code: "carrera" } },
};

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("fetchCalendarMonthOrThrow", () => {
  it("devuelve CalendarMonth con los días populados cuando ambas lecturas tienen éxito", async () => {
    cliente({ workout_assignments: { data: [assignmentRow], error: null } });

    const result = await fetchCalendarMonthOrThrow(2026, 8);

    expect(result.year).toBe(2026);
    expect(result.month).toBe(8);
    expect(result.days.has("2026-08-05")).toBe(true);
    const day = result.days.get("2026-08-05")!;
    expect(day.assignments).toHaveLength(1);
    expect(day.assignments[0].id).toBe("aaa-111");
    expect(day.loose_activities).toHaveLength(0);
  });

  it("lanza cuando la query de assignments falla", async () => {
    cliente({ workout_assignments: { data: null, error: { message: "assignments DB error" } } });
    await expect(fetchCalendarMonthOrThrow(2026, 8)).rejects.toThrow("assignments DB error");
  });

  it("lanza cuando falla la lectura de actividades de Strava", async () => {
    cliente({ strava_activities: { data: null, error: { message: "activities DB error" } } });
    await expect(fetchCalendarMonthOrThrow(2026, 8)).rejects.toThrow("activities DB error");
  });

  it("lanza cuando falla la de intervals.icu (media lectura sería un mes mentiroso)", async () => {
    cliente({ intervals_activities: { data: null, error: { message: "icu DB error" } } });
    await expect(fetchCalendarMonthOrThrow(2026, 8)).rejects.toThrow("icu DB error");
  });

  it("una actividad que solo llega por intervals.icu sale; la misma sesión por las dos vías, una vez", async () => {
    cliente({
      workout_assignments: { data: [assignmentRow], error: null },
      strava_activities: {
        data: [
          {
            id: 77,
            athlete_id: "ath-1",
            start_date_local: "2026-08-05T07:00:00+00:00",
            sport_type: "Run",
            moving_time_s: 3000,
            matched_assignment_id: "aaa-111",
          },
        ],
        error: null,
      },
      intervals_activities: {
        data: [
          // La misma carrera, vista por intervals.icu desde el reloj.
          {
            id: "i1",
            athlete_id: "ath-1",
            source: "GARMIN_CONNECT",
            start_date_local: "2026-08-05T07:02:00+00:00",
            type: "Run",
            moving_time_s: 2990,
            matched_strava_id: null,
            matched_assignment_id: null,
          },
          // Un nado que Strava no tiene.
          {
            id: "i2",
            athlete_id: "ath-1",
            source: "COROS",
            start_date_local: "2026-08-06T19:00:00+00:00",
            type: "OpenWaterSwim",
            moving_time_s: 1800,
            matched_strava_id: null,
            matched_assignment_id: null,
          },
        ],
        error: null,
      },
    });

    const result = await fetchCalendarMonthOrThrow(2026, 8);
    const dia5 = result.days.get("2026-08-05")!;
    expect(dia5.assignments[0].primary_match?.id).toBe("77");
    expect(dia5.loose_activities).toHaveLength(0);
    const dia6 = result.days.get("2026-08-06")!;
    expect(dia6.loose_activities.map((a) => a.id)).toEqual(["i2"]);
    expect(dia6.loose_activities[0].discipline_code).toBe("natacion");
  });
});
