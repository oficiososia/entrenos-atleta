import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests para `fetchCurrentMicrocycleTargetResult`.
 *
 * Verifica que:
 *  - Un error de BD devuelve `{ ok: false, error: '...' }`.
 *  - Sin datos (data: null) devuelve `{ ok: true, data: null }`.
 *  - Con datos devuelve `{ ok: true, data: CurrentMicrocycleTarget }`.
 *
 * La función recibe el supabase client como parámetro (inyección de dependencia
 * directa), así que no es necesario mockear `@/lib/supabase/server` — se pasa
 * directamente el mock del cliente.
 */

import {
  fetchCurrentMicrocycleTargetResult,
} from "@/lib/athlete/microcycle";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

type QueryResult = { data: unknown; error: unknown };

/**
 * Construye un mock de SupabaseClient cuya única query (`.from().select()...`)
 * se resuelve con `result`.
 */
function makeSupabaseMock(result: QueryResult): SupabaseClient<Database> {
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

  const from = vi.fn(() => chain);
  return { from } as unknown as SupabaseClient<Database>;
}

const ATHLETE_ID = "athlete-uuid-1234";
const WEEK_START = "2026-08-03";

describe("fetchCurrentMicrocycleTargetResult", () => {
  it("devuelve { ok: false, error } cuando la BD falla", async () => {
    const supabase = makeSupabaseMock({
      data: null,
      error: { message: "connection error" },
    });

    const result = await fetchCurrentMicrocycleTargetResult(
      supabase,
      ATHLETE_ID,
      WEEK_START,
    );

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.error).toBe("connection error");
  });

  it("devuelve { ok: true, data: null } cuando no hay microciclo para esa semana", async () => {
    const supabase = makeSupabaseMock({ data: null, error: null });

    const result = await fetchCurrentMicrocycleTargetResult(
      supabase,
      ATHLETE_ID,
      WEEK_START,
    );

    expect(result).toEqual({ ok: true, data: null });
  });

  it("devuelve { ok: true, data: CurrentMicrocycleTarget } cuando hay datos", async () => {
    const rawRow = {
      id: "micro-uuid-9999",
      week_start: WEEK_START,
      target_tss: 350,
      mesocycles: {
        notes: "Semana de carga",
        training_phases: { name: "Construcción" },
        periodizations: { athlete_id: ATHLETE_ID },
      },
    };

    const supabase = makeSupabaseMock({ data: rawRow, error: null });

    const result = await fetchCurrentMicrocycleTargetResult(
      supabase,
      ATHLETE_ID,
      WEEK_START,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).not.toBeNull();
      expect(result.data?.microcycleId).toBe("micro-uuid-9999");
      expect(result.data?.targetTss).toBe(350);
      expect(result.data?.mesocycleLabel).toBe("Semana de carga");
      expect(result.data?.weekStart).toBe(WEEK_START);
    }
  });

  it("usa el nombre de la fase cuando mesocycles.notes está vacío", async () => {
    const rawRow = {
      id: "micro-uuid-8888",
      week_start: WEEK_START,
      target_tss: null,
      mesocycles: {
        notes: "",
        training_phases: { name: "Volumen" },
        periodizations: { athlete_id: ATHLETE_ID },
      },
    };

    const supabase = makeSupabaseMock({ data: rawRow, error: null });

    const result = await fetchCurrentMicrocycleTargetResult(
      supabase,
      ATHLETE_ID,
      WEEK_START,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data?.mesocycleLabel).toBe("Volumen");
      expect(result.data?.targetTss).toBeNull();
    }
  });
});
