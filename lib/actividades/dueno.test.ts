import { describe, expect, it, vi } from "vitest";

import { leerDuenoDeLaActividad } from "./dueno";
import type { ClienteActividades } from "./leer";

/** De quién es una actividad: UNA lectura, por su clave, con las columnas justas para lo que viene después. */
function cliente(data: unknown, error: { message: string } | null = null) {
  const pedido: string[] = [];
  const q = {
    select: (s: string) => (pedido.push(s), q),
    eq: (c: string, v: string) => (pedido.push(`${c}=${v}`), q),
    maybeSingle: async () => ({ data, error }),
  };
  return { supabase: { from: (t: string) => (pedido.push(t), q) } as unknown as ClienteActividades, pedido };
}
const ID_TP = "tp-00000000-0000-0000-0000-000000000001";

describe("leerDuenoDeLaActividad", () => {
  it("de intervals.icu: su dueño, su día y la sesión con la que casó, en una lectura", async () => {
    const fila = { athlete_id: "a1", start_date_local: "2026-03-14T09:30:00", matched_assignment_id: "s1" };
    const { supabase, pedido } = cliente(fila);
    expect(await leerDuenoDeLaActividad(supabase, "i77")).toEqual({ ok: true, athleteId: "a1", fila });
    expect(pedido).toEqual(["intervals_activities", "athlete_id, start_date_local, matched_assignment_id", "id=i77"]);
  });

  it("de TrainingPeaks: con su día de entreno (esa tabla no guarda con qué sesión casó)", async () => {
    const { supabase, pedido } = cliente({ athlete_id: "a1", start_date_local: "2026-03-14T00:00:00", workout_day: "2026-03-14" });
    expect(await leerDuenoDeLaActividad(supabase, ID_TP)).toMatchObject({ athleteId: "a1", fila: { workout_day: "2026-03-14" } });
    expect(pedido).toEqual(["trainingpeaks_activities", "athlete_id, start_date_local, workout_day", `id=${ID_TP}`]);
  });

  it("si no existe o no la deja ver, ni dueño ni fila; un fallo es un fallo; y un id de ninguna fuente no se consulta", async () => {
    expect(await leerDuenoDeLaActividad(cliente(null).supabase, "i77")).toEqual({ ok: true, athleteId: null, fila: null });
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await leerDuenoDeLaActividad(cliente(null, { message: "timeout" }).supabase, "i77")).toEqual({ ok: false, error: "timeout" });
    consola.mockRestore();
    const { supabase, pedido } = cliente(null);
    expect(await leerDuenoDeLaActividad(supabase, "14000000001")).toEqual({ ok: true, athleteId: null, fila: null });
    expect(pedido).toEqual([]);
  });
});
