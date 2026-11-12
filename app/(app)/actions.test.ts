import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests de las dos escrituras del atleta sobre una asignación.
 *
 * Lo que se protege aquí es UNA propiedad: que un fallo NUNCA se cuele como
 * éxito. Antes ambas actions devolvían `void`, así que si la RPC fallaba el
 * atleta marcaba "hecho", no se guardaba nada y la pantalla se quedaba muda.
 * El caso que más importa es el 0-filas de RLS (la asignación no es suya): la
 * RPC lo convierte en `raise exception`, y aquí se comprueba que ese error
 * llega al llamador como `{ok:false}` con un mensaje legible.
 *
 * `logAssignment` va mockeado — su contrato con la RPC se testea aparte, en
 * `lib/athlete/queries.test.ts`. Aquí sólo se verifica la traducción de su
 * resultado y la validación de la FormData.
 */

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/athlete/queries", () => ({
  logAssignment: vi.fn(),
  estadoDeLaAsignacion: vi.fn(async () => supa.estado),
}));
vi.mock("@/lib/auth", () => ({ currentAthleteIdOrNull: vi.fn(async () => "ATLETA") }));
const supa = vi.hoisted(() => ({ estado: "planned" as string }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/intervals-icu/traer-al-momento-actions", () => ({
  traerMisActividades: vi.fn(async () => ({ resultado: "al-dia" })),
}));
vi.mock("@/lib/lesiones/mi-lesion-escritura", () => ({
  guardarDolorDeSesion: vi.fn(),
  guardarMananaSiguiente: vi.fn(),
  marcarMeHeRecuperado: vi.fn(),
}));

import {
  updateAssignmentStatus,
  saveAssignmentFeedback,
  saveMananaSiguiente,
  saveMeHeRecuperado,
} from "@/app/(app)/actions";
import { logAssignment } from "@/lib/athlete/queries";
import { guardarDolorDeSesion, guardarMananaSiguiente, marcarMeHeRecuperado } from "@/lib/lesiones/mi-lesion-escritura";
import { revalidatePath } from "next/cache";
import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";

const ID = "11111111-2222-3333-4444-555555555555";

/** Error real de la RPC cuando el UPDATE no casa ninguna fila (RLS / id ajeno). */
const NOT_FOUND = {
  ok: false as const,
  error: "asignacion no encontrada o sin permiso",
  code: "P0001",
};

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

function mockLog(result: Awaited<ReturnType<typeof logAssignment>>) {
  vi.mocked(logAssignment).mockResolvedValue(result);
}

beforeEach(() => {
  vi.mocked(logAssignment).mockReset();
  vi.mocked(guardarDolorDeSesion).mockReset();
  vi.mocked(guardarMananaSiguiente).mockReset();
  vi.mocked(revalidatePath).mockClear();
});

/* -------------------------------------------------------------------------- */
/* updateAssignmentStatus                                                     */
/* -------------------------------------------------------------------------- */

