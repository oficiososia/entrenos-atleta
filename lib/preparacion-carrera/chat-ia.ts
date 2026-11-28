import "server-only";

import { generateText, isStepCount, tool, type LanguageModel, type ToolSet } from "ai";

import { costeDeLlamada, MODELO_POR_TAREA } from "@/lib/ai/modelos";

import { instruccionesDelChat, mensajesDelTurno } from "./chat-contexto";
import { DESCRIPCIONES, ESQUEMAS_DE_ENTRADA, ejecutar, loQueLeeElModelo, NOMBRES_DE_HERRAMIENTA, type NombreDeHerramienta, type ResultadoDeHerramienta } from "./chat-herramientas";
import { citasSinRepetir, NO_LO_TENGO, type Cita, type DatosDelChat, type HerramientaUsada, type TablaDelChat, type TurnoDelHistorial } from "./chat-modelo";
import { respuestaQueSale, type MotivoDeRechazo } from "./chat-validador";

/**
 * UN TURNO del chat «Pregúntale a tu carrera»: la pregunta del atleta, el
 * modelo de `lib/ai/modelos.ts` (`chatCarrera`) con las CUATRO herramientas de
 * lista blanca (`chat-herramientas.ts`) y nada más (ni web ni otras), y el
 * VALIDADOR (`chat-validador.ts`) sobre la respuesta entera.
 *
 *   · La primera vuelta OBLIGA a llamar a una herramienta (`toolChoice:
 *     "required"`): lo que no sale de una herramienta no se puede citar ni
 *     validar. Como mucho 4 vueltas.
 *   · `store: false` (OpenAI no guarda la conversación) y sin nada del atleta
 *     en las instrucciones (`chat-contexto.ts`).
 *   · NO va en streaming: el validador necesita la respuesta ENTERA antes de
 *     enseñar nada (un número inventado a mitad no se puede «desenseñar").
 *   · Nunca lanza: si el modelo falla, «eso no lo tengo» con `rechazo: "error"`.
 *
 * Las tablas y las citas las pone el código con lo que devolvieron las
 * herramientas; si la respuesta no pasa, no sale ninguna.
 */

export const NOMBRE_DEL_MODELO_DEL_CHAT = "openai/gpt-6-luna";
const MAXIMO_DE_TABLAS = 2;

export interface UsoDelChat {
  modelo: string;
  entrada: number;
  salida: number;
  cache: number;
  costeUsd: number | null;
}

export interface TurnoRespondido {
  texto: string;
  citas: Cita[];
  tablas: TablaDelChat[];
  herramientas: HerramientaUsada[];
  rechazo: MotivoDeRechazo | "error" | null;
  uso: UsoDelChat | null;
}

/** El modelo del chat, o null sin `OPENAI_API_KEY` (entonces no hay chat: la ruta lo dice). */
export function modeloDelChat(): LanguageModel | null {
  return process.env.OPENAI_API_KEY ? MODELO_POR_TAREA.chatCarrera : null;
}

export async function responderTurno({
  datos,
  historial,
  pregunta,
  modelo,
  nombreDelModelo = NOMBRE_DEL_MODELO_DEL_CHAT,
  tiempoMs = 30_000,
}: {
  datos: DatosDelChat;
  historial: readonly TurnoDelHistorial[];
  pregunta: string;
  modelo: LanguageModel;
  nombreDelModelo?: string;
  tiempoMs?: number;
}): Promise<TurnoRespondido> {
  const llamadas: Array<{ nombre: NombreDeHerramienta; entrada: Record<string, unknown>; r: ResultadoDeHerramienta }> = [];
  const tools: ToolSet = Object.fromEntries(
    NOMBRES_DE_HERRAMIENTA.map((nombre) => [
      nombre,
      tool({
        description: DESCRIPCIONES[nombre],
        inputSchema: ESQUEMAS_DE_ENTRADA[nombre],
        execute: async (entrada: unknown) => {
          const r = ejecutar(datos, nombre, entrada);
          llamadas.push({ nombre, entrada: (entrada ?? {}) as Record<string, unknown>, r });
          return loQueLeeElModelo(r);
        },
      }),
    ]),
  );

  let texto: string;
  let uso: UsoDelChat | null = null;
  try {
    const r = await generateText({
      model: modelo,
      system: instruccionesDelChat(datos),
      messages: mensajesDelTurno(historial, pregunta),
      tools,
      stopWhen: isStepCount(4),
      prepareStep: ({ stepNumber }) => (stepNumber === 0 ? { toolChoice: "required" as const } : {}),
      reasoning: "low",
      maxOutputTokens: 600,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(tiempoMs),
      providerOptions: { openai: { store: false } },
    });
    texto = r.text;
    const entrada = r.totalUsage.inputTokens ?? 0;
    const salida = r.totalUsage.outputTokens ?? 0;
    const cache = r.totalUsage.inputTokenDetails?.cacheReadTokens ?? 0;
    uso = { modelo: nombreDelModelo, entrada, salida, cache, costeUsd: costeDeLlamada(nombreDelModelo, entrada, salida, cache) };
  } catch (e) {
    // Sin el texto del atleta en el registro (G-01): solo la clase del error.
    console.warn("[preparacion.chat] el modelo no pudo responder:", e instanceof Error ? e.name : "error");
    return { texto: NO_LO_TENGO, citas: [], tablas: [], herramientas: herramientasUsadas(llamadas, false), rechazo: "error", uso };
  }

  // Al validador, solo los DATOS (`paraElModelo`): el eco de lo que pidió el modelo no es fuente de cifras.
  const { texto: sale, veredicto } = respuestaQueSale(
    texto,
    llamadas.map((l) => l.r.paraElModelo),
    contextoDelValidador(datos),
  );
  const paso = veredicto.ok && sale !== NO_LO_TENGO;
  if (!veredicto.ok) console.info("[preparacion.chat] respuesta cambiada:", veredicto.motivo);
  return {
    texto: sale,
    citas: paso ? citasSinRepetir(llamadas.flatMap((l) => l.r.citas)) : [],
    tablas: paso ? llamadas.flatMap((l) => (l.r.tabla ? [l.r.tabla] : [])).slice(-MAXIMO_DE_TABLAS) : [],
    herramientas: herramientasUsadas(llamadas, paso),
    rechazo: veredicto.ok ? null : veredicto.motivo,
    uso,
  };
}

function herramientasUsadas(llamadas: Array<{ nombre: string; entrada: Record<string, unknown>; r: ResultadoDeHerramienta }>, conTablas: boolean): HerramientaUsada[] {
  const conTabla = new Set(conTablas ? llamadas.filter((l) => l.r.tabla).slice(-MAXIMO_DE_TABLAS) : []);
  return llamadas.slice(0, 12).map((l) => ({ nombre: l.nombre, entrada: l.entrada, tabla: conTabla.has(l) ? l.r.tabla : null }));
}

/** El contexto de las frases prohibidas, del plan del informe (como en `prosa.ts`). */
function contextoDelValidador(d: DatosDelChat) {
  const plan = d.cifras?.plan;
  return { hayCarga: !!plan?.carga.aplica, hayPrevision: (plan?.clima.origen ?? d.cifras?.clima?.origen) === "prevision" };
}
