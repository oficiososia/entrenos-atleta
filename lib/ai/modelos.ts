import "server-only";

import { anthropic } from "@ai-sdk/anthropic";
import { wrapLanguageModel } from "ai";

import { middlewareDeClaude, type AjustesDeClaude, type ClaudeModelId } from "@/lib/ai/ajustes-de-claude";

/**
 * El modelo de IA de cada tarea de la app del atleta, en UN sitio.
 *
 * DESDE EL 14-DIC-2026 TODO VA CON CLAUDE (decisión del dueño, la misma que en
 * la app del entrenador, `entrenos-online/lib/ai/model-config.ts`), con UNA
 * sola clave, `ANTHROPIC_API_KEY`. Modelo por GAMA, sin medir, con el de antes
 * en cada entrada para poder volver. Dos caminos:
 *   · el AI SDK con `@ai-sdk/anthropic` y los ajustes de la tarea
 *     (`claudeConAjustes`, `lib/ai/ajustes-de-claude.ts`): «Dónde entrenar»;
 *   · el SDK OFICIAL `@anthropic-ai/sdk` (`lib/ai/claude.ts`): el chat de
 *     «Preparar carrera» (decisión del dueño del 28-nov-2026). El informe ya no
 *     se redacta aquí: lo prepara el motor de la app del entrenador
 *     (MOTOR-UNICO §6).
 * Cambiar el modelo de una tarea es cambiar una línea de aquí.
 */

/** Los modelos de Claude que esta app sabe pagar (`PRECIO_POR_MILLON`, abajo). */
export type ModeloDeClaude = ClaudeModelId;

/**
 * Un modelo de Claude para el AI SDK, envuelto en los ajustes de su tarea
 * (esfuerzo, `fallbacks`, pensamiento preservado; `lib/ai/ajustes-de-claude.ts`).
 * `proveedor` solo lo cambian los tests (un `createAnthropic` con `fetch` falso).
 */
export function claudeConAjustes(ajustes: AjustesDeClaude, proveedor = anthropic) {
  return wrapLanguageModel({ model: proveedor(ajustes.modelId), middleware: middlewareDeClaude(ajustes) });
}

/**
 * EL MODELO DEL CHAT DE «PREPARAR CARRERA»: cambiarlo es ESTA línea. `claude-opus-5-5` es el de partida (el dueño no ha pedido
 * otro); `claude-sonnet-5-5` o `claude-haiku-5-5` son el paso a más barato
 * si el dueño lo decide (los tres aceptan lo que se les manda: pensamiento
 * adaptativo, `effort` y herramientas `strict`). La prosa del informe tiene
 * su línea en la app del entrenador (`entrenos-online/lib/ai/model-config.ts`,
 * `race_report_prose`).
 */
const CLAUDE_DE_PREPARAR_CARRERA: ModeloDeClaude = "claude-opus-5-5";

export const MODELO_POR_TAREA = {
  /**
   * Buscador libre de «Dónde entrenar»: una frase corta a un JSON pequeño,
   * solo cuando las reglas no la entienden, con el atleta esperando. Lo llama
   * `lib/rutas/interpretar-con-ia.ts`.
   *
   * Antes (26-oct a 14-dic-2026): `openai("gpt-6-luna")` con `reasoning: "low"`,
   * por el AI SDK y `@ai-sdk/openai` (retirado; volver es reinstalarlo y poner
   * esa línea, con `OPENAI_API_KEY` en `interpretar-con-ia.ts`). Se eligió
   * frente a Haiku 5.5 por latencia (2,9 s de mediana frente a 6,8 s en una
   * prueba independiente de 160 respuestas). Ahora Sonnet 5.5 por decisión
   * del dueño (gpt-6-luna era la gama media calidad-precio → Sonnet), SIN
   * MEDIR aquí: Sonnet cuesta 20× la entrada de Luna (2 $ / 10 $ por millón)
   * y su latencia en esta tarea está por ver contra el tope de 15 s.
   * Esfuerzo `low`, el más cercano al `reasoning: "low"` de antes.
   *
   * MEDIDO el 14-dic-2026 (23 frases, respuesta cruda puntuada contra lo
   * esperado, `scripts/humo-claude/buscador-ab.ts`): Sonnet 5.5 `low` 23 de
   * 23, p50 1,5 s, 0,0044 $ por frase; Haiku 5.5 `low` 21 y 20 de 23 en dos
   * pasadas (inventa Z1 en «rodaje … por sitio tranquilo», no entiende
   * «series de 600, seis o siete» ni, una vez, «ir a Navacerrada»), p50
   * 1,2-1,3 s, 0,0002 $. Se queda Sonnet: Haiku baja la calidad de forma
   * apreciable y el ahorro absoluto es mínimo (la IA solo entra cuando fallan
   * las reglas, con tope por atleta y hora). Para probar Haiku:
   *   claudeConAjustes({ modelId: "claude-haiku-5-5", esfuerzo: "low" })
   */
  busquedaDondeEntrenar: claudeConAjustes({ modelId: "claude-sonnet-5-5", esfuerzo: "low" }),
  /**
   * «Pregúntale a tu carrera» (`lib/preparacion-carrera/chat-ia.ts`): una
   * pregunta corta, 1-3 llamadas a herramientas de lista blanca y una o tres
   * frases; un validador tira cualquier cifra que no salga de ellas. Como
   * mucho 20 preguntas por atleta en 24 h (tope en la base).
   */
  chatCarrera: CLAUDE_DE_PREPARAR_CARRERA,
};

/**
 * PRECIO por millón de tokens de los modelos de arriba, en USD, para apuntar
 * el coste de cada pregunta del chat (`ai_usage`). La clave es `proveedor/modelo` tal como se apunta: en
 * Claude, el modelo QUE CONTESTÓ (`message.model`). La tabla completa del
 * proyecto es la de la app del entrenador (`entrenos-online/lib/ai/pricing.ts`):
 * si cambia allí, cambia aquí.
 *
 * Claude (precios de la API de Anthropic, nov-2026): Opus 5.5 4 $ / 20 $,
 * Sonnet 5.5 2 $ / 10 $, Haiku 5.5 0,10 $ / 0,50 $ (este, hasta 100 K tokens
 * de entrada, muy por encima de lo que se manda aquí). La lectura de caché:
 * 0,20 $ en Opus 5.5 y 0,10 $ en Sonnet 5.5 (los de Anthropic); en Haiku 5.5,
 * el 10 % de la entrada por convención (sin cifra publicada a mano). Hoy no se
 * pide caché (`cache_control`), así que la escritura de caché no se modela.
 */
export const PRECIO_POR_MILLON: Record<string, { entrada: number; salida: number; cache: number }> = {
  "anthropic/claude-opus-5-5": { entrada: 4, salida: 20, cache: 0.2 },
  "anthropic/claude-sonnet-5-5": { entrada: 2, salida: 10, cache: 0.1 },
  "anthropic/claude-haiku-5-5": { entrada: 0.1, salida: 0.5, cache: 0.01 },
};

/** Coste en USD de una llamada; null si el modelo no está en la tabla («no se sabe» no es «costó 0»). */
export function costeDeLlamada(modelo: string, entrada: number, salida: number, cache = 0): number | null {
  const p = PRECIO_POR_MILLON[modelo];
  if (!p) return null;
  const sinCache = Math.max(0, entrada - cache);
  return Math.round(((sinCache * p.entrada + cache * p.cache + salida * p.salida) / 1_000_000) * 1e6) / 1e6;
}