describe("updateAssignmentStatus", () => {
  it("marca el entreno y devuelve ok, revalidando agenda y calendario", async () => {
    mockLog({ ok: true });

    const res = await updateAssignmentStatus(
      form({ id: ID, status: "completed" }),
    );

    expect(res).toEqual({ ok: true });
    expect(logAssignment).toHaveBeenCalledWith(ID, { status: "completed" });
    const paths = vi.mocked(revalidatePath).mock.calls.map((c) => c[0]);
    expect(paths).toContain("/");
    expect(paths).toContain("/calendario");
  });

  it.each(["planned", "completed", "skipped"] as const)(
    "acepta el estado %s",
    async (status) => {
      mockLog({ ok: true });
      const res = await updateAssignmentStatus(form({ id: ID, status }));
      expect(res.ok).toBe(true);
    },
  );

  it("EL CASO CLAVE: 0 filas por RLS se reporta como fallo, no como éxito", async () => {
    mockLog(NOT_FOUND);

    const res = await updateAssignmentStatus(
      form({ id: ID, status: "completed" }),
    );

    expect(res.ok).toBe(false);
    // El atleta tiene que entender que su entreno no se ha guardado.
    expect(res.ok === false && res.error).toMatch(/no existe o no es tuyo/i);
    // Y no se revalida: no hay nada nuevo que pintar.
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("no filtra el mensaje crudo de Postgres al atleta", async () => {
    mockLog(NOT_FOUND);
    const res = await updateAssignmentStatus(
      form({ id: ID, status: "completed" }),
    );
    expect(res.ok === false && res.error).not.toContain("asignacion");
  });

  it("traduce la sesión caducada a un mensaje accionable", async () => {
    mockLog({ ok: false, error: "JWT expired", code: "PGRST301" });
    const res = await updateAssignmentStatus(
      form({ id: ID, status: "completed" }),
    );
    expect(res.ok === false && res.error).toMatch(/sesión ha caducado/i);
  });

  it("cualquier otro error de la RPC sigue siendo un fallo", async () => {
    mockLog({ ok: false, error: "deadlock detected", code: "40P01" });
    const res = await updateAssignmentStatus(
      form({ id: ID, status: "completed" }),
    );
    expect(res.ok).toBe(false);
    expect(res.ok === false && res.error.length).toBeGreaterThan(0);
  });

  it("rechaza la falta de id sin llamar a la RPC", async () => {
    const res = await updateAssignmentStatus(form({ status: "completed" }));
    expect(res.ok).toBe(false);
    expect(logAssignment).not.toHaveBeenCalled();
  });

  it("rechaza un estado inventado sin llamar a la RPC", async () => {
    const res = await updateAssignmentStatus(
      form({ id: ID, status: "terminado" }),
    );
    expect(res.ok).toBe(false);
    expect(res.ok === false && res.error).toMatch(/no válido/i);
    expect(logAssignment).not.toHaveBeenCalled();
  });
});

/* -------------------------------------------------------------------------- */
/* saveAssignmentFeedback                                                     */
/* -------------------------------------------------------------------------- */

describe("saveAssignmentFeedback", () => {
  it("guarda RPE, sensación y nota", async () => {
    mockLog({ ok: true });

    const res = await saveAssignmentFeedback(
      form({ id: ID, rpe: "7", feeling: "good", feedback: "  duro pero bien " }),
    );

    expect(res).toEqual({ ok: true });
    expect(logAssignment).toHaveBeenCalledWith(ID, {
      feedback: "duro pero bien",
      rpe: 7,
      feeling: "good",
    });
  });

  it("permite guardar sólo uno de los tres campos", async () => {
    mockLog({ ok: true });
    const res = await saveAssignmentFeedback(form({ id: ID, rpe: "0" }));
    expect(res.ok).toBe(true);
    expect(logAssignment).toHaveBeenCalledWith(ID, {
      feedback: null,
      rpe: 0,
      feeling: null,
    });
  });

  it("EL CASO CLAVE: el fallo de la RPC no se traga en silencio", async () => {
    mockLog(NOT_FOUND);

    const res = await saveAssignmentFeedback(
      form({ id: ID, rpe: "7", feedback: "nota que no se debe perder" }),
    );

    expect(res.ok).toBe(false);
    expect(res.ok === false && res.error).toMatch(/no existe o no es tuyo/i);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("un submit vacío no se hace pasar por guardado", async () => {
    const res = await saveAssignmentFeedback(
      form({ id: ID, rpe: "", feedback: "   " }),
    );
    expect(res.ok).toBe(false);
    expect(res.ok === false && res.error).toMatch(/añade rpe/i);
    expect(logAssignment).not.toHaveBeenCalled();
  });

  it("rechaza un RPE fuera de 0-10 en vez de descartarlo callando", async () => {
    const res = await saveAssignmentFeedback(form({ id: ID, rpe: "99" }));
    expect(res.ok).toBe(false);
    expect(res.ok === false && res.error).toMatch(/0 al 10/);
    expect(logAssignment).not.toHaveBeenCalled();
  });

  it("rechaza una sensación inventada", async () => {
    const res = await saveAssignmentFeedback(
      form({ id: ID, feeling: "euforico" }),
    );
    expect(res.ok).toBe(false);
    expect(logAssignment).not.toHaveBeenCalled();
  });

  it("rechaza la falta de id", async () => {
    const res = await saveAssignmentFeedback(form({ rpe: "5" }));
    expect(res.ok).toBe(false);
    expect(logAssignment).not.toHaveBeenCalled();
  });
});

/* -------------------------------------------------------------------------- */
/* El dolor de la lesión (decisión 9b)                                         */
/* -------------------------------------------------------------------------- */

describe("saveAssignmentFeedback · dolor", () => {
  it("solo el dolor: no toca el feedback y apunta el reporte", async () => {
    vi.mocked(guardarDolorDeSesion).mockResolvedValue({ ok: true });
    const res = await saveAssignmentFeedback(form({ id: ID, dolor: "4" }));
    expect(res).toEqual({ ok: true });
    expect(logAssignment).not.toHaveBeenCalled();
    expect(guardarDolorDeSesion).toHaveBeenCalledWith({}, expect.objectContaining({ athleteId: "ATLETA", assignmentId: ID, dolor: 4 }));
  });

  it("con varias lesiones, el dolor va a la que eligió (dolor_lesion)", async () => {
    vi.mocked(guardarDolorDeSesion).mockResolvedValue({ ok: true });
    const lesion = "30000000-0000-0000-0000-000000000002";
    await saveAssignmentFeedback(form({ id: ID, dolor: "3", dolor_lesion: lesion }));
    expect(guardarDolorDeSesion).toHaveBeenCalledWith({}, expect.objectContaining({ assignmentId: ID, dolor: 3, injuryId: lesion }));
  });

  it("sin la migración, el dolor se ignora y el feedback se guarda", async () => {
    mockLog({ ok: true });
    vi.mocked(guardarDolorDeSesion).mockResolvedValue({ ok: "sin-migracion" });
    const res = await saveAssignmentFeedback(form({ id: ID, rpe: "6", dolor: "2" }));
    expect(res).toEqual({ ok: true });
  });

  it("si falla el dolor se DICE, aunque el feedback se guardase", async () => {
    mockLog({ ok: true });
    vi.mocked(guardarDolorDeSesion).mockResolvedValue({ ok: false, error: "x" });
    const res = await saveAssignmentFeedback(form({ id: ID, rpe: "6", dolor: "2" }));
    expect(res.ok === false && res.error).toMatch(/no el dolor/i);
  });

  it("rechaza un dolor fuera de 0-10 sin escribir nada", async () => {
    const res = await saveAssignmentFeedback(form({ id: ID, rpe: "6", dolor: "12" }));
    expect(res.ok).toBe(false);
    expect(logAssignment).not.toHaveBeenCalled();
    expect(guardarDolorDeSesion).not.toHaveBeenCalled();
  });
});

describe("saveMananaSiguiente", () => {
  it("guarda sí / no", async () => {
    vi.mocked(guardarMananaSiguiente).mockResolvedValue({ ok: true });
    expect(await saveMananaSiguiente(form({ id: ID, como_siempre: "no" }))).toEqual({ ok: true });
    expect(guardarMananaSiguiente).toHaveBeenCalledWith({}, expect.objectContaining({ assignmentId: ID, comoSiempre: false }));
  });

  it("rechaza una respuesta que no es sí ni no, y el fallo de escritura", async () => {
    expect((await saveMananaSiguiente(form({ id: ID, como_siempre: "quizá" }))).ok).toBe(false);
    expect(guardarMananaSiguiente).not.toHaveBeenCalled();
    vi.mocked(guardarMananaSiguiente).mockResolvedValue({ ok: false, error: "x" });
    expect((await saveMananaSiguiente(form({ id: ID, como_siempre: "si" }))).ok).toBe(false);
  });
});

describe("updateAssignmentStatus · «Marcar hecho» trae antes de marcar", () => {
  it("si su actividad llega y la casa con esta sesión, no se marca a mano", async () => {
    vi.mocked(traerMisActividades).mockResolvedValueOnce({ resultado: "traidas", nuevas: 1 });
    supa.estado = "completed";
    const r = await updateAssignmentStatus(form({ id: ID, status: "completed" }));
    expect(r).toEqual({ ok: true });
    expect(traerMisActividades).toHaveBeenCalledWith(true);
    expect(logAssignment).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("si llega pero no es de esta sesión, se marca a mano como siempre", async () => {
    vi.mocked(traerMisActividades).mockResolvedValueOnce({ resultado: "traidas", nuevas: 1 });
    supa.estado = "planned";
    mockLog({ ok: true });
    expect(await updateAssignmentStatus(form({ id: ID, status: "completed" }))).toEqual({ ok: true });
    expect(logAssignment).toHaveBeenCalledWith(ID, { status: "completed" });
  });

  it("si la traída falla, se marca a mano", async () => {
    vi.mocked(traerMisActividades).mockRejectedValueOnce(new Error("red"));
    mockLog({ ok: true });
    expect(await updateAssignmentStatus(form({ id: ID, status: "completed" }))).toEqual({ ok: true });
    expect(logAssignment).toHaveBeenCalled();
  });

  it("omitir no trae nada", async () => {
    vi.mocked(traerMisActividades).mockClear();
    mockLog({ ok: true });
    await updateAssignmentStatus(form({ id: ID, status: "skipped" }));
    expect(traerMisActividades).not.toHaveBeenCalled();
  });
});

describe("saveMeHeRecuperado (12-nov)", () => {
  it("marca y deshace en su lesión", async () => {
    vi.mocked(marcarMeHeRecuperado).mockResolvedValue({ ok: true });
    expect(await saveMeHeRecuperado(form({ injury: ID, si: "1" }))).toEqual({ ok: true });
    expect(marcarMeHeRecuperado).toHaveBeenLastCalledWith({}, { injuryId: ID, si: true });
    expect(await saveMeHeRecuperado(form({ injury: ID, si: "0" }))).toEqual({ ok: true });
    expect(marcarMeHeRecuperado).toHaveBeenLastCalledWith({}, { injuryId: ID, si: false });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });
  it("rechaza lo que no es una lesión o una respuesta", async () => {
    expect((await saveMeHeRecuperado(form({ injury: "x", si: "1" }))).ok).toBe(false);
    expect((await saveMeHeRecuperado(form({ injury: ID, si: "quizá" }))).ok).toBe(false);
  });
  it("sin la migración no finge que fue bien", async () => {
    vi.mocked(marcarMeHeRecuperado).mockResolvedValue({ ok: "sin-migracion" });
    expect((await saveMeHeRecuperado(form({ injury: ID, si: "1" }))).ok).toBe(false);
  });
});
