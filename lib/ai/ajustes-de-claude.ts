// ESPEJO de entrenos-online/lib/ai/ajustes-de-claude.ts — adaptado: Nexo va con el AI SDK 7 (`@ai-sdk/anthropic` 4.x), que ya manda la salida estructurada de Opus/Sonnet 5.5 por `output_config.format` siempre (sin la herramienta `json` del 3.x, así que sin su aviso), y no tiene chat con bucle de herramientas por el AI SDK (sin caché de conversación). Las opciones por defecto (`opcionesPorDefecto`) son las mismas: si cambian allí, cambian aquí.
/**
 * AJUSTES DE CLAUDE POR TAREA (migración OpenAI → Claude, 14-dic-2026).
 *
 * Un middleware del AI SDK (`wrapLanguageModel`) que `lib/ai/modelos.ts` pone
 * alrededor de cada modelo de Claude que va por el AI SDK, para que quien
 * llama siga usando `generateText` con `MODELO_POR_TAREA.<tarea>` sin saber
 * nada de Anthropic. Mete, POR DEBAJO de lo que mande quien llama (si pasa
 * `providerOptions.anthropic.effort`, gana el suyo):
 *
 *   · `effort`: el de la tarea. En Opus y Sonnet 5.5 el pensamiento no se
 *     apaga y el esfuerzo es el mando de latencia y coste; el defecto de la API
 *     es `medium` en Opus/Haiku y `high` en Sonnet, así que va SIEMPRE explícito.
 *   · `fallbacks: "default"` en Opus 5.5 y Sonnet 5.5: si el clasificador de
 *     seguridad rechaza (`stop_reason: "refusal"`), la API reintenta del lado
 *     del servidor en el modelo que recomienda Anthropic para esa categoría
 *     (la beta la añade el proveedor). Haiku 5.5 NO tiene fallback de servidor.
 *   · `thinking.blockBinding.prefixMismatchBehavior: "drop_block"` en Opus y
 *     Sonnet 5.5 («pensamiento preservado»): si el historial cambia entre
 *     turnos, la API tira el bloque de pensamiento en vez de PODER dar 400.
 *     En una llamada suelta no cambia nada; va igual que en el entrenador.
 *   · Caché de prompt en el sistema (`cachearSistema`): marca el ÚLTIMO
 *     mensaje de sistema con `cacheControl`. Solo donde el mismo sistema se
 *     repite y pasa del mínimo cacheable; hoy ninguna tarea de Nexo lo pide.
 *
 * Sin `temperature`/`top_p`: dan 400 en estos modelos (el proveedor los quita
 * con un aviso; aquí nadie los manda). Ni `tool_choice` forzado (400 en Opus y
 * Sonnet 5.5): el `Output.object` del AI SDK va por `output_config.format`.
 * Puro: sin red. Lo llama `lib/ai/modelos.ts`; test en `ajustes-de-claude.test.ts`.
 */

import type { AnthropicLanguageModelOptions } from "@ai-sdk/anthropic";
import type { JSONValue, LanguageModelMiddleware } from "ai";

/** Los niveles de esfuerzo de los modelos de Claude 5.5. */
export type EsfuerzoClaude = "low" | "medium" | "high" | "xhigh" | "max";

/** Los modelos de Claude que la app sabe pagar (`PRECIO_POR_MILLON` de `lib/ai/modelos.ts`). */
export type ClaudeModelId = "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-haiku-5-5";

export interface AjustesDeClaude {
  modelId: ClaudeModelId;
  esfuerzo: EsfuerzoClaude;
  /** Marcar el sistema para la caché de prompt. */
  cachearSistema?: boolean;
}

type Params = Parameters<NonNullable<LanguageModelMiddleware["transformParams"]>>[0]["params"];
type Prompt = Params["prompt"];

const CACHE_5_MIN = { type: "ephemeral" } as const;

/** Opus y Sonnet 5.5 rechazan `tool_choice` forzado y tienen pensamiento preservado y fallback de servidor. */
export function esOpusOSonnet(modelId: ClaudeModelId): boolean {
  return modelId === "claude-opus-5-5" || modelId === "claude-sonnet-5-5";
}

/** Las opciones de Anthropic que la tarea pone por defecto (quien llama manda sobre ellas). */
export function opcionesPorDefecto(a: AjustesDeClaude): AnthropicLanguageModelOptions {
  return {
    effort: a.esfuerzo,
    ...(esOpusOSonnet(a.modelId)
      ? {
          fallbacks: "default" as const,
          thinking: { type: "adaptive" as const, blockBinding: { prefixMismatchBehavior: "drop_block" as const } },
        }
      : {}),
  };
}

/** Copia del prompt con el último mensaje de sistema marcado para caché. */
function cachearElSistema(prompt: Prompt): Prompt {
  let ultimoSistema = -1;
  for (let i = 0; i < prompt.length && prompt[i]!.role === "system"; i++) ultimoSistema = i;
  if (ultimoSistema === -1) return prompt;
  return prompt.map((m, i) => {
    if (i !== ultimoSistema || m.role !== "system") return m;
    const anthropic = { ...(m.providerOptions?.anthropic ?? {}), cacheControl: CACHE_5_MIN };
    return { ...m, providerOptions: { ...m.providerOptions, anthropic } };
  });
}

/** El middleware de una tarea: opciones por defecto + caché del sistema. */
export function middlewareDeClaude(a: AjustesDeClaude): LanguageModelMiddleware {
  return {
    transformParams: async ({ params }) => {
      const deQuienLlama = (params.providerOptions?.anthropic ?? {}) as Record<string, unknown>;
      const porDefecto = opcionesPorDefecto(a) as Record<string, unknown>;
      // El `thinking` de quien llama se mezcla con el de la tarea (no lo pisa entero).
      const thinking =
        porDefecto.thinking || deQuienLlama.thinking
          ? { ...(porDefecto.thinking as object | undefined), ...(deQuienLlama.thinking as object | undefined) }
          : undefined;
      const anthropic = { ...porDefecto, ...deQuienLlama, ...(thinking ? { thinking } : {}) };
      return {
        ...params,
        prompt: a.cachearSistema ? cachearElSistema(params.prompt) : params.prompt,
        providerOptions: { ...params.providerOptions, anthropic: anthropic as Record<string, JSONValue> },
      };
    },
  };
}
