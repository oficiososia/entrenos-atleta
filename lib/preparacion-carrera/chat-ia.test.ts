import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";

import { datosDeMuestra } from "./chat-de-muestra";
import { responderTurno } from "./chat-ia";
import { NO_LO_TENGO } from "./chat-modelo";
import { ATRIBUCION_OSM } from "./entorno-del-informe";

/**
 * Un turno con el MODELO SIMULADO del AI SDK (`MockLanguageModelV4`): ni una
 * llamada a OpenAI. El modelo pide herramientas y escribe; aquí se mira lo que
 * hace el código alrededor: herramientas de lista blanca, validador, tablas y
 * citas puestas por el código, `store: false` y nada del atleta en lo enviado.
 */

const D = datosDeMuestra();
const uso = {
  inputTokens: { total: 1000, noCache: 800, cacheRead: 200, cacheWrite: undefined },
  outputTokens: { total: 60, text: 60, reasoning: undefined },
};
const llamada = (toolName: string, input: unknown, id = "c1") => ({
  content: [{ type: "tool-call" as const, toolCallId: id, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: "tool-calls" as const, raw: undefined },
  usage: uso,
  warnings: [],
});
const texto = (t: string) => ({
  content: [{ type: "text" as const, text: t }],
  finishReason: { unified: "stop" as const, raw: undefined },
  usage: uso,
  warnings: [],
});

describe("responderTurno", () => {
  it("pide una herramienta, responde con sus cifras y el código pone la tabla y la cita de OSM", async () => {
    const modelo = new MockLanguageModelV4({
      doGenerate: [
        llamada("cerca_de", { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } }),
        texto("El más cercano abierto ese domingo es el Supermercado de muestra Sur, de 09:00 a 15:00; otro sale sin horario."),
      ],
    });
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Qué supermercado abre el domingo cerca de la salida?", modelo });
    expect(r.rechazo).toBeNull();
    expect(r.texto).toMatch(/^El más cercano abierto/);
    expect(r.tablas).toHaveLength(1);
    expect(r.tablas[0]!.filas[0]![0]).toBe("Supermercado de muestra Sur");
    expect(r.citas).toEqual([{ tipo: "osm", texto: ATRIBUCION_OSM, url: "https://www.openstreetmap.org/copyright" }]);
    expect(r.herramientas).toEqual([
      { nombre: "cerca_de", entrada: { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } }, tabla: r.tablas[0] },
    ]);
    // 2 vueltas × (1000 de entrada, 200 de caché, 60 de salida) al precio de Luna.
    expect(r.uso).toEqual({ modelo: "openai/gpt-6-luna", entrada: 2000, salida: 120, cache: 400, costeUsd: 0.000224 });

    const primera = modelo.doGenerateCalls[0]!;
    expect(primera.toolChoice).toEqual({ type: "required" });
    expect(primera.providerOptions?.openai).toMatchObject({ store: false });
    expect(primera.tools?.map((t) => t.name).sort()).toEqual(["cerca_de", "cifra_del_informe", "dato_de_la_prueba", "logistica"]);
    expect(modelo.doGenerateCalls[1]!.toolChoice).toEqual({ type: "auto" });
    // A OpenAI no llega nada que identifique: ni ids, ni coordenadas, ni enlaces.
    const enviado = JSON.stringify(modelo.doGenerateCalls);
    expect(enviado).not.toMatch(/muestra-maraton-sevilla|37\.37|https?:\/\/(?!json-schema)/);
  });

  it("una cifra que no dio ninguna herramienta: «eso no lo tengo», sin tablas ni citas", async () => {
    const modelo = new MockLanguageModelV4({
      doGenerate: [llamada("logistica", { clave: "consigna" }), texto("La consigna cierra a las 07:45 y conviene beber 500 ml antes.")],
    });
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cuánto bebo?", modelo });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "cifra_sin_fuente", tablas: [], citas: [] });
    expect(r.herramientas.map((h) => h.nombre)).toEqual(["logistica"]);
  });

  it("el modelo lee lo que pidió (`lo_que_pediste`), pero esas cifras no le valen para responder", async () => {
    const modelo = new MockLanguageModelV4({
      doGenerate: [llamada("cerca_de", { tipo: "hotel", desde: "salida", max_km: 2.5 }), texto("Toma 2,5 geles por hora.")],
    });
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cuántos geles?", modelo });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "cifra_sin_fuente" });
    expect(JSON.stringify(modelo.doGenerateCalls[1]!.prompt)).toContain("lo_que_pediste");
  });

  it("si el modelo dice «no lo tengo», sale tal cual y sin citas", async () => {
    const modelo = new MockLanguageModelV4({ doGenerate: [llamada("dato_de_la_prueba", { campo: "recorrido_natacion" }), texto(NO_LO_TENGO)] });
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cuánto se nada?", modelo });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: null, citas: [], tablas: [] });
  });

  it("una entrada fuera de la lista blanca no ejecuta nada", async () => {
    const modelo = new MockLanguageModelV4({ doGenerate: [llamada("cifra_del_informe", { clave: "cafeina" }), texto("Hasta 200 mg.")] });
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cafeína?", modelo });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "sin_herramientas", herramientas: [] });
  });

  it("si el modelo falla, «eso no lo tengo» con rechazo «error», sin el texto del atleta en el registro", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const modelo = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new Error("caído");
      },
    });
    const r = await responderTurno({ datos: D, historial: [], pregunta: "pregunta secreta del atleta", modelo });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "error", uso: null });
    expect(JSON.stringify(aviso.mock.calls)).not.toContain("pregunta secreta");
    aviso.mockRestore();
  });
});
