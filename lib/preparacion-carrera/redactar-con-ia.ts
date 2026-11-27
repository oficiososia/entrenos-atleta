import "server-only";

import { generateText, Output, type LanguageModel } from "ai";

import { costeDeLlamada, MODELO_POR_TAREA } from "@/lib/ai/modelos";

import { ESQUEMA_DE_LA_PROSA, type Redactor, type UsoDeLaIa } from "./prosa";

/**
 * EL REDACTOR DE NEXO para la prosa del informe «Preparar carrera»
 * (`prosa.ts`): una llamada con el modelo de `lib/ai/modelos.ts`
 * (`prosaInformeCarrera`), salida estructurada por sección, `store: false`
 * (CHECKLIST H-08) y razonamiento bajo. Nunca lanza: si falla, `prosa: null`
 * y el informe va entero con el texto de las reglas.
 *
 * EL GASTO: Nexo no tiene `ai_usage` propio y la de la app del entrenador
 * solo admite filas del usuario con sesión (RLS `user_id = auth.uid()`): una
 * fila del atleta no la vería nadie en /usage. Así que el coste de cada
 * informe se apunta EN EL INFORME (`informes_carrera.modelo` y `coste_usd`,
 * por `generar.ts`) y en una línea de registro con los tokens
 * (`preparar_carrera.informe`), sin texto (G-01).
 *
 * Sin `OPENAI_API_KEY` no hay redactor (`null`): el informe sale por reglas.
 * Lo llaman la acción del atleta y la confirmación de la página pública.
 */

export const NOMBRE_DEL_MODELO = "openai/gpt-6-luna";

export function redactorDeNexo(opts: { modelo?: LanguageModel; nombre?: string; tiempoMs?: number } = {}): Redactor | null {
  if (!opts.modelo && !process.env.OPENAI_API_KEY) return null;
  const modelo = opts.modelo ?? MODELO_POR_TAREA.prosaInformeCarrera;
  const nombre = opts.nombre ?? NOMBRE_DEL_MODELO;
  return async ({ sistema, prompt }) => {
    try {
      const r = await generateText({
        model: modelo,
        system: sistema,
        prompt,
        output: Output.object({ schema: ESQUEMA_DE_LA_PROSA }),
        reasoning: "low",
        maxOutputTokens: 3_000,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(opts.tiempoMs ?? 45_000),
        providerOptions: { openai: { store: false } },
      });
      const uso: UsoDeLaIa = {
        modelo: nombre,
        entrada: r.usage.inputTokens ?? 0,
        salida: r.usage.outputTokens ?? 0,
        cache: r.usage.inputTokenDetails?.cacheReadTokens ?? 0,
      };
      return { prosa: r.output ?? null, uso };
    } catch (e) {
      console.warn("[preparacion.prosa] la IA no pudo redactar:", e instanceof Error ? e.name : "error");
      return { prosa: null, uso: null };
    }
  };
}

export const costeDeLaProsa = (uso: UsoDeLaIa): number | null => costeDeLlamada(uso.modelo, uso.entrada, uso.salida, uso.cache);
