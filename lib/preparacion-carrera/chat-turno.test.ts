import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";

import { datosDeMuestra } from "./chat-de-muestra";
import { cargarDatosDelChat, leerConversacion } from "./chat-queries";
import { atenderPregunta } from "./chat-turno";

/**
 * Una pregunta de principio a fin contra una base FALSA (las mismas llamadas
 * que hace supabase-js) y el modelo simulado: qué se lee, en qué orden, qué se
 * guarda con el secreto, qué va a `ai_usage` y qué no se registra.
 */

const D = datosDeMuestra();
const INFORME = "11111111-1111-1111-1111-111111111111";

interface Opciones {
  informe?: Record<string, unknown> | null;
  preguntar?: { data: unknown; error: { code: string; message: string } | null };
  sinEntorno?: boolean;
}

function baseFalsa(o: Opciones = {}) {
  const inserts: Array<{ tabla: string; fila: unknown }> = [];
  const rpcs: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const informe =
    o.informe === undefined
      ? { id: INFORME, athlete_id: "a1", catalogo_id: D.carrera.id, estado: "listo", version: 1, entradas: { respuestas: {} }, cifras: D.cifras }
      : o.informe;
  const filas: Record<string, (columnas: string) => { data: unknown; error: unknown }> = {
    informes_carrera: () => ({ data: informe, error: null }),
    carreras_catalogo: () => ({ data: { ...D.carrera }, error: null }),
    carreras_entorno: () =>
      o.sinEntorno
        ? { data: null, error: { code: "42P01", message: 'relation "carreras_entorno" does not exist' } }
        : {
            data: D.entorno.map((l) => {
              const [osm_tipo, osm_id] = (l.osm ?? "node/1").split("/");
              return { tipo: l.tipo, osm_tipo, osm_id: Number(osm_id), nombre: l.nombre, lat: l.lat, lon: l.lon, distancia_m: l.distancia_m, subtipo: null, referencia: l.referencia, datos: l.datos };
            }),
            error: null,
          },
    chat_carrera_mensajes: () => ({
      data: [
        { id: "m2", rol: "asistente", texto: "Cierra a las 07:45.", citas: [], herramientas: [], created_at: "2027-01-10T10:00:01Z" },
        { id: "m1", rol: "atleta", texto: "¿Consigna?", citas: [], herramientas: [], created_at: "2027-01-10T10:00:00Z" },
      ],
      error: null,
    }),
  };
  const cliente = {
    from(tabla: string) {
      let columnas = "";
      const q = {
        select(c: string) {
          columnas = c;
          return q;
        },
        eq: () => q,
        order: () => q,
        limit: () => Promise.resolve(filas[tabla]!(columnas)),
        maybeSingle: () => Promise.resolve(filas[tabla]!(columnas)),
        then: (r: (x: unknown) => unknown) => Promise.resolve(filas[tabla]!(columnas)).then(r),
        insert(fila: unknown) {
          inserts.push({ tabla, fila });
          return Promise.resolve({ error: null });
        },
      };
      return q;
    },
    async rpc(fn: string, args: Record<string, unknown> = {}) {
      rpcs.push({ fn, args });
      if (fn === "chat_carrera_preguntar") return o.preguntar ?? { data: { resultado: "ok", pregunta_id: "p1", restantes: 7, historial: [] }, error: null };
      return { data: "r1", error: null };
    },
  };
  return { cliente, inserts, rpcs };
}

const modeloQueContesta = () =>
  new MockLanguageModelV4({
    doGenerate: [
      {
        content: [{ type: "tool-call", toolCallId: "c1", toolName: "logistica", input: JSON.stringify({ clave: "consigna" }) }],
        finishReason: { unified: "tool-calls", raw: undefined },
        usage: { inputTokens: { total: 500, noCache: 500, cacheRead: 0, cacheWrite: undefined }, outputTokens: { total: 20, text: 20, reasoning: undefined } },
        warnings: [],
      },
      {
        content: [{ type: "text", text: "La consigna cierra a las 07:45." }],
        finishReason: { unified: "stop", raw: undefined },
        usage: { inputTokens: { total: 600, noCache: 600, cacheRead: 0, cacheWrite: undefined }, outputTokens: { total: 15, text: 15, reasoning: undefined } },
        warnings: [],
      },
    ],
  });

