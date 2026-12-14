import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import { MODELO_POR_TAREA } from "@/lib/ai/modelos";

import { CUESTA, LLANO, type Busqueda } from "./interpretar-busqueda";

/**
 * El respaldo del buscador libre: cuando las reglas de
 * `interpretar-busqueda.ts` no entienden la frase, se le pregunta a la IA
 * (decisión del dueño, 26-oct-2026). Solo traduce la frase a la MISMA forma que
 * dan las reglas; no busca nada ni inventa medidas: si la frase no dice una
 * distancia o una serie, `entendida: false`.
 *
 * El modelo sale de `lib/ai/modelos.ts` (Claude Sonnet 5.5 desde el 14-dic,
 * con su esfuerzo en los ajustes de la tarea). Sin `ANTHROPIC_API_KEY`, o si la
 * llamada falla (o Claude la rechaza), se devuelve `null`, igual que si no
 * hubiera entendido: la pantalla lo dice y pide reescribir la frase.
 *
 * Lo llama `app/(app)/donde-entrenar/acciones-busqueda.ts`.
 */

export const Respuesta = z.object({
  entendida: z.boolean(),
  deporte: z.enum(["carrera", "bici", "no-dicho"]),
  repeticiones: z.number().int().nullable(),
  metrosPorRepeticion: z.number().nullable(),
  segundosPorRepeticion: z.number().nullable(),
  zona: z.string().nullable(),
  terreno: z.enum(["llano", "cuesta", "no-dicho"]),
  pendienteMinPct: z.number().nullable(),
  pendienteMaxPct: z.number().nullable(),
  distanciaTotalMetros: z.number().nullable(),
  duracionTotalSegundos: z.number().nullable(),
  // Sin `.min()` sobre el nombre a propósito: un `.min(1)` sobre un campo
  // opcional ya dejó una vez al modelo atascado rellenándolo. Lo vacío se
  // limpia abajo.
  puerto: z.enum(["no", "cualquiera", "nombrado"]),
  nombrePuerto: z.string().nullable(),
});

export const SISTEMA = `Traduces lo que un atleta de carrera o ciclismo escribe en un buscador de sitios para entrenar a un JSON.
- Una serie es N repeticiones de una distancia o un tiempo («6x1000», «ocho de tres minutos»). Da metros o segundos por repetición, nunca los dos.
- La zona es Z1..Z8 solo si la frase la dice; si dice «a umbral» es Z4, «a tope» Z6; si no, null.
- terreno: «llano» o «cuesta» solo si se dice o es evidente («subidas», «repechos»). Pendiente en % solo si se da un número.
- distanciaTotalMetros: la distancia de toda la salida si se dice («rodaje de una hora» NO es una distancia: null).
- duracionTotalSegundos: la duración de toda la salida si se dice y no se da su distancia («salida de dos horas» = 7200); si no, null.
- Una subida suelta CON medida («el puerto de seis kilómetros») es una serie de 1 repetición en cuesta, y puerto = "no".
- puerto: "nombrado" si quiere subir un puerto con nombre («subir la Morcuera», «ir a Navacerrada en bici»), con nombrePuerto = solo el nombre («Morcuera», «Navacerrada»); "cualquiera" si quiere una salida con puerto sin decir cuál («ruta con algún puerto»); si no, "no" y nombrePuerto null.
- Si la frase no da ni una serie con medida, ni una distancia total, ni una duración total, ni un puerto con nombre, entendida = false. No inventes medidas.`;

