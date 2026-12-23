import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { picosPersistidos, vaciarRecalculosEnCurso } from "./picos-persistidos";

/**
 * LA PETICIÓN NUNCA CALCULA (23-dic-2026): un atleta con mucho histórico y la
 * copia caducada dejaba las tarjetas de /analitica en el esqueleto, porque el
 * recálculo (la lectura entera de streams) iba dentro de la petición y vencía
 * el `statement_timeout`. Aquí: copia vieja, sin copia, el cerrojo, un
 * recálculo que falla y una lectura que no contesta.
 */
type Dato = { n: number };
const esDato = (x: unknown): x is Dato => !!x && typeof (x as Dato).n === "number";

/** Una base de mentira: `estado` es lo que contesta fn_picos_estado. */
function base(opts: {
  estado?: unknown;
  reservar?: boolean;
  errorEstado?: { code: string; message: string };
  colgada?: boolean;
}) {
  const llamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const cliente = {
    rpc: vi.fn((fn: string, args: Record<string, unknown>) => {
      llamadas.push({ fn, args });
      if (fn === "fn_picos_estado") {
        if (opts.colgada) return new Promise(() => {});
        if (opts.errorEstado) return Promise.resolve({ data: null, error: opts.errorEstado });
        return Promise.resolve({ data: opts.estado, error: null });
      }
      if (fn === "fn_picos_reservar") return Promise.resolve({ data: opts.reservar ?? true, error: null });
      return Promise.resolve({ data: true, error: null });
    }),
  };
  return { cliente: cliente as unknown as SupabaseClient, llamadas };
}

/** Las tareas que la página dejaría para `after`. */
function diferido() {
  const tareas: Array<() => Promise<unknown>> = [];
  return { tareas, diferir: (t: () => Promise<unknown>) => void tareas.push(t), correr: () => Promise.all(tareas.map((t) => t())) };
}

const opciones = (calcular: () => Promise<Dato | null>, diferir?: (t: () => Promise<unknown>) => void) => ({
  extra: "v1|2026-12-23",
  calcular,
  esValido: esDato,
  diferir,
  limiteMs: 50,
});

beforeEach(() => vaciarRecalculosEnCurso());

