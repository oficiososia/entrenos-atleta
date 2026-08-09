import { describe, it, expect, vi, beforeEach } from "vitest";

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

import { logAssignment } from "@/lib/athlete/queries";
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
