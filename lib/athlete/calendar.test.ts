import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests para `fetchCalendarMonthOrThrow`.
 *
 * Verifica que:
 *  - Cuando ambas queries tienen éxito el resultado es un CalendarMonth con los
 *    días correctamente populados.
 *  - Si la query de assignments (aRes) falla, la función lanza.
 *  - Si la query de actividades (sRes) falla, la función lanza.
 */

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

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

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("fetchCalendarMonthOrThrow", () => {
  it("devuelve CalendarMonth con los días populados cuando ambas queries tienen éxito", async () => {
    const assignmentRow = {
      id: "aaa-111",
      scheduled_date: "2026-08-05",
      status: "planned",
      custom_description: null,
      workouts: null,
      workout_sessions: { name: "Test session", disciplines: { code: "carrera" } },
    };

    // Primera llamada → assignments; segunda → activities
    let callCount = 0;
    const from = vi.fn(() => {
      callCount++;
      if (callCount === 1) {
        return makeChain({ data: [assignmentRow], error: null });
      }
      // strava_activities — ninguna para simplificar
      return makeChain({ data: [], error: null });
    });

    vi.mocked(createClient).mockResolvedValue(
      { from } as unknown as Awaited<ReturnType<typeof createClient>>,
    );

    const result = await fetchCalendarMonthOrThrow(2026, 8);

    expect(result.year).toBe(2026);
    expect(result.month).toBe(8);
    expect(result.days.has("2026-08-05")).toBe(true);
    const day = result.days.get("2026-08-05")!;
    expect(day.assignments).toHaveLength(1);
    expect(day.assignments[0].id).toBe("aaa-111");
    expect(day.loose_activities).toHaveLength(0);
  });

  it("lanza cuando la query de assignments (aRes) falla", async () => {
    let callCount = 0;
    const from = vi.fn(() => {
      callCount++;
      if (callCount === 1) {
        return makeChain({ data: null, error: { message: "assignments DB error" } });
      }
      return makeChain({ data: [], error: null });
    });

    vi.mocked(createClient).mockResolvedValue(
      { from } as unknown as Awaited<ReturnType<typeof createClient>>,
    );

    await expect(fetchCalendarMonthOrThrow(2026, 8)).rejects.toThrow(
      "assignments DB error",
    );
  });

  it("lanza cuando la query de actividades (sRes) falla", async () => {
    let callCount = 0;
    const from = vi.fn(() => {
      callCount++;
      if (callCount === 1) {
        return makeChain({ data: [], error: null });
      }
      return makeChain({ data: null, error: { message: "activities DB error" } });
    });

    vi.mocked(createClient).mockResolvedValue(
      { from } as unknown as Awaited<ReturnType<typeof createClient>>,
    );

    await expect(fetchCalendarMonthOrThrow(2026, 8)).rejects.toThrow(
      "activities DB error",
    );
  });
});
