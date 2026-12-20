/**
 * Sin la migración `strength_set_logs` (la tabla no existe), la fuerza guiada
 * AVISA y NO ROMPE: la lectura devuelve `seriesDisponibles: false`, guardar las
 * series devuelve `falta: true` y cerrar la sesión la marca hecha igual, con el
 * resumen de las series en el comentario.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const TABLA_QUE_FALTA = {
  code: "PGRST205",
  message: "Could not find the table 'public.strength_set_logs' in the schema cache",
};

const logAssignment = vi.fn();

const sesion = {
  id: "a1",
  status: "planned",
  strength: [{ id: 7, exercise_id: 3, ord: 1, sets: 3, reps: 5, regimen: "carga" }],
};

/** Un cliente de Supabase de mentira: `workout_assignments` existe, `strength_set_logs` no. */
function cliente() {
  const consulta = (tabla: string) => {
    const resultado =
      tabla === "strength_set_logs"
        ? { data: null, error: TABLA_QUE_FALTA }
        : { data: { scheduled_date: "2026-12-20" }, error: null };
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "neq", "not", "order", "limit"]) q[m] = () => q;
    q.maybeSingle = async () => resultado;
    q.upsert = async () => resultado;
    q.then = (ok: (r: unknown) => unknown) => Promise.resolve(resultado).then(ok);
    return q;
  };
  return { from: consulta };
}

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => cliente() }));
vi.mock("@/lib/athlete/queries", () => ({
  fetchMyAssignmentsOrThrow: async () => [sesion],
  logAssignment: (...args: unknown[]) => logAssignment(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

describe("fuerza guiada sin la tabla strength_set_logs", () => {
  beforeEach(() => {
    logAssignment.mockReset();
    logAssignment.mockResolvedValue({ ok: true });
  });

  it("detecta la tabla que falta por código y por mensaje", async () => {
    const { esTablaQueFalta } = await import("./queries");
    expect(esTablaQueFalta({ code: "PGRST205" })).toBe(true);
    expect(esTablaQueFalta({ code: "42P01" })).toBe(true);
    expect(esTablaQueFalta({ message: 'relation "strength_set_logs" does not exist' })).toBe(true);
    expect(esTablaQueFalta({ code: "23505", message: "duplicate key" })).toBe(false);
    expect(esTablaQueFalta(null)).toBe(false);
  });

  it("la lectura devuelve la sesión con seriesDisponibles: false", async () => {
    const { leerSesionDeFuerza } = await import("./queries");
    const r = await leerSesionDeFuerza("a1");
    expect(r).not.toBeNull();
    expect(r!.seriesDisponibles).toBe(false);
    expect(r!.ultimas.size).toBe(0);
  });

  it("guardar las series devuelve falta: true, sin lanzar", async () => {
    const { guardarSeries } = await import("./queries");
    const r = await guardarSeries("a1", [
      { item_id: 7, set_no: 1, reps_done: 5, load_kg: 60, duration_s: null, done_at: "2026-12-20T10:00:00Z" },
    ]);
    expect(r).toEqual({ ok: false, falta: true });
  });

  it("cerrar la sesión la marca hecha y lleva el resumen al comentario", async () => {
    const { terminarFuerzaGuiada } = await import("@/app/(app)/fuerza/[id]/actions");
    const r = await terminarFuerzaGuiada({
      assignmentId: "a1",
      filas: [{ item_id: 7, set_no: 1, reps_done: 5, load_kg: 60, duration_s: null, done_at: "2026-12-20T10:00:00Z" }],
      rpe: 7,
      nota: "Bien",
      resumenTexto: "Sentadilla: 5 × 60 kg",
    });
    expect(r).toEqual({ ok: true, seriesGuardadas: false });
    expect(logAssignment).toHaveBeenCalledTimes(1);
    const [, datos] = logAssignment.mock.calls[0] as [string, { status: string; feedback: string }];
    expect(datos.status).toBe("completed");
    expect(datos.feedback).toContain("Series: Sentadilla: 5 × 60 kg");
  });
});