describe("cargarDatosDelChat", () => {
  it("el informe, la ficha con su logística y el entorno", async () => {
    const { cliente } = baseFalsa();
    const r = await cargarDatosDelChat(cliente, INFORME);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.datos.carrera.logistica?.consigna?.cierre).toBe("07:45");
    expect(r.datos.entorno).toHaveLength(D.entorno.length);
    expect(r.datos.entorno[0]!.referencia).toBe("salida");
  });

  it("sin la tabla del entorno (la 26 sin aplicar), el chat sigue sin sitios", async () => {
    const { cliente } = baseFalsa({ sinEntorno: true });
    const r = await cargarDatosDelChat(cliente, INFORME);
    expect(r.ok && r.datos.entorno).toEqual([]);
  });

  it("uno que no es suyo (la RLS no lo da) o sin hacer", async () => {
    expect(await cargarDatosDelChat(baseFalsa({ informe: null }).cliente, INFORME)).toEqual({ ok: false, motivo: "no_es_tuyo" });
    expect(await cargarDatosDelChat(baseFalsa({ informe: { id: INFORME, estado: "pendiente", catalogo_id: "c" } }).cliente, INFORME)).toEqual({
      ok: false,
      motivo: "informe_no_listo",
    });
  });
});

describe("atenderPregunta", () => {
  it("pregunta (tope en la base), responde, guarda con el secreto y apunta el gasto del atleta sin texto", async () => {
    const { cliente, rpcs, inserts } = baseFalsa();
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: " ¿A qué hora cierra la consigna? ", modelo: modeloQueContesta(), secreto: "s".repeat(24) });
    expect(r).toEqual({
      ok: true,
      respuesta: { texto: "La consigna cierra a las 07:45.", citas: [{ tipo: "ficha", texto: "zurichmaratonsevilla.es", url: "https://www.zurichmaratonsevilla.es/guia-del-corredor" }], tablas: [], restantes: 7 },
    });
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar", "chat_carrera_responder"]);
    expect(rpcs[1]!.args).toMatchObject({ p_secreto: "s".repeat(24), p_pregunta_id: "p1", p_texto: "La consigna cierra a las 07:45.", p_rechazo: null, p_modelo: "openai/gpt-6-luna" });
    expect(inserts).toEqual([
      {
        tabla: "ai_usage",
        fila: expect.objectContaining({ user_id: "u1", task: "race_chat", kind: "chat", model: "openai/gpt-6-luna", prompt_tokens: 1100, completion_tokens: 35 }),
      },
    ]);
    expect(JSON.stringify(inserts)).not.toContain("consigna");
  });

  it("el tope: no llama al modelo y dice cuándo vuelve a poder", async () => {
    const modelo = modeloQueContesta();
    const { cliente, rpcs } = baseFalsa({ preguntar: { data: { resultado: "tope", vuelve_a: "2027-01-11T09:00:00Z" }, error: null } });
    expect(await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿?", modelo, secreto: "x" })).toEqual({ ok: false, motivo: "tope", vuelveA: "2027-01-11T09:00:00Z" });
    expect(modelo.doGenerateCalls).toHaveLength(0);
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar"]);
  });

  it("un informe ajeno no cuenta ni gasta; sin la migración, «sin activar»", async () => {
    const { cliente, rpcs } = baseFalsa({ informe: null });
    expect(await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "hola", modelo: modeloQueContesta(), secreto: "x" })).toEqual({ ok: false, motivo: "no_es_tuyo" });
    expect(rpcs).toEqual([]);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const sin = baseFalsa({ preguntar: { data: null, error: { code: "PGRST202", message: "Could not find the function" } } });
    expect(await atenderPregunta({ cliente: sin.cliente, userId: "u1", informeId: INFORME, texto: "hola", modelo: modeloQueContesta(), secreto: "x" })).toEqual({
      ok: false,
      motivo: "sin_activar",
    });
    error.mockRestore();
  });
});

describe("leerConversacion", () => {
  it("del más antiguo al más nuevo", async () => {
    const r = await leerConversacion(baseFalsa().cliente, INFORME);
    expect(r?.map((m) => m.id)).toEqual(["m1", "m2"]);
  });
});
