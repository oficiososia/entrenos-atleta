// @vitest-environment node
import { describe, expect, it } from "vitest";

import { middlewareDeClaude, opcionesPorDefecto, type AjustesDeClaude } from "@/lib/ai/ajustes-de-claude";

type Mw = ReturnType<typeof middlewareDeClaude>;
type Params = Parameters<NonNullable<Mw["transformParams"]>>[0]["params"];

/** Pasa unos params por el middleware, sin red. */
async function transformar(a: AjustesDeClaude, params: Partial<Params>) {
  const mw = middlewareDeClaude(a);
  const base: Params = { prompt: [], ...params } as Params;
  return mw.transformParams!({ params: base, type: "generate", model: {} as never });
}

const SISTEMA = { role: "system" as const, content: "Traduces frases a JSON." };
const USUARIO = { role: "user" as const, content: [{ type: "text" as const, text: "ocho de tres minutos" }] };

describe("opcionesPorDefecto", () => {
  it("Sonnet 5.5: esfuerzo, fallbacks del servidor y pensamiento preservado que tira el bloque", () => {
    expect(opcionesPorDefecto({ modelId: "claude-sonnet-5-5", esfuerzo: "low" })).toEqual({
      effort: "low",
      fallbacks: "default",
      thinking: { type: "adaptive", blockBinding: { prefixMismatchBehavior: "drop_block" } },
    });
  });

  it("Opus 5.5: lo mismo que Sonnet", () => {
    expect(opcionesPorDefecto({ modelId: "claude-opus-5-5", esfuerzo: "medium" })).toMatchObject({
      effort: "medium",
      fallbacks: "default",
    });
  });

  it("Haiku 5.5: solo el esfuerzo (no tiene fallback de servidor)", () => {
    expect(opcionesPorDefecto({ modelId: "claude-haiku-5-5", esfuerzo: "low" })).toEqual({ effort: "low" });
  });
});

describe("middlewareDeClaude", () => {
  it("pone las opciones de la tarea en `providerOptions.anthropic` y no toca el prompt sin caché", async () => {
    const r = await transformar({ modelId: "claude-sonnet-5-5", esfuerzo: "low" }, { prompt: [SISTEMA, USUARIO] });
    expect(r.providerOptions?.anthropic).toEqual(opcionesPorDefecto({ modelId: "claude-sonnet-5-5", esfuerzo: "low" }));
    expect(r.prompt).toEqual([SISTEMA, USUARIO]);
  });

  it("el esfuerzo de quien llama gana al de la tarea; el resto se conserva", async () => {
    const r = await transformar(
      { modelId: "claude-sonnet-5-5", esfuerzo: "low" },
      { prompt: [SISTEMA, USUARIO], providerOptions: { anthropic: { effort: "high" } } },
    );
    expect(r.providerOptions?.anthropic).toMatchObject({ effort: "high", fallbacks: "default" });
  });

  it("el `thinking` de quien llama se mezcla con el de la tarea, no lo pisa", async () => {
    const r = await transformar(
      { modelId: "claude-sonnet-5-5", esfuerzo: "low" },
      { prompt: [USUARIO], providerOptions: { anthropic: { thinking: { type: "adaptive", display: "summarized" } } } },
    );
    expect(r.providerOptions?.anthropic?.thinking).toEqual({
      type: "adaptive",
      display: "summarized",
      blockBinding: { prefixMismatchBehavior: "drop_block" },
    });
  });

  it("conserva las opciones de otros proveedores", async () => {
    const r = await transformar(
      { modelId: "claude-haiku-5-5", esfuerzo: "low" },
      { prompt: [USUARIO], providerOptions: { otro: { x: 1 } } },
    );
    expect(r.providerOptions).toEqual({ otro: { x: 1 }, anthropic: { effort: "low" } });
  });

  it("con `cachearSistema`, marca SOLO el último mensaje de sistema", async () => {
    const otroSistema = { role: "system" as const, content: "Segundo sistema." };
    const r = await transformar(
      { modelId: "claude-sonnet-5-5", esfuerzo: "low", cachearSistema: true },
      { prompt: [SISTEMA, otroSistema, USUARIO] },
    );
    expect(r.prompt[0]).toEqual(SISTEMA);
    expect(r.prompt[1]).toEqual({ ...otroSistema, providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } });
    expect(r.prompt[2]).toEqual(USUARIO);
  });

  it("con `cachearSistema` y sin sistema, no inventa uno", async () => {
    const r = await transformar({ modelId: "claude-sonnet-5-5", esfuerzo: "low", cachearSistema: true }, { prompt: [USUARIO] });
    expect(r.prompt).toEqual([USUARIO]);
  });
});
