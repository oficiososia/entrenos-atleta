import "server-only";

import { openai } from "@ai-sdk/openai";

/**
 * El modelo de IA de cada tarea de la app del atleta, en UN sitio.
 *
 * Regla del dueño (26-oct-2026): la mejor IA por calidad/precio en cada caso,
 * del proveedor que sea, comparando modelos de la misma gama y no por marca.
 * Hoy todo va a OpenAI con la misma `OPENAI_API_KEY` que la app del entrenador
 * (`entrenos-online/lib/ai/model-config.ts`): sin cuenta ni crédito aparte.
 * Cambiar el modelo de una tarea es cambiar una línea de aquí; otro proveedor,
 * instalar su `@ai-sdk/…` y apuntar aquí.
 */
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
   * La prosa del informe «Preparar carrera» (`lib/preparacion-carrera/prosa.ts`):
   * un párrafo corto por sección, con marcadores `{{…}}` en vez de cifras y un
   * validador que rechaza lo que no cumpla (cae al texto por reglas). Es
   * redacción acotada, no razonamiento: la gama pequeña basta, y Luna es la
   * que ya se paga aquí. gpt-5-nano es más barato por token ($0,05/$0,40) y
   * NO se ha medido para esta tarea (sin llamadas en vivo: orden del dueño);
   * cambiarlo es esta línea y la de `race_report_prose` del cron de D-7 de la
   * app del entrenador. Una llamada por informe y otra en la D-7.
   */
  prosaInformeCarrera: openai("gpt-6-luna"),
  /**
   * «Pregúntale a tu carrera» (`lib/preparacion-carrera/chat-ia.ts`): una
   * pregunta corta, 1-3 llamadas a herramientas de lista blanca y una o tres
   * frases. Es elegir la herramienta y copiar sus textos (un validador tira
   * cualquier cifra que no salga de ellas), no razonamiento: la misma gama y
   * el mismo modelo que la prosa del informe, con el atleta esperando
   * (la latencia de Luna manda, como en «Dónde entrenar»). `store: false`.
   * Como mucho 20 preguntas por atleta en 24 h (tope en la base).
   */
  chatCarrera: openai("gpt-6-luna"),
};

/**
 * PRECIO por millón de tokens de los modelos de arriba, en USD, para apuntar
 * el coste de cada informe (`informes_carrera.coste_usd`). La tabla completa
 * del proyecto es la de la app del entrenador (`entrenos-online/lib/ai/pricing.ts`,
 * entrada `openai/gpt-6-luna`): si cambia allí, cambia aquí.
 */
export const PRECIO_POR_MILLON: Record<string, { entrada: number; salida: number; cache: number }> = {
  "openai/gpt-6-luna": { entrada: 0.1, salida: 0.5, cache: 0.01 },
};

/** Coste en USD de una llamada; null si el modelo no está en la tabla («no se sabe» no es «costó 0»). */
export function costeDeLlamada(modelo: string, entrada: number, salida: number, cache = 0): number | null {
  const p = PRECIO_POR_MILLON[modelo];
  if (!p) return null;
  const sinCache = Math.max(0, entrada - cache);
  return Math.round(((sinCache * p.entrada + cache * p.cache + salida * p.salida) / 1_000_000) * 1e6) / 1e6;
}
