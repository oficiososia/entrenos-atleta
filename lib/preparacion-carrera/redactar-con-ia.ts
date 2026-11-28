import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

import { clienteDeClaude, nombreDeClaude, porQueFallo, tokensDeClaude } from "@/lib/ai/claude";
import { costeDeLlamada, MODELO_POR_TAREA, type ModeloDeClaude } from "@/lib/ai/modelos";

import { ESQUEMA_DE_LA_PROSA, type Redactor, type UsoDeLaIa } from "./prosa";

/**
 * EL REDACTOR DE NEXO para la prosa del informe «Preparar carrera»
 * (`prosa.ts`): UNA llamada a Claude con el SDK oficial (`lib/ai/claude.ts`)
 * y el modelo de `lib/ai/modelos.ts` (`prosaInformeCarrera`), con SALIDA
 * ESTRUCTURADA (`output_config.format` con el esquema zod de `prosa.ts`),
 * pensamiento adaptativo y `effort: "medium"` (redacción acotada: ni el
 * mínimo ni el razonamiento largo). Sin `temperature` ni `top_p`: estos
 * modelos los rechazan (400).
 *
 * Antes de leer el texto se mira `stop_reason`: solo `end_turn` trae la
 * prosa entera; `refusal` o `max_tokens` (o cualquier otro) dejan
 * `prosa: null` CON el uso, que se pagó. Nunca lanza: si falla, `prosa: null`
 * y el informe va entero con el texto de las reglas; el validador de
 * `frases-prohibidas.ts` sigue mirando cada sección (`prosa.ts`).
 *
 * `store: false` (CHECKLIST H-08) no existe en Anthropic: ver `lib/ai/claude.ts`.
 *
 * EL GASTO: Nexo no tiene `ai_usage` propio para esto y la de la app del
 * entrenador solo admite filas del usuario con sesión (RLS `user_id =
 * auth.uid()`): una fila del atleta no la vería nadie en /usage. Así que el
 * coste de cada informe se apunta EN EL INFORME (`informes_carrera.modelo` y
 * `coste_usd`, por `generar.ts`, con el modelo que CONTESTÓ) y en una línea de
 * registro con los tokens (`preparar_carrera.informe`), sin texto (G-01).
 *
 * Sin `ANTHROPIC_API_KEY` no hay redactor (`null`): el informe sale por reglas.
 * Lo llaman la acción del atleta y la confirmación de la página pública.
 */

/** El esquema de la prosa como salida estructurada (el helper del SDK lo pasa a JSON Schema estricto). */
const FORMATO_DE_LA_PROSA = zodOutputFormat(ESQUEMA_DE_LA_PROSA);

/** Tope de la respuesta, pensamiento incluido: holgado a propósito (cortarla es tirarla); se paga lo que se genera. */
const MAX_TOKENS = 16_000;

export function redactorDeNexo(opts: { cliente?: Anthropic; modelo?: ModeloDeClaude; tiempoMs?: number } = {}): Redactor | null {
  const cliente = opts.cliente ?? clienteDeClaude();
  if (!cliente) return null;
  const modelo = opts.modelo ?? MODELO_POR_TAREA.prosaInformeCarrera;
  return async ({ sistema, prompt }) => {
    let r: Anthropic.Message;
    try {
      r = await cliente.messages.create(
        {
          model: modelo,
          max_tokens: MAX_TOKENS,
          system: sistema,
          messages: [{ role: "user", content: prompt }],
          thinking: { type: "adaptive" },
          output_config: { effort: "medium", format: FORMATO_DE_LA_PROSA },
        },
        { signal: AbortSignal.timeout(opts.tiempoMs ?? 60_000), maxRetries: 1 },
      );
    } catch (e) {
      console.warn("[preparacion.prosa] la IA no pudo redactar:", porQueFallo(e));
      return { prosa: null, uso: null };
    }
    const uso: UsoDeLaIa = { modelo: nombreDeClaude(r), ...tokensDeClaude(r.usage) };
    if (r.stop_reason !== "end_turn") {
      console.warn("[preparacion.prosa] la IA no terminó la prosa:", r.stop_reason);
      return { prosa: null, uso };
    }
    return { prosa: prosaDelMensaje(r), uso };
  };
}

/** El JSON del bloque de texto, validado con el esquema; `null` si no lo cumple. */
function prosaDelMensaje(r: Anthropic.Message) {
  const texto = r.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
  if (!texto) return null;
  try {
    const leida = ESQUEMA_DE_LA_PROSA.safeParse(JSON.parse(texto));
    return leida.success ? leida.data : null;
  } catch {
    return null;
  }
}

export const costeDeLaProsa = (uso: UsoDeLaIa): number | null => costeDeLlamada(uso.modelo, uso.entrada, uso.salida, uso.cache);
