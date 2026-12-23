import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * La lectura ligera de los picos (23-dic): un atleta con MUCHO histórico no se
 * lee de una consulta, sino en trozos pequeños, solo bici y carrera y solo las
 * cuatro series de las curvas.
 */
const { leerActividades } = vi.hoisted(() => ({ leerActividades: vi.fn() }));
vi.mock("@/lib/actividades/leer", async (original) => ({
  ...(await original<typeof import("@/lib/actividades/leer")>()),
  leerActividades,
}));

import type { Actividad } from "@/lib/actividades/fusion";
import { leerParaPicosPorTrozos, SELECCION_DE_STREAMS } from "./lectura-ligera-de-picos";

function act(i: number, sport: string): Actividad {
  const dia = new Date(Date.UTC(2024, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
  return {
    id: `i${i}`,
    intervals_id: `i${i}`,
    trainingpeaks_id: null,
    start_date_local: `${dia}T08:00:00Z`,
    sport_type: sport,
    detalle: null,
  } as unknown as Actividad;
}

interface Consulta { tabla: string; sel: string; ids: string[] }

function cliente(responder: (c: Consulta, n: number) => { data: unknown[] | null; error: { message: string; code?: string } | null }) {
  const consultas: Consulta[] = [];
  const c = {
    from: (tabla: string) => ({
      select: (sel: string) => ({
        in: async (_col: string, ids: string[]) => {
          const q = { tabla, sel, ids };
          consultas.push(q);
          return responder(q, consultas.length);
        },
      }),
    }),
  };
  return { cliente: c as unknown as SupabaseClient, consultas };
}

const fila = (id: string) => ({ activity_id: id, watts: [100, 300, 250], velocity_smooth: null, bucket_s: 5, sampled_at_s: [0, 5, 10] });

beforeEach(() => leerActividades.mockReset());

describe("leerParaPicosPorTrozos", () => {
  it("un histórico grande (499 actividades) va en trozos de 20, solo bici y carrera, solo cuatro series", async () => {
    const acts = Array.from({ length: 499 }, (_, i) => act(i, i % 5 === 0 ? "Swim" : i % 2 ? "Ride" : "Run"));
    leerActividades.mockResolvedValue({ ok: true, actividades: acts });
    const { cliente: c, consultas } = cliente((q) => ({ data: q.ids.map(fila), error: null }));

    const r = await leerParaPicosPorTrozos(c, "a1");
    if (!r.ok) throw new Error("debía leer");

    // Sin detalle en la lectura de actividades: los streams no viajan embebidos.
    expect(leerActividades).toHaveBeenCalledWith(c, { athleteIds: ["a1"] });
    const deStreams = consultas.filter((q) => q.tabla === "intervals_activity_details");
    const conCurva = acts.filter((a) => a.sport_type !== "Swim").length;
    expect(deStreams).toHaveLength(Math.ceil(conCurva / 20));
    expect(deStreams.every((q) => q.ids.length <= 20 && q.sel === SELECCION_DE_STREAMS)).toBe(true);
    expect(SELECCION_DE_STREAMS).not.toMatch(/lat|lng|altitude|heartrate|temp|cadence/);
    // Nadar no pide streams.
    expect(deStreams.flatMap((q) => q.ids)).not.toContain("i0");
    // Las series quedan donde las leen las curvas.
    const bici = r.acts.find((a) => a.id === "i1");
    expect(bici?.detalle?.streams?.watts).toEqual([100, 300, 250]);
    expect(bici?.detalle?.streams?.bucket_s).toBe(5);
  });

  it("un trozo que vence el statement_timeout se reintenta una vez; si vuelve a vencer, es un error (no curvas vacías)", async () => {
    vi.useFakeTimers();
    leerActividades.mockResolvedValue({ ok: true, actividades: [act(1, "Ride"), act(3, "Ride")] });
    const timeout = { message: "canceling statement due to statement timeout", code: "57014" };
    const salvado = cliente((q, n) => (n === 1 ? { data: null, error: timeout } : { data: q.ids.map(fila), error: null }));
    const p1 = leerParaPicosPorTrozos(salvado.cliente, "a1");
    await vi.runAllTimersAsync();
    expect((await p1).ok).toBe(true);

    vi.spyOn(console, "error").mockImplementation(() => {});
    const roto = cliente(() => ({ data: null, error: timeout }));
    const p2 = leerParaPicosPorTrozos(roto.cliente, "a1");
    await vi.runAllTimersAsync();
    expect(await p2).toEqual({ ok: false, error: timeout.message });
    vi.useRealTimers();
  });

  it("si no se pueden leer las actividades, es un error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    leerActividades.mockResolvedValue({ ok: false, error: "boom" });
    const { cliente: c, consultas } = cliente(() => ({ data: [], error: null }));
    expect(await leerParaPicosPorTrozos(c, "a1")).toEqual({ ok: false, error: "boom" });
    expect(consultas).toHaveLength(0);
  });
});