export async function interpretarConIa(texto: string): Promise<Busqueda | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;

  try {
    const p = await leerFraseConIa(texto);
    return p ? traducirRespuesta(p) : null;
  } catch (e) {
    // El respaldo nunca tumba el buscador: un fallo es «no entendida».
    console.warn("[donde-entrenar] la IA no pudo interpretar la búsqueda:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * La respuesta CRUDA del modelo a una frase, sin traducir a `Busqueda`. La usa
 * `interpretarConIa` y, para medir qué dice el modelo (no lo que la traducción
 * rellena), el arnés de `scripts/humo-claude/`. `modelo` solo lo cambia ese
 * arnés (A/B de modelos). Lanza si la llamada falla.
 */
export async function leerFraseConIa(
  texto: string,
  modelo: Parameters<typeof generateText>[0]["model"] = MODELO_POR_TAREA.busquedaDondeEntrenar,
): Promise<z.infer<typeof Respuesta> | undefined> {
  const { output } = await generateText({
    model: modelo,
    system: SISTEMA,
    prompt: texto.slice(0, 300),
    // Va por `output_config.format` (Sonnet 5.5 da 400 con `tool_choice` forzado).
    // El esfuerzo (`low`) lo pone la tarea, no esta llamada.
    output: Output.object({ schema: Respuesta }),
    maxOutputTokens: 2_000,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(15_000),
  });
  return output;
}

/**
 * «al 6%» llega como 6..6 y ningún tramo real es exacto: medio punto (uno)
 * arriba y abajo, como hacen las reglas (`pendienteDe`); hasta el 2 % es llano.
 */
function ventanaDePendiente(a: number, b: number) {
  const min = Math.min(a, b);
  const max = Math.max(a, b);
  if (min !== max) return { min, max };
  return max <= 2 ? LLANO : { min: Math.max(max - 1, 0), max: max + 1 };
}

/** De la respuesta cruda del modelo a la `Busqueda` del buscador (pura). */
export function traducirRespuesta(p: z.infer<typeof Respuesta>): Busqueda | null {
  if (!p.entendida) return null;

  const reps = p.repeticiones ?? 0;
  const metros = p.metrosPorRepeticion && p.metrosPorRepeticion > 0 ? Math.round(p.metrosPorRepeticion) : null;
  const segundos =
    metros == null && p.segundosPorRepeticion && p.segundosPorRepeticion > 0
      ? Math.round(p.segundosPorRepeticion)
      : null;
  const haySerie = reps >= 1 && reps <= 50 && (metros != null || segundos != null);

  // Lo que la frase no dice se queda vacío (mejoras IA 14-dic-2026): antes
  // esto rellenaba llano y Z4 por su cuenta aunque el modelo devolviera
  // «no-dicho» y `null` (medido: el modelo no inventó en 0 de 23 frases; los
  // Z4 y llanos del informe de la prueba los ponía este código).
  const pendiente =
    p.pendienteMinPct != null && p.pendienteMaxPct != null
      ? ventanaDePendiente(p.pendienteMinPct, p.pendienteMaxPct)
      : p.terreno === "cuesta"
        ? CUESTA
        : p.terreno === "llano"
          ? LLANO
          : null;
  const zona = p.zona && /^Z[1-8]$/i.test(p.zona) ? p.zona.toUpperCase() : null;

  const total = p.distanciaTotalMetros && p.distanciaTotalMetros >= 1_000 ? Math.round(p.distanciaTotalMetros) : null;
  const duracion =
    total == null && p.duracionTotalSegundos && p.duracionTotalSegundos >= 600
      ? Math.round(p.duracionTotalSegundos)
      : null;
  // Las mismas reglas que `interpretarBusqueda`: con serie, o en carrera, no
  // hay puerto; y un puerto lleva la salida a la bici.
  const nombrePuerto = p.nombrePuerto?.trim() ? p.nombrePuerto.trim().slice(0, 80) : null;
  const puerto =
    haySerie || p.deporte === "carrera" || p.puerto === "no"
      ? null
      : { nombre: p.puerto === "nombrado" ? nombrePuerto : null };
  if (!haySerie && total == null && duracion == null && !puerto?.nombre) return null;

  return {
    deporte: puerto ? "bici" : p.deporte === "no-dicho" ? null : p.deporte,
    puerto,
    serie: haySerie
      ? {
          repeticiones: reps,
          metros,
          segundos,
          zona,
          pendiente,
        }
      : null,
    distanciaTotalM: total,
    // La zona de la salida entera solo se usa sin serie: con serie, la zona es la de la serie.
    duracionTotal:
      duracion != null
        ? { segundos: duracion, zona: haySerie ? null : zona }
        : null,
  };
}
