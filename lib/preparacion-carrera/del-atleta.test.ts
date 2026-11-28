import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { estadoParaElAtleta, solicitarMiInforme, type CicloDelInforme } from "./del-atleta";
import { COLUMNAS_INFORME, informeDeFila, RPC_PREPARAR } from "./modelo";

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

describe("solicitarMiInforme — se lo pide a su entrenador, sin generar", () => {
  it("valida las respuestas antes de llamar (nada de peso) y llama a `informe_carrera_solicitar`", async () => {
    const { c, rpcFn } = cliente({ data: "i9", error: null });
    expect(await solicitarMiInforme(c, { athleteId: "a1", catalogoId: "c1", carreraId: null, respuestas: { peso_kg: 60 } as never })).toEqual({ ok: false, motivo: "respuestas" });
    expect(rpcFn).not.toHaveBeenCalled();
    expect(await solicitarMiInforme(c, { athleteId: "a1", catalogoId: "c1", carreraId: null, respuestas: { objetivo: "mejorar" } })).toEqual({ ok: true, informeId: "i9" });
    expect(rpcFn).toHaveBeenCalledWith("informe_carrera_solicitar", { p_athlete_id: "a1", p_catalogo_id: "c1", p_carrera_id: null, p_respuestas: { objetivo: "mejorar" } });
    expect(RPC_PREPARAR.solicitarDelAtleta).toBe("informe_carrera_solicitar");
  });

  it("traduce los errores de la base; sin la RPC, «sin activar»", async () => {
    const pedido = { athleteId: "a1", catalogoId: "c1", carreraId: null, respuestas: {} };
    const con = (error: { code: string; message: string }) => cliente({ data: null, error: null }, { data: null, error }).c;
    expect(await solicitarMiInforme(con({ code: "54000", message: "demasiadas" }), pedido)).toEqual({ ok: false, motivo: "demasiadas" });
    expect(await solicitarMiInforme(con({ code: "42501", message: "no" }), pedido)).toEqual({ ok: false, motivo: "no_es_tuya" });
    expect(await solicitarMiInforme(con({ code: "PGRST202", message: "Could not find the function" }), pedido)).toEqual({ ok: false, motivo: "sin_activar" });
  });
});

describe("estadoParaElAtleta — MOTOR-UNICO §6", () => {
  const f = (x: Partial<CicloDelInforme>): CicloDelInforme => ({
    estado: "listo",
    entregas_n: 1,
    solicitado_at: null,
    rechazado_at: null,
    rechazo_motivo: null,
    entregado_at: null,
    generado_at: null,
    ...x,
  });

  it("sin nada entregado: esperando; `error` tampoco se enseña", () => {
    expect(estadoParaElAtleta(f({ estado: "pendiente", entregas_n: 0, solicitado_at: "2027-01-01T10:00:00Z" }))).toEqual({ clave: "esperando" });
    expect(estadoParaElAtleta(f({ estado: "error", entregas_n: 0 }))).toEqual({ clave: "esperando" });
  });

  it("rechazado con su motivo (D12); una petición posterior vuelve a «esperando»", () => {
    expect(estadoParaElAtleta(f({ estado: "pendiente", solicitado_at: "2027-01-01T10:00:00Z", rechazado_at: "2027-01-02T10:00:00Z", rechazo_motivo: "Fuera de temporada" }))).toEqual({
      clave: "rechazado",
      motivo: "Fuera de temporada",
    });
    expect(estadoParaElAtleta(f({ estado: "pendiente", solicitado_at: "2027-01-03T10:00:00Z", rechazado_at: "2027-01-02T10:00:00Z" }))).toEqual({ clave: "esperando" });
  });

  it("«Actualizado» = más de una entrega, NO la versión (que cuenta los borradores)", () => {
    const entregado = { solicitado_at: "2027-01-01T10:00:00Z", entregado_at: "2027-01-02T10:00:00Z" };
    expect(estadoParaElAtleta(f({ ...entregado, entregas_n: 1 }))).toEqual({ clave: "listo", motivo: null });
    expect(estadoParaElAtleta(f({ ...entregado, entregas_n: 2 }))).toEqual({ clave: "actualizado", motivo: null });
    expect(estadoParaElAtleta(f({}))).toEqual({ clave: "listo", motivo: null });
  });

  it("«Listo · cambio pedido»: una solicitud posterior a lo entregado (D6); la anterior, no", () => {
    expect(estadoParaElAtleta(f({ entregado_at: "2027-01-02T10:00:00Z", solicitado_at: "2027-01-05T10:00:00Z", entregas_n: 2 }))).toEqual({ clave: "cambio_pedido", motivo: null });
    expect(estadoParaElAtleta(f({ entregado_at: "2027-01-02T10:00:00Z", solicitado_at: "2027-01-01T10:00:00Z" }))).toEqual({ clave: "listo", motivo: null });
    // Sin `entregado_at` (fila anterior al motor), cuenta cuándo se generó.
    expect(estadoParaElAtleta(f({ generado_at: "2027-01-02T10:00:00Z", solicitado_at: "2027-01-05T10:00:00Z" }))).toEqual({ clave: "cambio_pedido", motivo: null });
  });

  it("un cambio rechazado deja lo entregado, con el motivo", () => {
    const r = estadoParaElAtleta(f({ solicitado_at: "2027-01-05T10:00:00Z", rechazado_at: "2027-01-06T10:00:00Z", rechazo_motivo: "Ya está bien así", entregado_at: "2027-01-02T10:00:00Z" }));
    expect(r).toEqual({ clave: "listo", motivo: "Ya está bien así" });
  });
});

describe("las columnas del ciclo vienen en la fila", () => {
  it("`COLUMNAS_INFORME` las pide e `informeDeFila` las lee (sin ellas, nulas y 0 entregas)", () => {
    for (const c of ["solicitado_at", "rechazado_at", "rechazo_motivo", "entregado_at", "entregas_n"]) expect(COLUMNAS_INFORME).toContain(c);
    expect(informeDeFila({ id: "i1", entregas_n: 3, rechazo_motivo: "No" })).toMatchObject({ entregas_n: 3, rechazo_motivo: "No", solicitado_at: null });
    expect(informeDeFila({ id: "i1" }).entregas_n).toBe(0);
  });
});
