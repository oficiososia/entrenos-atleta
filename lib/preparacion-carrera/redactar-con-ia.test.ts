import { describe, expect, it, vi } from "vitest";

import { claudeDeMentira, pensamientoDeMentira, textoDeMentira } from "@/lib/ai/claude-de-mentira";
import { costeDeLlamada } from "@/lib/ai/modelos";

import MUESTRAS from "./carreras-de-muestra.json";
import { generarInforme, type RpcDelGenerador } from "./generar";
import { cifrasDelInforme, marcadoresDelPlan } from "./informe";
import { entradaDelCatalogoDeFila, entradasParaLaIA } from "./modelo";
import { cifrasParaLaIA, peticionDeLaProsa } from "./prosa";
import { costeDeLaProsa, redactorDeNexo } from "./redactar-con-ia";

/**
 * El redactor de Nexo con un CLIENTE DE CLAUDE DE MENTIRA (el SDK oficial con
 * un `fetch` falso, `lib/ai/claude-de-mentira.ts`): sin llamadas en vivo
 * (orden del dueño). Lo que contesta es una respuesta realista: siete
 * párrafos cortos con marcadores.
 */

const PROSA_REALISTA = {
  resumen: "Prepara la carrera con {{hidratos}} ensayados y un ritmo entre {{ritmo}}: la primera mitad, sin pasarte.",
  prueba: "Recorrido urbano y llano por la ciudad; manda el reglamento de la organización, revísalo antes de la salida.",
  avituallamientos: "Hay puestos con agua e isotónica a lo largo de todo el recorrido y con geles en la segunda mitad.",
  nutricion: "Toma {{hidratos}} desde el principio, en tomas pequeñas, y bebe según la sed.",
  dias_previos: "Empieza a entrenar el estómago desde {{dia_intestino}} y afina {{dias_afinamiento}} antes, bajando el volumen sin tocar la intensidad.",
  gestion: "Sal por el lado lento del rango y reparte parejo: en maratón, la segunda mitad suele costar más de lo previsto.",
  tiempo: "Es lo típico del mes en la sede; el informe se rehace con la previsión {{dia_prevision}}.",
};

function claudeQueDice(texto: string, entrada = 5200, salida = 480, stop_reason: "end_turn" | "refusal" | "max_tokens" = "end_turn") {
  return claudeDeMentira([{ content: [pensamientoDeMentira(), textoDeMentira(texto)], stop_reason, usage: { input_tokens: entrada, output_tokens: salida } }]);
}

const carrera = entradaDelCatalogoDeFila({ id: "c1", lat: 37.39, lon: -5.99, ...(MUESTRAS as Array<Record<string, unknown>>)[0]! });
const respuestas = { objetivo: "mejorar", marca_distancia: "media", marca_s: 6300, hidratos_entreno_g_h: "30_a_60" } as const;

