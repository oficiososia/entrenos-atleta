import { describe, expect, it, vi } from "vitest";

import { compactarStreamsIcu, guardarTrazaIcu, intervalosComoVueltas } from "./detalle";

/**
 * El detalle de intervals.icu: sus streams e intervalos → la forma común
 * (`lib/actividades/streams.ts`, las vueltas). La traída de la actividad
 * entera vive en entrenos-online (`lib/intervals/activities.ts`, con su test).
 */

describe("el detalle: streams y vueltas en la forma común", () => {
  it("streams [{type, data}] → compactados a 1 s", () => {
    const c = compactarStreamsIcu([
      { type: "time", data: [0, 1, 2, 3] },
      { type: "watts", data: [100, 200, null, 300] },
      { type: "heartrate", data: [120, 121] }, // longitud distinta: se ignora
    ])!;
    expect(c.bucket_s).toBe(1);
    expect(c.sampled_at_s).toEqual([0, 1, 2, 3]);
    expect(c.watts?.slice(0, 2)).toEqual([100, 200]);
    expect(Number.isNaN(c.watts![2])).toBe(true);
    expect(c.heartrate).toBeUndefined();
  });

  it("sus intervalos → vueltas con lap_index, distance y moving_time", () => {
    const v = intervalosComoVueltas([
      { label: "4x8' Z4", distance: 5000, moving_time: 480, average_watts: 240, type: "WORK", zone: 4 },
      { distance: 1000, moving_time: 240, type: "RECOVERY" },
    ]);
    expect(v[0]).toMatchObject({ lap_index: 1, name: "4x8' Z4", distance: 5000, moving_time: 480, average_watts: 240, tipo_intervals: "WORK", zona_intervals: 4 });
    expect(v[1]).toMatchObject({ lap_index: 2, name: "Intervalo 2" });
  });
});

describe("guardarTrazaIcu: la traza resumida de los streams recién traídos", () => {
  /** Diez minutos a 1 Hz hacia el noreste, con posición. */
  const conGps = () => {
    const t = Array.from({ length: 600 }, (_, i) => i);
    return {
      bucket_s: 1,
      sampled_at_s: t,
      lat: t.map((i) => 40.6 + i * 0.00005 + 0.0003 * Math.sin(i / 20)),
      lng: t.map((i) => -3.7 + i * 0.00004),
      distance: t.map((i) => i * 7),
    };
  };

  /** Un cliente que solo sabe lo que esta función pide: leer la actividad y guardar la traza. */
  function cliente(actividad: Record<string, unknown> | null, errorAlGuardar: { code?: string; message: string } | null = null) {
    const guardadas: Array<Record<string, unknown>> = [];
    const leidas: string[] = [];
    const supabase = {
      from(tabla: string) {
        if (tabla === "intervals_activities") {
          return {
            select: (columnas: string) => {
              leidas.push(columnas);
              return { eq: () => ({ maybeSingle: async () => ({ data: actividad, error: null }) }) };
            },
          };
        }
        if (tabla === "actividad_trazas") {
          return {
            upsert: async (fila: Record<string, unknown>, opciones: { onConflict: string }) => {
              if (!errorAlGuardar) guardadas.push({ ...fila, onConflict: opciones.onConflict });
              return { error: errorAlGuardar };
            },
          };
        }
        throw new Error(`tabla inesperada: ${tabla}`);
      },
    };
    return { supabase: supabase as never, guardadas, leidas };
  }

  it("una salida con GPS: lee de quién es y guarda su traza por su id", async () => {
    const { supabase, guardadas, leidas } = cliente({ athlete_id: "a1", type: "Run", trainer: false });
    expect(await guardarTrazaIcu(supabase, "i5", conGps())).toBe(true);
    expect(leidas).toEqual(["athlete_id, type, trainer"]);
    expect(guardadas).toHaveLength(1);
    expect(guardadas[0]).toMatchObject({ actividad_id: "i5", athlete_id: "a1", version: 1, onConflict: "actividad_id" });
    expect(Object.keys(guardadas[0].canales as object).sort()).toEqual(["d_m", "mov_s", "t_s"]);
  });

  it("las primeras muestras sin señal (NaN recién traídas, null leídas de la base) no la dejan sin traza", async () => {
    const sinSenal = (vacio: number | null) => {
      const s = conGps();
      return { ...s, lat: s.lat.map((v, i) => (i < 40 || i === 300 ? (vacio as number) : v)), lng: s.lng.map((v, i) => (i < 40 || i === 300 ? (vacio as number) : v)) };
    };
    for (const vacio of [Number.NaN, null]) {
      const { supabase, guardadas } = cliente({ athlete_id: "a1", type: "Ride", trainer: false });
      expect(await guardarTrazaIcu(supabase, "i5", sinSenal(vacio))).toBe(true);
      expect(guardadas).toHaveLength(1);
    }
  });

  it("sin posición no pregunta nada; en rodillo o en un mundo virtual no guarda", async () => {
    const sinGps = cliente({ athlete_id: "a1", type: "Run", trainer: false });
    expect(await guardarTrazaIcu(sinGps.supabase, "i5", { bucket_s: 1, sampled_at_s: [0, 1, 2], watts: [1, 2, 3] })).toBe(false);
    expect(await guardarTrazaIcu(sinGps.supabase, "i5", null)).toBe(false);
    expect(sinGps.leidas).toEqual([]);

    const virtual = cliente({ athlete_id: "a1", type: "VirtualRide", trainer: false });
    expect(await guardarTrazaIcu(virtual.supabase, "i5", conGps())).toBe(false);
    const rodillo = cliente({ athlete_id: "a1", type: "Ride", trainer: true });
    expect(await guardarTrazaIcu(rodillo.supabase, "i5", conGps())).toBe(false);
    expect(virtual.guardadas.concat(rodillo.guardadas)).toEqual([]);
  });

  it("sin la tabla (la migración aún no está) o si la actividad no aparece, no guarda y no lanza", async () => {
    const avisos = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sinTabla = cliente({ athlete_id: "a1", type: "Run", trainer: false }, { code: "PGRST205", message: "no existe" });
    expect(await guardarTrazaIcu(sinTabla.supabase, "i5", conGps())).toBe(false);
    expect(avisos).toHaveBeenCalledWith(expect.stringContaining("20261118110000"));
    expect(await guardarTrazaIcu(cliente(null).supabase, "i5", conGps())).toBe(false);
    avisos.mockRestore();
  });
});
