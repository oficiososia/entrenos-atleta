import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";

import { costeDeLlamada } from "@/lib/ai/modelos";

import MUESTRAS from "./carreras-de-muestra.json";
import { generarInforme, type RpcDelGenerador } from "./generar";
import { cifrasDelInforme, marcadoresDelPlan } from "./informe";
import { entradaDelCatalogoDeFila, entradasParaLaIA } from "./modelo";
import { cifrasParaLaIA, peticionDeLaProsa } from "./prosa";
import { costeDeLaProsa, redactorDeNexo } from "./redactar-con-ia";

/**
 * El redactor de Nexo con un MODELO DE MENTIRA (`MockLanguageModelV4`): sin
 * llamadas en vivo (orden del dueño). Lo que contesta es una respuesta
 * realista de un modelo pequeño: siete párrafos cortos con marcadores.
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

function modeloQueDice(texto: string, entrada = 5200, salida = 480) {
  return new MockLanguageModelV4({
    provider: "openai",
    modelId: "gpt-6-luna",
    doGenerate: async () => ({
      content: [{ type: "text", text: texto }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: entrada, noCache: entrada, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: salida, text: salida, reasoning: 0 },
      },
      warnings: [],
    }),
  });
}

const carrera = entradaDelCatalogoDeFila({ id: "c1", lat: 37.39, lon: -5.99, ...(MUESTRAS as Array<Record<string, unknown>>)[0]! });
const respuestas = { objetivo: "mejorar", marca_distancia: "media", marca_s: 6300, hidratos_entreno_g_h: "30_a_60" } as const;

describe("redactorDeNexo (modelo de mentira)", () => {
  it("devuelve la prosa estructurada, el uso y manda `store: false`", async () => {
    const modelo = modeloQueDice(JSON.stringify(PROSA_REALISTA));
    const r = await redactorDeNexo({ modelo })!({ sistema: "s", prompt: "p" });
    expect(r.prosa?.resumen).toContain("{{hidratos}}");
    expect(r.uso).toEqual({ modelo: "openai/gpt-6-luna", entrada: 5200, salida: 480, cache: 0 });
    expect(modelo.doGenerateCalls[0]!.providerOptions).toMatchObject({ openai: { store: false } });
  });

  it("una sección que escribe un número en letras cae a las reglas", async () => {
    const r = await generarInforme(
      { informeId: "i1", version: 1, carrera, respuestas, adulto: true, hoy: "2027-01-10", prevision: null, regeneracion: false },
      {
        cliente: { rpc: async () => ({ data: 1, error: null }) },
        secreto: "s".repeat(24),
        redactor: redactorDeNexo({ modelo: modeloQueDice(JSON.stringify({ ...PROSA_REALISTA, tiempo: "Se rehace siete días antes." })) }),
        coste: costeDeLaProsa,
      },
    );
    expect(r).toMatchObject({ ok: true, conIa: true, seccionesDeReglas: 1 });
  });

  it("si el modelo devuelve algo ilegible, `prosa: null` (y el informe va por reglas)", async () => {
    const r = await redactorDeNexo({ modelo: modeloQueDice("esto no es JSON") })!({ sistema: "s", prompt: "p" });
    expect(r.prosa).toBeNull();
  });

  it("sin clave de OpenAI y sin modelo inyectado, no hay redactor", () => {
    const antes = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    expect(redactorDeNexo()).toBeNull();
    if (antes !== undefined) process.env.OPENAI_API_KEY = antes;
  });

  it("coste: 0,10 $ por M de entrada y 0,50 $ por M de salida", () => {
    expect(costeDeLlamada("openai/gpt-6-luna", 1_000_000, 0)).toBe(0.1);
    expect(costeDeLaProsa({ modelo: "openai/gpt-6-luna", entrada: 5200, salida: 480, cache: 0 })).toBe(0.00076);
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
      { cliente, secreto: "s".repeat(24), redactor: redactorDeNexo({ modelo: modeloQueDice(JSON.stringify(PROSA_REALISTA)) }), coste: costeDeLaProsa },
    );
    expect(r).toMatchObject({ ok: true, conIa: true, seccionesDeReglas: 0, costeUsd: 0.00076 });
    const contenido = llamadas[0]!.p_contenido as { secciones: Array<{ clave: string; texto: string; origen: string }>; coste_usd: number };
    expect(contenido.secciones.find((s) => s.clave === "nutricion")!.texto).toBe("Toma 30–60 g/h desde el principio, en tomas pequeñas, y bebe según la sed.");
    expect(contenido.coste_usd).toBe(0.00076);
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