describe("picosPersistidos", () => {
  it("lo guardado vigente se devuelve sin calcular ni lanzar nada", async () => {
    const { cliente, llamadas } = base({ estado: { clave: "k", guardada: "k", payload: { n: 7 }, calculando: false } });
    const calcular = vi.fn(async () => ({ n: 1 }));
    const d = diferido();
    expect(await picosPersistidos(cliente, "a1", opciones(calcular, d.diferir))).toEqual({ estado: "listo", valor: { n: 7 }, vigente: true });
    expect(calcular).not.toHaveBeenCalled();
    expect(d.tareas).toHaveLength(0);
    expect(llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado"]);
  });

  it("COPIA VIEJA (mucho histórico, clave caducada): se sirve YA y se recalcula después de responder", async () => {
    const { cliente, llamadas } = base({ estado: { clave: "nueva", guardada: "vieja", payload: { n: 2 }, calculando: false } });
    const calcular = vi.fn(async () => ({ n: 9 }));
    const d = diferido();
    const r = await picosPersistidos(cliente, "a1", opciones(calcular, d.diferir));
    expect(r).toEqual({ estado: "listo", valor: { n: 2 }, vigente: false });
    // Dentro de la petición, NADA de cálculo.
    expect(calcular).not.toHaveBeenCalled();
    expect(d.tareas).toHaveLength(1);

    await d.correr();
    expect(calcular).toHaveBeenCalledTimes(1);
    expect(llamadas.map((l) => l.fn)).toEqual(["fn_picos_estado", "fn_picos_reservar", "fn_picos_guardar"]);
    expect(llamadas[2].args).toEqual({ p_athlete_id: "a1", p_clave: "nueva", p_payload: { n: 9 } });
  });

  it("SIN COPIA (primera vez): «calculando», y el cálculo va en segundo plano", async () => {
    const { cliente } = base({ estado: { clave: "k", guardada: null, payload: null, calculando: false } });
    const calcular = vi.fn(async () => ({ n: 3 }));
    const d = diferido();
    expect(await picosPersistidos(cliente, "a1", opciones(calcular, d.diferir))).toEqual({ estado: "calculando" });
    expect(calcular).not.toHaveBeenCalled();
    await d.correr();
    expect(calcular).toHaveBeenCalledTimes(1);
  });

  it("el cerrojo: si otro ya calcula (calculando_desde reciente), ni se lanza otro recálculo", async () => {
    const { cliente } = base({ estado: { clave: "k", guardada: "v", payload: { n: 4 }, calculando: true } });
    const calcular = vi.fn(async () => ({ n: 5 }));
    const d = diferido();
    expect(await picosPersistidos(cliente, "a1", opciones(calcular, d.diferir))).toEqual({ estado: "listo", valor: { n: 4 }, vigente: false });
    expect(d.tareas).toHaveLength(0);

    const sinNada = base({ estado: { clave: "k", guardada: null, payload: null, calculando: true } });
    expect(await picosPersistidos(sinNada.cliente, "a1", opciones(calcular, d.diferir))).toEqual({ estado: "calculando" });
    expect(d.tareas).toHaveLength(0);
  });

  it("el cerrojo: si la reserva la gana otra petición, esta no calcula", async () => {
    const { cliente, llamadas } = base({ estado: { clave: "k", guardada: null, payload: null, calculando: false }, reservar: false });
    const calcular = vi.fn(async () => ({ n: 5 }));
    const d = diferido();
    await picosPersistidos(cliente, "a1", opciones(calcular, d.diferir));
    await d.correr();
    expect(calcular).not.toHaveBeenCalled();
    expect(llamadas.map((l) => l.fn)).not.toContain("fn_picos_guardar");
  });

  it("dentro de la misma instancia, dos peticiones seguidas lanzan UN recálculo", async () => {
    const { cliente } = base({ estado: { clave: "k", guardada: null, payload: null, calculando: false } });
    let soltar!: () => void;
    const calcular = vi.fn(() => new Promise<Dato>((ok) => { soltar = () => ok({ n: 1 }); }));
    const tareas: Array<Promise<unknown>> = [];
    const diferir = (t: () => Promise<unknown>) => void tareas.push(t());
    await picosPersistidos(cliente, "a1", opciones(calcular, diferir));
    await new Promise((r) => setTimeout(r, 0));
    await picosPersistidos(cliente, "a1", opciones(calcular, diferir));
    expect(tareas).toHaveLength(1);
    soltar();
    await Promise.all(tareas);
    expect(calcular).toHaveBeenCalledTimes(1);
  });

  it("un recálculo que falla (o lanza) suelta el cerrojo: guarda payload null", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const calcular of [async () => null, async () => { throw new Error("statement timeout"); }]) {
      vaciarRecalculosEnCurso();
      const { cliente, llamadas } = base({ estado: { clave: "k", guardada: null, payload: null, calculando: false } });
      const d = diferido();
      await picosPersistidos(cliente, "a1", opciones(calcular, d.diferir));
      await d.correr();
      expect(llamadas.at(-1)).toEqual({ fn: "fn_picos_guardar", args: { p_athlete_id: "a1", p_clave: "k", p_payload: null } });
    }
  });

  it("LECTURA QUE FALLA: es un error (para «Reintentar»), nunca un cálculo dentro de la petición", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cliente } = base({ errorEstado: { code: "57014", message: "canceling statement due to statement timeout" } });
    const calcular = vi.fn(async () => ({ n: 1 }));
    expect(await picosPersistidos(cliente, "a1", opciones(calcular))).toEqual({
      estado: "error",
      error: "canceling statement due to statement timeout",
    });
    expect(calcular).not.toHaveBeenCalled();
  });

  it("LECTURA QUE NO CONTESTA: a los `limiteMs` es un error, no un esqueleto para siempre", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cliente } = base({ colgada: true });
    const t0 = Date.now();
    const r = await picosPersistidos(cliente, "a1", opciones(async () => ({ n: 1 })));
    expect(r.estado).toBe("error");
    expect(Date.now() - t0).toBeLessThan(1_000);
  });

  it("un payload con otra forma (otra versión del código) cuenta como «sin copia»", async () => {
    const { cliente } = base({ estado: { clave: "k", guardada: "k", payload: { otra: true }, calculando: false } });
    const d = diferido();
    expect(await picosPersistidos(cliente, "a1", opciones(async () => ({ n: 1 }), d.diferir))).toEqual({ estado: "calculando" });
    expect(d.tareas).toHaveLength(1);
  });

  it("sin la migración (o sin rpc): se calcula aquí, con el mismo tope", async () => {
    const sinFuncion = base({ errorEstado: { code: "PGRST202", message: "no existe" } });
    expect(await picosPersistidos(sinFuncion.cliente, "a1", opciones(async () => ({ n: 4 })))).toEqual({ estado: "listo", valor: { n: 4 }, vigente: true });
    expect(await picosPersistidos({} as SupabaseClient, "a1", opciones(async () => ({ n: 4 })))).toEqual({ estado: "listo", valor: { n: 4 }, vigente: true });
    const lento = await picosPersistidos({} as SupabaseClient, "a1", opciones(() => new Promise<Dato>(() => {})));
    expect(lento.estado).toBe("error");
  });
});
