import { describe, expect, it, vi } from "vitest";

import { claudeDeMentira, herramientaDeMentira, pensamientoDeMentira, textoDeMentira, type RespuestaDeMentira } from "@/lib/ai/claude-de-mentira";

import { datosDeMuestra } from "./chat-de-muestra";
import { responderTurno } from "./chat-ia";
import { NO_LO_TENGO } from "./chat-modelo";
import { ATRIBUCION_OSM } from "./entorno-del-informe";

/**
 * Un turno con un CLIENTE DE CLAUDE DE MENTIRA (el SDK oficial con un `fetch`
 * falso, `lib/ai/claude-de-mentira.ts`): ni una llamada a Anthropic. El modelo
 * pide herramientas y escribe; aquí se mira lo que hace el código alrededor:
 * herramientas de lista blanca y estrictas, sin llamada obligada, el bucle a
 * mano (el pensamiento devuelto tal cual), el validador, tablas y citas
 * puestas por el código, `stop_reason` y nada del atleta en lo enviado.
 */

const D = datosDeMuestra();
const uso = { input_tokens: 800, cache_read_input_tokens: 200, output_tokens: 60 };
const llamada = (name: string, input: unknown, id = "toolu_1"): RespuestaDeMentira => ({
  content: [pensamientoDeMentira(), herramientaDeMentira(name, input, id)],
  stop_reason: "tool_use",
  usage: uso,
});
const texto = (t: string): RespuestaDeMentira => ({ content: [pensamientoDeMentira(), textoDeMentira(t)], stop_reason: "end_turn", usage: uso });