describe("redactorDeNexo (cliente de mentira)", () => {
  it("devuelve la prosa estructurada y el uso, y manda lo que toca a Claude", async () => {
    const { cliente, peticiones } = claudeQueDice(JSON.stringify(PROSA_REALISTA));
    const r = await redactorDeNexo({ cliente })!({ sistema: "s", prompt: "p" });
    expect(r.prosa?.resumen).toContain("{{hidratos}}");
    expect(r.uso).toEqual({ modelo: "anthropic/claude-opus-5-5", entrada: 5200, salida: 480, cache: 0 });
    const p = peticiones[0]!;
    expect(p).toMatchObject({
      model: "claude-opus-5-5",
      system: "s",
      messages: [{ role: "user", content: "p" }],
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: { type: "json_schema" } },
    });
    // Ni `temperature` ni `top_p` (400 en estos modelos), ni `store` (no existe en Anthropic).
    expect(p).not.toHaveProperty("temperature");
    expect(p).not.toHaveProperty("top_p");
    expect(p).not.toHaveProperty("store");
    const esquema = (p.output_config as { format: { schema: { properties: object; additionalProperties: boolean } } }).format.schema;
    expect(Object.keys(esquema.properties).sort()).toEqual(Object.keys(PROSA_REALISTA).sort());
    expect(esquema.additionalProperties).toBe(false);
  });

  it("el modelo se cambia en un solo sitio (y se apunta el que contestó)", async () => {
    const { cliente, peticiones } = claudeDeMentira([
      { content: [textoDeMentira(JSON.stringify(PROSA_REALISTA))], stop_reason: "end_turn", model: "claude-haiku-5-5", usage: { input_tokens: 1000, output_tokens: 100 } },
    ]);
    const r = await redactorDeNexo({ cliente, modelo: "claude-haiku-5-5" })!({ sistema: "s", prompt: "p" });
    expect(peticiones[0]!.model).toBe("claude-haiku-5-5");
    expect(r.uso?.modelo).toBe("anthropic/claude-haiku-5-5");
  });

  it("un rechazo o un corte por tokens: `prosa: null`, pero el uso (que se pagó) se apunta", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const motivo of ["refusal", "max_tokens"] as const) {
      const { cliente } = claudeQueDice(JSON.stringify(PROSA_REALISTA), 5200, 480, motivo);
      const r = await redactorDeNexo({ cliente })!({ sistema: "s", prompt: "p" });
      expect(r.prosa).toBeNull();
      expect(r.uso).toMatchObject({ modelo: "anthropic/claude-opus-5-5", salida: 480 });
    }
    expect(JSON.stringify(aviso.mock.calls)).toMatch(/refusal.*max_tokens/);
    aviso.mockRestore();
  });

  it("un error de la API (clase tipada del SDK): `prosa: null`, `uso: null` y el motivo sin texto", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cliente } = claudeDeMentira([{ estado: 401, tipo: "authentication_error" }]);
    expect(await redactorDeNexo({ cliente })!({ sistema: "s", prompt: "p" })).toEqual({ prosa: null, uso: null });
    expect(aviso.mock.calls[0]![1]).toBe("401 clave no válida");
    aviso.mockRestore();
  });

  it("una sección que escribe un número en letras cae a las reglas", async () => {
    const r = await generarInforme(
      { informeId: "i1", version: 1, carrera, respuestas, adulto: true, hoy: "2027-01-10", prevision: null, regeneracion: false },
      {
        cliente: { rpc: async () => ({ data: 1, error: null }) },
        secreto: "s".repeat(24),
        redactor: redactorDeNexo({ cliente: claudeQueDice(JSON.stringify({ ...PROSA_REALISTA, tiempo: "Se rehace siete días antes." })).cliente }),
        coste: costeDeLaProsa,
      },
    );
    expect(r).toMatchObject({ ok: true, conIa: true, seccionesDeReglas: 1 });
  });

  it("si el modelo devuelve algo ilegible, `prosa: null` (y el informe va por reglas)", async () => {
    const r = await redactorDeNexo({ cliente: claudeQueDice("esto no es JSON").cliente })!({ sistema: "s", prompt: "p" });
    expect(r.prosa).toBeNull();
  });

  it("sin `ANTHROPIC_API_KEY` y sin cliente inyectado, no hay redactor (el informe va por reglas)", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(redactorDeNexo()).toBeNull();
    vi.unstubAllEnvs();
  });

  it("coste de Claude: Opus 5.5 4 $ / 20 $, Sonnet 5.5 2 $ / 10 $, Haiku 5.5 0,10 $ / 0,50 $ por M", () => {
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 1_000_000, 1_000_000)).toBe(24);
    expect(costeDeLlamada("anthropic/claude-sonnet-5-5", 1_000_000, 1_000_000)).toBe(12);
    expect(costeDeLlamada("anthropic/claude-haiku-5-5", 1_000_000, 1_000_000)).toBe(0.6);
    expect(costeDeLaProsa({ modelo: "anthropic/claude-opus-5-5", entrada: 5200, salida: 480, cache: 0 })).toBe(0.0304);
    expect(costeDeLlamada("openai/gpt-6-luna", 1_000_000, 0)).toBe(0.1);
    expect(costeDeLlamada("otro", 1, 1)).toBeNull();
  });

  it("de punta a punta: el informe sale con la prosa de la IA y su coste apuntado", async () => {
    const llamadas: Array<Record<string, unknown>> = [];
    const cliente: RpcDelGenerador = {
      rpc: async (_fn, args) => {
        llamadas.push(args ?? {});
        return { data: 1, error: null };
      },
    };
    const r = await generarInforme(
      { informeId: "i1", version: 1, carrera, respuestas, adulto: true, hoy: "2027-01-10", prevision: null, regeneracion: false },
      { cliente, secreto: "s".repeat(24), redactor: redactorDeNexo({ cliente: claudeQueDice(JSON.stringify(PROSA_REALISTA)).cliente }), coste: costeDeLaProsa },
    );
    expect(r).toMatchObject({ ok: true, conIa: true, seccionesDeReglas: 0, costeUsd: 0.0304 });
    const contenido = llamadas[0]!.p_contenido as { secciones: Array<{ clave: string; texto: string; origen: string }>; coste_usd: number };
    expect(contenido.secciones.find((s) => s.clave === "nutricion")!.texto).toBe("Toma 30–60 g/h desde el principio, en tomas pequeñas, y bebe según la sed.");
    expect(contenido.coste_usd).toBe(0.0304);
  });

  it("el tamaño de la petición real (para estimar el coste por informe)", () => {
    const { cifras, plan, clima } = cifrasDelInforme({ carrera, respuestas, prevision: null, adulto: true, hoy: "2027-01-10" });
    const p = peticionDeLaProsa(entradasParaLaIA(carrera, respuestas, cifrasParaLaIA(cifras), clima), marcadoresDelPlan(plan, carrera));
    const caracteres = p.sistema.length + p.prompt.length;
    // ~4 caracteres por token (JSON y castellano): entre 1.500 y 9.000 tokens de entrada.
    expect(caracteres / 4).toBeGreaterThan(1_500);
    expect(caracteres / 4).toBeLessThan(9_000);
  });
});
