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
};
