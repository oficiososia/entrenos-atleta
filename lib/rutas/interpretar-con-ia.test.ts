// @vitest-environment node
/**
 * El respaldo con IA del buscador de «Dónde entrenar», con Claude FALSO: el
 * proveedor de verdad (`@ai-sdk/anthropic`) con un `fetch` de mentira que
 * guarda lo que se iba a mandar y contesta como la API de Anthropic. Ni una
 * llamada en vivo (orden del dueño).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const red = vi.hoisted(() => ({
  cuerpos: [] as Record<string, unknown>[],
  cabeceras: [] as Record<string, string>[],
  respuesta: "" as string,
  status: 200,
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/ai/modelos", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/ai/modelos")>();
  const { createAnthropic } = await import("@ai-sdk/anthropic");
  const falso = createAnthropic({
    apiKey: "clave-de-prueba",
    fetch: async (_url, init) => {
      red.cuerpos.push(JSON.parse(String(init?.body)));
      red.cabeceras.push(Object.fromEntries(new Headers(init?.headers).entries()));
      const cuerpo =
        red.status === 200
          ? {
              id: "msg_prueba",
              type: "message",
              role: "assistant",
              model: "claude-sonnet-5-5",
              content: [{ type: "text", text: red.respuesta }],
              stop_reason: "end_turn",
              stop_sequence: null,
              usage: { input_tokens: 400, output_tokens: 60 },
            }
          : { type: "error", error: { type: "invalid_request_error", message: "mal" } };
      return new Response(JSON.stringify(cuerpo), { status: red.status, headers: { "content-type": "application/json" } });
    },
  });
  return {
    ...real,
    MODELO_POR_TAREA: {
      ...real.MODELO_POR_TAREA,
      busquedaDondeEntrenar: real.claudeConAjustes({ modelId: "claude-sonnet-5-5", esfuerzo: "low" }, falso),
    },
  };
});

import { interpretarConIa } from "./interpretar-con-ia";

const SIN_NADA = {
  entendida: true,
  deporte: "no-dicho",
  repeticiones: null,
  metrosPorRepeticion: null,
  segundosPorRepeticion: null,
  zona: null,
  terreno: "no-dicho",
  pendienteMinPct: null,
  pendienteMaxPct: null,
  distanciaTotalMetros: null,
  duracionTotalSegundos: null,
  puerto: "no",
  nombrePuerto: null,
};

describe("interpretarConIa con Claude", () => {
  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "clave-de-prueba");
    red.cuerpos.length = 0;
    red.cabeceras.length = 0;
    red.status = 200;
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("sin ANTHROPIC_API_KEY no llama y devuelve null", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await interpretarConIa("ocho de tres minutos en subida")).toBeNull();
    expect(red.cuerpos).toHaveLength(0);
  });

  it("traduce la respuesta de Claude a la búsqueda", async () => {
    red.respuesta = JSON.stringify({
      ...SIN_NADA,
      deporte: "carrera",
      repeticiones: 8,
      segundosPorRepeticion: 180,
      terreno: "cuesta",
    });
    const b = await interpretarConIa("ocho de tres minutos en subida");
    expect(b).toMatchObject({
      deporte: "carrera",
      puerto: null,
      serie: { repeticiones: 8, metros: null, segundos: 180, zona: null, pendiente: { min: 3, max: 12 } },
    });
  });

  it("lo que la frase no dice se queda vacío: ni Z4 ni llano por su cuenta", async () => {
    red.respuesta = JSON.stringify({ ...SIN_NADA, repeticiones: 10, metrosPorRepeticion: 1000 });
    const b = await interpretarConIa("quiero hacer diez series de un kilómetro");
    expect(b?.serie).toEqual({ repeticiones: 10, metros: 1000, segundos: null, zona: null, pendiente: null });
  });

  it("una pendiente exacta («al 6%») se abre un punto arriba y abajo, como en las reglas", async () => {
    red.respuesta = JSON.stringify({ ...SIN_NADA, repeticiones: 8, metrosPorRepeticion: 200, terreno: "cuesta", pendienteMinPct: 6, pendienteMaxPct: 6 });
    const b = await interpretarConIa("cuestas de 200 metros al 6% para hacer 8");
    expect(b?.serie?.pendiente).toEqual({ min: 5, max: 7 });
  });

  it("la zona y el terreno dichos sí pasan", async () => {
    red.respuesta = JSON.stringify({ ...SIN_NADA, repeticiones: 6, metrosPorRepeticion: 1000, zona: "z4", terreno: "llano" });
    const b = await interpretarConIa("quiero hacer 6x1000 a umbral en llano");
    expect(b?.serie).toMatchObject({ zona: "Z4", pendiente: { min: -2, max: 2 } });
  });

  it("lo que se manda: Sonnet 5.5, esfuerzo low, salida estructurada nativa, fallbacks; sin temperature ni tool_choice", async () => {
    red.respuesta = JSON.stringify({ ...SIN_NADA, distanciaTotalMetros: 20_000 });
    await interpretarConIa("una tirada de veinte kilómetros");
    expect(red.cuerpos).toHaveLength(1);
    const c = red.cuerpos[0]!;
    expect(c.model).toBe("claude-sonnet-5-5");
    expect(c.output_config).toMatchObject({ effort: "low", format: { type: "json_schema" } });
    expect(c.fallbacks).toBe("default");
    expect(c.thinking).toMatchObject({ type: "adaptive" });
    expect(c).not.toHaveProperty("temperature");
    expect(c).not.toHaveProperty("top_p");
    expect(c).not.toHaveProperty("tool_choice");
    expect(c).not.toHaveProperty("tools");
    expect(c.max_tokens).toBe(2_000);
    expect(JSON.stringify(c.messages)).toContain("una tirada de veinte kilómetros");
    expect(red.cabeceras[0]!["anthropic-beta"]).toContain("server-side-fallback-2026-07-01");
  });

  it("la frase va recortada a 300 caracteres", async () => {
    red.respuesta = JSON.stringify({ ...SIN_NADA, entendida: false });
    await interpretarConIa("x".repeat(500));
    expect(JSON.stringify(red.cuerpos[0]!.messages)).toContain("x".repeat(300));
    expect(JSON.stringify(red.cuerpos[0]!.messages)).not.toContain("x".repeat(301));
  });

  it("si Claude no la entiende, null", async () => {
    red.respuesta = JSON.stringify({ ...SIN_NADA, entendida: false });
    expect(await interpretarConIa("algo raro")).toBeNull();
  });

  it("si la API falla (400), null y el buscador sigue", async () => {
    red.status = 400;
    expect(await interpretarConIa("ocho de tres minutos")).toBeNull();
  });
});
