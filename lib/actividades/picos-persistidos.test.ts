import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { picosPersistidos } from "./picos-persistidos";

type Dato = { n: number };
const esDato = (x: unknown): x is Dato => !!x && typeof (x as Dato).n === "number";

/** Una base de mentira: `estados` es lo que contestará fn_picos_estado, en orden (el último se repite). */
function base(opts: { estados: unknown[]; reservar?: boolean; errorEstado?: { code: string; message: string } }) {
  const llamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  let i = 0;
  const cliente = {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      llamadas.push({ fn, args });
      if (fn === "fn_picos_estado") {
        if (opts.errorEstado) return { data: null, error: opts.errorEstado };
        const e = opts.estados[Math.min(i++, opts.estados.length - 1)];
        return { data: e, error: null };
      }
      if (fn === "fn_picos_reservar") return { data: opts.reservar ?? true, error: null };
      return { data: true, error: null };
    }),
  };
  return { cliente: cliente as unknown as SupabaseClient, llamadas };
}

const opciones = (calcular: () => Promise<Dato | null>) => ({ extra: "v1|2026-11-09", calcular, esValido: esDato, pausaMs: 1, intentosDeEspera: 3 });

describe("picosPersistidos", () => {
  it("lo guardado y vigente se devuelve SIN calcular (sin leer streams)", async () => {
    const { cliente, llamadas } = base({ estados: [{ clave: "k", guardada: "k", payload: { n: 7 }, calculando: false }] });
    const calcular = vi.fn(async () => ({ n: 99 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({ n: 7 });
    expect(calcular).not.toHaveBeenCalled();
    expect(llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado"]);
  });

  it("clave distinta: calcula UNA vez y guarda con la clave de antes de calcular, sin reservar", async () => {
    const { cliente, llamadas } = base({ estados: [{ clave: "nueva", guardada: "vieja", payload: { n: 1 }, calculando: false }] });
    const calcular = vi.fn(async () => ({ n: 2 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({ n: 2 });
    expect(calcular).toHaveBeenCalledTimes(1);
    expect(llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado", "fn_picos_guardar"]);
    expect(llamadas[1]!.args).toEqual({ p_athlete_id: "a1", p_clave: "nueva", p_payload: { n: 2 } });
  });

  it("con `diferir`, el guardado NO se hace mientras se pinta: se entrega para después", async () => {
    const { cliente, llamadas } = base({ estados: [{ clave: "nueva", guardada: "vieja", payload: { n: 1 }, calculando: false }] });
    const tareas: Array<() => Promise<unknown>> = [];
    const r = await picosPersistidos(cliente, "a1", { ...opciones(async () => ({ n: 2 })), diferir: (t) => tareas.push(t) });
    expect(r).toEqual({ n: 2 });
    expect(llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado"]);
    expect(tareas).toHaveLength(1);
    await tareas[0]!();
    expect(llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado", "fn_picos_guardar"]);
  });

  it("si otro está calculando y hay algo guardado, sirve lo guardado (no calcula)", async () => {
    const { cliente } = base({ estados: [{ clave: "nueva", guardada: "vieja", payload: { n: 1 }, calculando: true }], reservar: false });
    const calcular = vi.fn(async () => ({ n: 2 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({ n: 1 });
    expect(calcular).not.toHaveBeenCalled();
  });

  it("si otro calcula y aún no hay nada, espera a que guarde y no calcula", async () => {
    const { cliente } = base({
      estados: [
        { clave: "k", guardada: null, payload: null, calculando: true },
        { clave: "k", guardada: null, payload: null, calculando: true },
        { clave: "k", guardada: "k", payload: { n: 5 }, calculando: false },
      ],
      reservar: false,
    });
    const calcular = vi.fn(async () => ({ n: 2 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({ n: 5 });
    expect(calcular).not.toHaveBeenCalled();
  });

  it("si el otro no termina, calcula sin guardar", async () => {
    const { cliente, llamadas } = base({ estados: [{ clave: "k", guardada: null, payload: null, calculando: true }], reservar: false });
    const calcular = vi.fn(async () => ({ n: 2 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({ n: 2 });
    expect(calcular).toHaveBeenCalledTimes(1);
    expect(llamadas.some((l) => l.fn === "fn_picos_guardar")).toBe(false);
  });

  it("si el cálculo falla (null) o lanza, no escribe nada", async () => {
    const a = base({ estados: [{ clave: "k", guardada: null, payload: null, calculando: false }] });
    expect(await picosPersistidos(a.cliente, "a1", opciones(async () => null))).toBeNull();
    expect(a.llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado"]);

    const b = base({ estados: [{ clave: "k", guardada: null, payload: null, calculando: false }] });
    await expect(
      picosPersistidos(b.cliente, "a1", opciones(async () => { throw new Error("boom"); })),
    ).rejects.toThrow("boom");
    expect(b.llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado"]);
  });

  it("lo guardado con otra forma (versión vieja) se recalcula", async () => {
    const { cliente } = base({ estados: [{ clave: "k", guardada: "k", payload: { otra: true }, calculando: false }] });
    const calcular = vi.fn(async () => ({ n: 3 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({ n: 3 });
    expect(calcular).toHaveBeenCalledTimes(1);
  });

  it("sin la migración (función inexistente) o sin rpc, calcula como antes", async () => {
    const calcular = vi.fn(async () => ({ n: 4 }));
    const sinFuncion = base({ estados: [], errorEstado: { code: "PGRST202", message: "not found" } });
    expect(await picosPersistidos(sinFuncion.cliente, "a1", opciones(calcular))).toEqual({ n: 4 });
    expect(await picosPersistidos({} as SupabaseClient, "a1", opciones(calcular))).toEqual({ n: 4 });
    expect(calcular).toHaveBeenCalledTimes(2);
    expect(sinFuncion.llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado"]);
  });
});
