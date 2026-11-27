import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { leerMisInformes, pedirMiInforme } from "./mis-informes-queries";

function cliente(lectura: { data: unknown; error: { code?: string; message: string } | null }, rpc = lectura) {
  const llamadas: Array<[string, ...unknown[]]> = [];
  const cadena: Record<string, unknown> = {};
  for (const m of ["select", "in", "order"]) {
    cadena[m] = (...a: unknown[]) => {
      llamadas.push([m, ...a]);
      return cadena;
    };
  }
  cadena.then = (ok: (v: unknown) => unknown) => Promise.resolve(lectura).then(ok);
  const rpcFn = vi.fn(async () => rpc);
  return { llamadas, rpcFn, c: { from: (t: string) => (llamadas.push(["from", t]), cadena), rpc: rpcFn } };
}

describe("leerMisInformes", () => {
  it("los de sus fichas, tipados; sin fichas, vacío sin preguntar", async () => {
    const { c, llamadas } = cliente({ data: [{ id: "i1", athlete_id: "a1", estado: "listo", version: 1 }], error: null });
    expect(await leerMisInformes(c, ["a1"])).toMatchObject({ ok: true, datos: [{ id: "i1", estado: "listo" }] });
    expect(llamadas).toContainEqual(["in", "athlete_id", ["a1"]]);
    const vacio = cliente({ data: [], error: null });
    expect(await leerMisInformes(vacio.c, [])).toEqual({ ok: true, datos: [] });
    expect(vacio.llamadas).toEqual([]);
  });

  it("sin la migración, «sin activar»", async () => {
    const { c } = cliente({ data: null, error: { code: "PGRST205", message: "Could not find the table" } });
    expect(await leerMisInformes(c, ["a1"])).toEqual({ ok: false, sinActivar: true });
  });
});

describe("pedirMiInforme", () => {
  it("valida las respuestas antes de llamar (nada de peso) y devuelve el id", async () => {
    const { c, rpcFn } = cliente({ data: "i9", error: null });
    expect(await pedirMiInforme(c, { athleteId: "a1", catalogoId: "c1", carreraId: null, respuestas: { peso_kg: 60 } as never })).toEqual({ ok: false, motivo: "respuestas" });
    expect(rpcFn).not.toHaveBeenCalled();
    expect(await pedirMiInforme(c, { athleteId: "a1", catalogoId: "c1", carreraId: null, respuestas: { objetivo: "mejorar" } })).toEqual({ ok: true, informeId: "i9" });
    expect(rpcFn).toHaveBeenCalledWith("informe_carrera_pedir", { p_athlete_id: "a1", p_catalogo_id: "c1", p_carrera_id: null, p_respuestas: { objetivo: "mejorar" } });
  });

  it("traduce los errores de la base", async () => {
    const pedido = { athleteId: "a1", catalogoId: "c1", carreraId: null, respuestas: {} };
    expect(await pedirMiInforme(cliente({ data: null, error: null }, { data: null, error: { code: "54000", message: "demasiadas" } }).c, pedido)).toEqual({ ok: false, motivo: "demasiadas" });
    expect(await pedirMiInforme(cliente({ data: null, error: null }, { data: null, error: { code: "42501", message: "no" } }).c, pedido)).toEqual({ ok: false, motivo: "no_es_tuya" });
    expect(await pedirMiInforme(cliente({ data: null, error: null }, { data: null, error: { code: "PGRST202", message: "Could not find the function" } }).c, pedido)).toEqual({ ok: false, motivo: "sin_activar" });
  });
});