describe("responderTurno", () => {
  it("pide una herramienta, responde con sus cifras y el código pone la tabla y la cita de OSM", async () => {
    const { cliente, peticiones } = claudeDeMentira([
      llamada("cerca_de", { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } }),
      texto("El más cercano abierto ese domingo es el Supermercado de muestra Sur, de 09:00 a 15:00; otro sale sin horario."),
    ]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Qué supermercado abre el domingo cerca de la salida?", cliente });
    expect(r.rechazo).toBeNull();
    expect(r.texto).toMatch(/^El más cercano abierto/);
    expect(r.tablas).toHaveLength(1);
    expect(r.tablas[0]!.filas[0]![0]).toBe("Supermercado de muestra Sur");
    expect(r.citas).toEqual([{ tipo: "osm", texto: ATRIBUCION_OSM, url: "https://www.openstreetmap.org/copyright" }]);
    expect(r.herramientas).toEqual([
      { nombre: "cerca_de", entrada: { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } }, tabla: r.tablas[0] },
    ]);
    // 2 vueltas × (800 + 200 de caché de entrada, 60 de salida) al precio de Opus 5.5 (4 $ · 0,20 $ · 20 $ por M).
    expect(r.uso).toEqual({ modelo: "anthropic/claude-opus-5-5", entrada: 2000, salida: 120, cache: 400, costeUsd: 0.00888 });

    expect(peticiones).toHaveLength(2);
    const primera = peticiones[0]!;
    expect(primera).toMatchObject({ model: "claude-opus-5-5", tool_choice: { type: "auto" }, thinking: { type: "adaptive" }, output_config: { effort: "low" } });
    expect(primera).not.toHaveProperty("temperature");
    expect(primera).not.toHaveProperty("top_p");
    expect(primera.system).toMatch(/llama SIEMPRE al menos a una/);
    const herramientas = primera.tools as Array<{ name: string; strict: boolean; input_schema: Record<string, unknown> }>;
    expect(herramientas.map((t) => t.name).sort()).toEqual(["cerca_de", "cifra_del_informe", "dato_de_la_prueba", "logistica"]);
    expect(herramientas.every((t) => t.strict && t.input_schema.additionalProperties === false)).toBe(true);
    // El tope de largo de `desde` no va en el esquema estricto (lo valida zod aquí): pasa a la descripción, que no se pierde.
    const json = JSON.stringify(herramientas);
    expect(json).not.toMatch(/"maxLength"|"\$schema"|"\$ref"/);
    const cercaDe = herramientas.find((t) => t.name === "cerca_de")!.input_schema as { properties: Record<string, { description?: string }> };
    expect(cercaDe.properties.desde!.description).toMatch(/^Desde dónde: .*\(como mucho 200 caracteres\)$/);
    expect(cercaDe.properties.max_km!.description).toMatch(/Radio en km/);

    // La segunda vuelta lleva la respuesta ENTERA de la primera (pensamiento incluido) y el resultado.
    const segunda = peticiones[1]!.messages as Array<{ role: string; content: unknown }>;
    expect(segunda[1]).toEqual({ role: "assistant", content: llamada("cerca_de", { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } }).content });
    expect(segunda[2]).toMatchObject({ role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1" }] });

    // A Anthropic no llega nada que identifique: ni ids, ni coordenadas, ni enlaces.
    expect(JSON.stringify(peticiones)).not.toMatch(/muestra-maraton-sevilla|37\.37|https?:\/\//);
  });

  it("una cifra que no dio ninguna herramienta: «eso no lo tengo», sin tablas ni citas", async () => {
    const { cliente } = claudeDeMentira([llamada("logistica", { clave: "consigna" }), texto("La consigna cierra a las 07:45 y conviene beber 500 ml antes.")]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cuánto bebo?", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "cifra_sin_fuente", tablas: [], citas: [] });
    expect(r.herramientas.map((h) => h.nombre)).toEqual(["logistica"]);
  });

  it("el modelo lee lo que pidió (`lo_que_pediste`), pero esas cifras no le valen para responder", async () => {
    const { cliente, peticiones } = claudeDeMentira([llamada("cerca_de", { tipo: "hotel", desde: "salida", max_km: 2.5 }), texto("Toma 2,5 geles por hora.")]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cuántos geles?", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "cifra_sin_fuente" });
    expect(JSON.stringify(peticiones[1]!.messages)).toContain("lo_que_pediste");
  });

  it("si el modelo dice «no lo tengo», sale tal cual y sin citas", async () => {
    const { cliente } = claudeDeMentira([llamada("dato_de_la_prueba", { campo: "recorrido_natacion" }), texto(NO_LO_TENGO)]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cuánto se nada?", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: null, citas: [], tablas: [] });
  });

  it("si contesta sin consultar ninguna herramienta (no se le puede obligar), «eso no lo tengo»", async () => {
    const { cliente, peticiones } = claudeDeMentira([texto("Cierra a las 07:45.")]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Consigna?", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "sin_herramientas", herramientas: [] });
    expect(peticiones).toHaveLength(1);
  });

  it("una entrada fuera de la lista blanca no ejecuta nada (vuelve como error al modelo)", async () => {
    const { cliente, peticiones } = claudeDeMentira([llamada("cifra_del_informe", { clave: "cafeina" }), texto("Hasta 200 mg.")]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Cafeína?", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "sin_herramientas", herramientas: [] });
    expect((peticiones[1]!.messages as Array<{ content: unknown }>)[2]!.content).toEqual([
      { type: "tool_result", tool_use_id: "toolu_1", is_error: true, content: "Entrada no válida para esta herramienta." },
    ]);
  });

  it("como mucho 4 vueltas: si sigue pidiendo herramientas, no hay respuesta", async () => {
    const { cliente, peticiones } = claudeDeMentira([llamada("logistica", { clave: "consigna" })]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Consigna?", cliente });
    expect(peticiones).toHaveLength(4);
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "vacia", tablas: [], citas: [] });
    expect(r.uso).toMatchObject({ entrada: 4000, salida: 240 });
  });

  it("un rechazo del modelo (`refusal`): «eso no lo tengo» con «error», sin tablas, y el uso apuntado", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const { cliente } = claudeDeMentira([llamada("logistica", { clave: "consigna" }), { content: [], stop_reason: "refusal", usage: uso }]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "¿Consigna?", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "error", tablas: [], citas: [] });
    expect(r.herramientas.map((h) => h.nombre)).toEqual(["logistica"]);
    expect(r.uso).toMatchObject({ modelo: "anthropic/claude-opus-5-5", entrada: 2000 });
    expect(JSON.stringify(info.mock.calls)).toContain("refusal");
    info.mockRestore();
  });

  it("si la API falla, «eso no lo tengo» con rechazo «error», sin el texto del atleta en el registro", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cliente } = claudeDeMentira([{ estado: 400 }]);
    const r = await responderTurno({ datos: D, historial: [], pregunta: "pregunta secreta del atleta", cliente });
    expect(r).toMatchObject({ texto: NO_LO_TENGO, rechazo: "error", uso: null });
    expect(aviso.mock.calls[0]![1]).toBe("400 petición no válida");
    expect(JSON.stringify(aviso.mock.calls)).not.toContain("pregunta secreta");
    aviso.mockRestore();
  });

  it("lo que llega al modelo: las preguntas «Sin respuesta» de antes NO van (QA 29-nov, producción)", async () => {
    const { cliente, peticiones } = claudeDeMentira([llamada("dato_de_la_prueba", { campo: "hora_salida" }), texto("La salida es a las 08:30.")]);
    // Como lo devuelve `chat_carrera_preguntar`: dos preguntas sin respuesta guardada (la de reglas no se guarda sin secreto).
    const historial = [
      { rol: "atleta" as const, texto: "¿Cuándo y dónde recojo el dorsal?" },
      { rol: "asistente" as const, texto: "En la feria del corredor." },
      { rol: "atleta" as const, texto: "¿qué como durante la carrera?" },
      { rol: "atleta" as const, texto: "¿puedo llevar a mi perro a la carrera?" },
    ];
    await responderTurno({ datos: D, historial, pregunta: "¿A qué hora es la salida?", cliente });
    const mensajes = peticiones[0]!.messages as Array<{ role: string; content: unknown }>;
    expect(mensajes).toEqual([
      { role: "user", content: "¿Cuándo y dónde recojo el dorsal?" },
      { role: "assistant", content: "En la feria del corredor." },
      { role: "user", content: "¿A qué hora es la salida?" },
    ]);
    expect(JSON.stringify(peticiones)).not.toMatch(/perro|como durante/);
  });
});
