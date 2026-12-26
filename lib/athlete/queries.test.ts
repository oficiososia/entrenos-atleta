import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";

/**
 * Contrato de `logAssignment` con la RPC `athlete_log_assignment`.
 *
 * Por qué existe este fichero: la RPC está declarada `returns void`, así que a
 * primera vista el 0-filas de RLS sería INDISTINGUIBLE del éxito (la misma
 * trampa que en el repo del coach: un UPDATE que RLS reduce a 0 filas devuelve
 * 204 y se contaba como escrito). No lo es, y la razón es una sola línea de
 * `supabase/migrations/20260530193219_athlete_rpe_feeling.sql`:
 *
 *     if not found then raise exception 'asignacion no encontrada o sin permiso';
 *
 * Ese `raise` viaja como error de PostgREST y llega aquí en `error`. Estos
 * tests fijan esa dependencia: si alguien reescribe la RPC y quita el
 * `if not found`, el silencio vuelve — y estos tests son el sitio donde
 * quedará escrito que eso era lo que sostenía la detección.
 */

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
// Las actividades se leen por atleta (lib/actividades/leer.ts): uno resuelto.
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: vi.fn(async () => "ath-1") }));

import {
  logAssignment,
  fetchMyAssignments,
  fetchMyAssignmentsOrThrow,
  fetchMyAssignmentsSinActividades,
  fetchNextScheduledDate,
  fetchNextScheduledDateOrThrow,
  fetchMyActivitiesForSummaryOrThrow,
} from "@/lib/athlete/queries";
import { createClient } from "@/lib/supabase/server";

const ID = "11111111-2222-3333-4444-555555555555";

type RpcError = { message: string; code?: string } | null;

