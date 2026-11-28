import "server-only";

import { openai } from "@ai-sdk/openai";

/**
 * El modelo de IA de cada tarea de la app del atleta, en UN sitio.
 *
 * Regla del dueño (26-oct-2026): la mejor IA por calidad/precio en cada caso,
 * del proveedor que sea, comparando modelos de la misma gama y no por marca.
 * Dos proveedores:
 *   · OpenAI, con el AI SDK y la misma `OPENAI_API_KEY` que la app del
 *     entrenador: «Dónde entrenar»;
 *   · Claude, con el SDK OFICIAL `@anthropic-ai/sdk` (`lib/ai/claude.ts`,
 *     `ANTHROPIC_API_KEY`): «Preparar carrera» (la prosa del informe y el
 *     chat). Decisión del dueño del 28-nov-2026: la prueba del sistema va con
 *     Claude, no con OpenAI.
 * Cambiar el modelo de una tarea es cambiar una línea de aquí.
 */

/** Los modelos de Claude que esta app sabe pagar (`PRECIO_POR_MILLON`, abajo). */
export type ModeloDeClaude = "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-haiku-5-5";

/**
 * EL MODELO DE «PREPARAR CARRERA» (prosa del informe y chat): cambiarlo es
 * ESTA línea. `claude-opus-5-5` es el de partida (el dueño no ha pedido
 * otro); `claude-sonnet-5-5` o `claude-haiku-5-5` son el paso a más barato
 * si el dueño lo decide (los tres aceptan lo que se les manda: pensamiento
 * adaptativo, `effort`, salida estructurada y herramientas `strict`). La D-7
 * de la app del entrenador tiene su línea en
 * `entrenos-online/lib/ai/model-config.ts` (`race_report_prose`): si cambia
 * aquí, que cambie allí, para que la D-7 suene igual que el original.
 */
const CLAUDE_DE_PREPARAR_CARRERA: ModeloDeClaude = "claude-opus-5-5";

export const MODELO_POR_TAREA = {
  /**
   * Buscador libre de «Dónde entrenar»: una frase corta a un JSON pequeño,
   * solo cuando las reglas no la entienden, con el atleta esperando. GPT-6
   * Luna frente a Claude Haiku 5.5, misma gama y mismo precio (0,10 $ / 0,50 $
   * por millón de tokens): Haiku gana en tareas largas de agente, pero aquí
   * mandan la latencia y los tokens por llamada, y Luna gasta ~3× menos tokens
   * por tarea y respondió en 2,9 s de mediana frente a 6,8 s en una prueba
   * independiente de 160 respuestas. Lo llama `lib/rutas/interpretar-con-ia.ts`.
   */
  busquedaDondeEntrenar: openai("gpt-6-luna"),
  /**
   * La prosa del informe «Preparar carrera» (`lib/preparacion-carrera/prosa.ts`,
   * llamada en `redactar-con-ia.ts`): un párrafo corto por sección, con
   * marcadores `{{…}}` en vez de cifras y un validador que rechaza lo que no
   * cumpla (cae al texto por reglas). Una llamada por informe y otra en la D-7.
   */
  prosaInformeCarrera: CLAUDE_DE_PREPARAR_CARRERA,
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
 * el coste de cada informe (`informes_carrera.coste_usd`) y de cada pregunta
 * del chat (`ai_usage`). La clave es `proveedor/modelo` tal como se apunta: en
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
  "openai/gpt-6-luna": { entrada: 0.1, salida: 0.5, cache: 0.01 },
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