/** Cliente reducido a un `rpc()` que devuelve el error que le digamos. */
function install(error: RpcError) {
  const rpc = vi.fn(async () => ({ data: null, error }));
  vi.mocked(createClient).mockResolvedValue(
    { rpc } as unknown as Awaited<ReturnType<typeof createClient>>,
  );
  return rpc;
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("logAssignment", () => {
  it("pasa los cinco parámetros a la RPC con null explícito en los ausentes", async () => {
    const rpc = install(null);

    const res = await logAssignment(ID, { status: "completed" });

    expect(res).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("athlete_log_assignment", {
      p_assignment_id: ID,
      p_status: "completed",
      p_feedback: null,
      p_rpe: null,
      p_feeling: null,
    });
  });

  it("EL CASO CLAVE: el `raise exception` del 0-filas se devuelve como fallo", async () => {
    install({ message: "asignacion no encontrada o sin permiso", code: "P0001" });

    const res = await logAssignment(ID, { status: "completed" });

    expect(res.ok).toBe(false);
    expect(res.ok === false && res.code).toBe("P0001");
    expect(res.ok === false && res.error).toContain("no encontrada");
  });

  it("propaga el código SQLSTATE para que el llamador pueda distinguir causas", async () => {
    install({ message: "Could not find the function", code: "PGRST202" });

    const res = await logAssignment(ID, { status: "completed" });

    expect(res.ok === false && res.code).toBe("PGRST202");
  });

  it("un error sin código no rompe el tipo — `code` queda a null", async () => {
    install({ message: "network error" });

    const res = await logAssignment(ID, { status: "completed" });

    expect(res).toEqual({ ok: false, error: "network error", code: null });
  });

  it("no llama a la RPC si falta el id", async () => {
    const rpc = install(null);

    const res = await logAssignment("", { status: "completed" });

    expect(res.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("envía el feedback subjetivo completo", async () => {
    const rpc = install(null);

    await logAssignment(ID, { feedback: "buenas sensaciones", rpe: 7, feeling: "good" });

    expect(rpc).toHaveBeenCalledWith("athlete_log_assignment", {
      p_assignment_id: ID,
      p_status: null,
      p_feedback: "buenas sensaciones",
      p_rpe: 7,
      p_feeling: "good",
    });
  });
});

/* ------------------------------------------------------------------ */
/* Helpers para query encadenada                                        */
/* ------------------------------------------------------------------ */

type QueryResult = { data: unknown; error: unknown };

/**
 * Construye un objeto que simula una query de Supabase encadenada
 * (`.from().select().gte()...`). Cada método devuelve el mismo objeto para
 * permitir el encadenado; cuando se hace `await chain` se resuelve con
 * `result`.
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
  // Make it thenable (awaitable)
  chain.then = (
    resolve: (v: QueryResult) => unknown,
    reject: (e: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

/** Instala un cliente cuyo `from(tabla)` responde lo que diga `porTabla` (vacío si no lo dice). */
function installPorTabla(porTabla: Record<string, QueryResult>) {
  const from = vi.fn((tabla: string) => makeChain(porTabla[tabla] ?? { data: [], error: null }));
  vi.mocked(createClient).mockResolvedValue(
    { from } as unknown as Awaited<ReturnType<typeof createClient>>,
  );
  return { from };
}

/** Instala un cliente cuyo `from()` siempre devuelve `chain`. */
function installChain(result: QueryResult) {
  const chain = makeChain(result);
  const from = vi.fn(() => chain);
  vi.mocked(createClient).mockResolvedValue(
    { from } as unknown as Awaited<ReturnType<typeof createClient>>,
  );
  return { from, chain };
}

/* ------------------------------------------------------------------ */
/* fetchMyAssignmentsOrThrow                                            */
/* ------------------------------------------------------------------ */

describe("fetchMyAssignmentsOrThrow", () => {
  it("lanza cuando la BD devuelve error", async () => {
    installChain({ data: null, error: { message: "DB error" } });
    await expect(fetchMyAssignmentsOrThrow()).rejects.toThrow("DB error");
  });

  it("devuelve los datos cuando la BD no falla (sin actividades vinculadas)", async () => {
    // Primera llamada: assignments (vacía → no hace segunda llamada)
    installChain({ data: [], error: null });
    const result = await fetchMyAssignmentsOrThrow();
    expect(result).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* La asimetría deliberada de las dos variantes                         */
/* ------------------------------------------------------------------ */

/**
 * `fetchMyAssignments` y `fetchMyAssignmentsOrThrow` comparten una única
 * implementación (`loadAssignments`), y el ÚNICO punto en que difieren es qué
 * hacen si falla la SEGUNDA lectura, la de las actividades (intervals.icu y
 * TrainingPeaks, `lib/actividades/leer.ts`):
 *
 *   - la tolerante sigue adelante y devuelve las asignaciones sin matches,
 *   - la `OrThrow` lanza, porque su contrato es "todo fallo de BD es visible".
 *
 * Este bloque fija esa asimetría. Sin él, unificar las dos funciones sobre la
 * que lanza haría que la agenda del atleta se vaciara entera cada vez que
 * fallase la consulta de actividades, que es un dato accesorio.
 */
describe("fetchMyAssignments vs OrThrow cuando falla SOLO la query de actividades", () => {
  const ASSIGNMENT_ROW = {
    id: "asg-1",
    scheduled_date: "2026-01-10",
    scheduled_time: null,
    status: "planned",
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    custom_description: "Rodaje suave 45'",
    workouts: null,
    workout_sessions: null,
    strength_session_items: null,
  };

  /** assignments OK; actividades (cualquiera de sus dos fuentes) con error. */
  function installActivitiesFailure() {
    installPorTabla({
      workout_assignments: { data: [ASSIGNMENT_ROW], error: null },
      intervals_activities: { data: null, error: { message: "activities boom" } },
    });
  }

  it("la tolerante SIGUE devolviendo las asignaciones (no `[]`), sin matches", async () => {
    installActivitiesFailure();

    const result = await fetchMyAssignments();

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("asg-1");
    expect(result[0].actividades_emparejadas).toEqual([]);
    expect(console.error).toHaveBeenCalledWith(
      "[fetchMyAssignments] activities",
      expect.stringContaining("activities boom"),
    );
  });

  it("la variante OrThrow sí lanza", async () => {
    installActivitiesFailure();

    await expect(fetchMyAssignmentsOrThrow()).rejects.toThrow("activities boom");
  });
});

/**
 * La barra lateral de escritorio pinta la sesión de hoy (título, deporte,
 * primera línea y estado) en TODAS las pantallas: no lee actividades, y lo que
 * devuelve es lo mismo que sale con ellas.
 */
describe("fetchMyAssignmentsSinActividades", () => {
  const FILA = {
    id: "asg-1",
    scheduled_date: "2026-01-10",
    scheduled_time: null,
    status: "completed",
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    custom_description: "Carrera\nRodaje suave 45'",
    workouts: null,
    workout_sessions: null,
    strength_session_items: null,
  };
  const DIA = { from: "2026-01-10", to: "2026-01-10" };

  it("lee SOLO `workout_assignments`", async () => {
    const { from } = installPorTabla({ workout_assignments: { data: [FILA], error: null } });
    await fetchMyAssignmentsSinActividades(DIA);
    expect(from.mock.calls.map(([t]) => t)).toEqual(["workout_assignments"]);
  });

  it("devuelve lo mismo, campo a campo, que la lectura con actividades", async () => {
    const actividad = {
      id: "i1",
      athlete_id: "ath-1",
      type: "Run",
      start_date_local: "2026-01-10T08:00:00+00:00",
      moving_time_s: 2700,
      distance_m: 9000,
      matched_assignment_id: "asg-1",
    };
    installPorTabla({
      workout_assignments: { data: [FILA], error: null },
      intervals_activities: { data: [actividad], error: null },
    });
    const [sin] = await fetchMyAssignmentsSinActividades(DIA);
    const [con] = await fetchMyAssignments(DIA);
    expect(con.actividades_emparejadas).toHaveLength(1);
    expect(con).toMatchObject(sin);
    expect(Object.keys(sin).sort()).toEqual(
      ["description", "discipline_code", "id", "scheduled_date", "status", "strength", "title"],
    );
  });

  it("si falla la base, `[]` y queda registrado (como `fetchMyAssignments`)", async () => {
    installChain({ data: null, error: { message: "timeout" } });
    expect(await fetchMyAssignmentsSinActividades(DIA)).toEqual([]);
    expect(console.error).toHaveBeenCalled();
  });
});

/* ------------------------------------------------------------------ */
/* fetchNextScheduledDateOrThrow                                        */
/* ------------------------------------------------------------------ */

describe("la sensación que se lee de la base", () => {
  const leer = async (athlete_feeling: unknown) => {
    installPorTabla({
      workout_assignments: {
        data: [{
          id: "asg-1",
          scheduled_date: "2026-01-10",
          scheduled_time: null,
          status: "completed",
          athlete_feedback: null,
          athlete_rpe: 5,
          athlete_feeling,
          custom_description: "Rodaje suave 45'",
          workouts: null,
          workout_sessions: null,
          strength_session_items: null,
        }],
        error: null,
      },
      intervals_activities: { data: [], error: null },
    });
    const [a] = await fetchMyAssignments({ from: "2026-01-10", to: "2026-01-10" });
    return a.athlete_feeling;
  };

  it("las cinco que admite la base pasan tal cual, y sin ella es `null`", async () => {
    for (const s of ["very_bad", "bad", "normal", "good", "very_good"]) expect(await leer(s)).toBe(s);
    expect(await leer(null)).toBeNull();
  });

  it("un valor desconocido es «sin sensación»: no llega a ninguna pantalla", async () => {
    for (const s of ["great", "ok", "", "toString", 4]) expect(await leer(s)).toBeNull();
  });
});

describe("fetchNextScheduledDateOrThrow", () => {
  it("lanza cuando la BD devuelve error", async () => {
    installChain({ data: null, error: { message: "connection refused" } });
    await expect(fetchNextScheduledDateOrThrow("2026-01-01")).rejects.toThrow(
      "connection refused",
    );
  });

  it("devuelve null cuando no hay entrenos programados (dato válido)", async () => {
    installChain({ data: null, error: null });
    const result = await fetchNextScheduledDateOrThrow("2026-01-01");
    expect(result).toBeNull();
  });

  it("devuelve la fecha del próximo entreno", async () => {
    installChain({
      data: { scheduled_date: "2026-01-15" },
      error: null,
    });
    const result = await fetchNextScheduledDateOrThrow("2026-01-01");
    expect(result).toBe("2026-01-15");
  });
});

/**
 * El envoltorio que usan Hoy y /calendario. Antes devolvía `null` también ante
 * un fallo, y la pantalla decía «aún no tienes entrenos».
 */
describe("fetchNextScheduledDate", () => {
  it("un fallo de consulta es ok:false, NO «no hay próximos entrenos»", async () => {
    installChain({ data: null, error: { message: "statement timeout" } });
    expect(await fetchNextScheduledDate("2026-01-01")).toEqual({ ok: false });
  });

  it("sin entrenos por delante es ok:true con iso null", async () => {
    installChain({ data: null, error: null });
    expect(await fetchNextScheduledDate("2026-01-01")).toEqual({
      ok: true,
      iso: null,
    });
  });
});

/* ------------------------------------------------------------------ */
/* fetchMyActivitiesForSummaryOrThrow                                  */
/* ------------------------------------------------------------------ */

describe("fetchMyActivitiesForSummaryOrThrow", () => {
  it("lanza cuando la BD devuelve error", async () => {
    installChain({ data: null, error: { message: "timeout" } });
    await expect(fetchMyActivitiesForSummaryOrThrow()).rejects.toThrow("timeout");
  });

  it("devuelve los datos cuando la BD no falla", async () => {
    const resumen = {
      start_date_local: "2026-01-10T08:00:00",
      sport_type: "Run",
      distance_m: 10000,
      moving_time_s: 3600,
      total_elevation_gain: 50,
    };
    const { sport_type, ...fila } = resumen;
    installPorTabla({
      intervals_activities: { data: [{ id: "i1", athlete_id: "ath-1", type: sport_type, ...fila }], error: null },
    });
    const result = await fetchMyActivitiesForSummaryOrThrow();
    expect(result).toEqual([resumen]);
  });

  it("cuenta las de intervals.icu y la misma sesión por intervals.icu y TrainingPeaks UNA vez", async () => {
    installPorTabla({
      intervals_activities: {
        data: [
          { id: "i1", athlete_id: "ath-1", type: "Run", start_date_local: "2026-01-10T08:01:00+00:00", moving_time_s: 3580, distance_m: 10000 },
          { id: "i2", athlete_id: "ath-1", type: "Swim", start_date_local: "2026-01-11T19:00:00+00:00", moving_time_s: 1800, distance_m: 2000 },
        ],
        error: null,
      },
      trainingpeaks_activities: {
        data: [
          // La misma carrera, en el histórico de TrainingPeaks.
          { id: "tp-00000000-0000-0000-0000-000000000001", athlete_id: "ath-1", workout_day: "2026-01-10", start_date_local: "2026-01-10T00:00:00+00:00", sport_type: "Run", moving_time_s: 3600 },
        ],
        error: null,
      },
    });
    const result = await fetchMyActivitiesForSummaryOrThrow();
    expect(result.map((r) => r.sport_type)).toEqual(["Swim", "Run"]);
  });
});
