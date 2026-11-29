import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

import { clienteDeClaude, nombreDeClaude, porQueFallo, tokensDeClaude } from "@/lib/ai/claude";
import { costeDeLlamada, MODELO_POR_TAREA, type ModeloDeClaude } from "@/lib/ai/modelos";

import { instruccionesDelChat, mensajesDelTurno } from "./chat-contexto";
import { DESCRIPCIONES, ESQUEMAS_DE_ENTRADA, ejecutar, loQueLeeElModelo, NOMBRES_DE_HERRAMIENTA, type NombreDeHerramienta, type ResultadoDeHerramienta } from "./chat-herramientas";
import { citasSinRepetir, NO_LO_TENGO, type Cita, type DatosDelChat, type HerramientaUsada, type TablaDelChat, type TurnoDelHistorial } from "./chat-modelo";
import { respuestaQueSale, type MotivoDeRechazo } from "./chat-validador";

/**
 * UN TURNO del chat «Pregúntale a tu carrera»: la pregunta del atleta, Claude
 * con el SDK oficial (`lib/ai/claude.ts`) y el modelo de `lib/ai/modelos.ts`
 * (`chatCarrera`) con las CUATRO herramientas de lista blanca
 * (`chat-herramientas.ts`) y nada más (ni web ni otras), y el VALIDADOR
 * (`chat-validador.ts`) sobre la respuesta entera.
 *
 *   · `tool_choice: "auto"` con las herramientas `strict: true`: Opus 5.5 (y
 *     Sonnet 5.5) rechazan con un 400 la llamada OBLIGADA (`any`/`tool`), así
 *     que las instrucciones (`chat-contexto.ts`) le piden consultar SIEMPRE
 *     una. Si contesta sin ninguna, el validador lo cambia por «eso no lo
 *     tengo» (`sin_herramientas`): lo que no sale de una herramienta no se
 *     puede citar ni validar.
 *   · EL BUCLE, A MANO (no el Tool Runner del SDK): el Tool Runner es beta y
 *     por defecto va por un hilo de mensajes (la API guarda la conversación
 *     un rato en el servidor), y aquí se quiere la menor retención posible; a mano, además, son
 *     exactos el tope de 4 vueltas y lo que se apunta de cada herramienta.
 *     Cada vuelta devuelve el contenido ENTERO de la respuesta (con su
 *     pensamiento, sin tocarlo) y todos los resultados en UN mensaje.
 *   · Cada entrada se valida con su esquema zod ANTES de ejecutar (los topes
 *     de largo no caben en el esquema estricto: van en la descripción,
 *     `paraElModoEstricto`); la que no pasa vuelve como error y no se ejecuta.
 *   · `stop_reason` se mira en cada vuelta: `tool_use` sigue; `end_turn`
 *     trae la respuesta; `refusal`, `max_tokens` y el resto, «eso no lo
 *     tengo» con `rechazo: "error"` (y el uso, que se pagó).
 *   · Pensamiento adaptativo con `effort: "low"` (elegir herramienta y copiar
 *     sus textos, con el atleta esperando). Sin `temperature` ni `top_p` (400).
 *   · Sin nada del atleta en las instrucciones (`chat-contexto.ts`). `store:
 *     false` no existe en Anthropic (`lib/ai/claude.ts`).
 *   · NO va en streaming: el validador necesita la respuesta ENTERA antes de
 *     enseñar nada (un número inventado a mitad no se puede «desenseñar»).
 *   · Nunca lanza: si la llamada falla, «eso no lo tengo» con `rechazo: "error"`.
 *
 * Las tablas y las citas las pone el código con lo que devolvieron las
 * herramientas; si la respuesta no pasa, no sale ninguna.
 */

const MAXIMO_DE_TABLAS = 2;
/** Vueltas al modelo por pregunta, como mucho. */
const MAXIMO_DE_VUELTAS = 4;
/** Tope de cada respuesta, pensamiento incluido. Holgado: cortarla es tirarla; se paga lo generado. */
const MAX_TOKENS = 8_000;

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
  /** Por qué no es la respuesta del modelo; `sin_ia`: la respuesta por reglas (`chat-sin-ia.ts`). */
  rechazo: MotivoDeRechazo | "error" | "sin_ia" | null;
  uso: UsoDelChat | null;
}

/** El cliente de Claude del chat, o null sin `ANTHROPIC_API_KEY` (entonces no hay chat: la ruta dice «sin activar»). */
export function clienteDelChat(): Anthropic | null {
  return clienteDeClaude();
}

const TOPES_FUERA_DEL_MODO_ESTRICTO: Record<string, string> = { maxLength: "como mucho {} caracteres", minLength: "al menos {} caracteres" };

/**
 * Las cuatro herramientas para la API, `strict: true`. El esquema sale de su
 * zod con `z.toJSONSchema` EN LÍNEA (objetos ya con `additionalProperties:
 * false`) y se deja apto para el modo estricto: sin `$schema` y con los topes
 * de largo pasados a la descripción (el modo estricto no los admite; los
 * aplica zod aquí). No se usa `zodOutputFormat` del SDK para esto: lo
 * convierte con referencias (`$ref`) y pierde la descripción de los campos
 * opcionales (`desde`, `max_km`, `abierto`, `limite`), que es lo que el modelo
 * lee para saber cómo pedir.
 */
const HERRAMIENTAS: Anthropic.Tool[] = NOMBRES_DE_HERRAMIENTA.map((nombre) => {
  const esquema = paraElModoEstricto(z.toJSONSchema(ESQUEMAS_DE_ENTRADA[nombre]) as Record<string, unknown>);
  if (esquema.type !== "object") throw new Error(`la herramienta ${nombre} no tiene un objeto de entrada`);
  return { name: nombre, description: DESCRIPCIONES[nombre], input_schema: esquema as Anthropic.Tool.InputSchema, strict: true };
});

/** Quita `$schema` y pasa los topes que el modo estricto no admite a la descripción, en todo el árbol. */
export function paraElModoEstricto(nodo: Record<string, unknown>): Record<string, unknown> {
  const fuera: Record<string, unknown> = {};
  const notas: string[] = [];
  for (const [clave, valor] of Object.entries(nodo)) {
    if (clave === "$schema") continue;
    if (clave in TOPES_FUERA_DEL_MODO_ESTRICTO) {
      notas.push(TOPES_FUERA_DEL_MODO_ESTRICTO[clave]!.replace("{}", String(valor)));
      continue;
    }
    if (clave === "properties" && valor && typeof valor === "object") {
      fuera.properties = Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, paraElModoEstricto(v as Record<string, unknown>)]));
    } else if (clave === "items" && valor && typeof valor === "object" && !Array.isArray(valor)) {
      fuera.items = paraElModoEstricto(valor as Record<string, unknown>);
    } else {
      fuera[clave] = valor;
    }
  }
  if (notas.length > 0) fuera.description = [fuera.description, `(${notas.join(", ")})`].filter(Boolean).join(" ");
  return fuera;
}

type Llamada = { nombre: NombreDeHerramienta; entrada: Record<string, unknown>; r: ResultadoDeHerramienta };

export async function responderTurno({
  datos,
  historial,
  pregunta,
  cliente,
  modelo = MODELO_POR_TAREA.chatCarrera,
  tiempoMs = 45_000,
}: {
  datos: DatosDelChat;
  historial: readonly TurnoDelHistorial[];
  pregunta: string;
  cliente: Anthropic;
  modelo?: ModeloDeClaude;
  tiempoMs?: number;
}): Promise<TurnoRespondido> {
  const llamadas: Llamada[] = [];
  const mensajes: Anthropic.MessageParam[] = mensajesDelTurno(historial, pregunta);
  const sistema = instruccionesDelChat(datos);
  const tiempo = AbortSignal.timeout(tiempoMs);
  const total = { entrada: 0, salida: 0, cache: 0 };
  let nombre: string | null = null;
  let texto = "";
  /** Cómo acabó: con respuesta, sin más vueltas (pedía herramientas aún) o parado (rechazo, tope de tokens…). */
  let fin: "respuesta" | "vueltas" | "parado" = "vueltas";

  try {
    for (let vuelta = 0; vuelta < MAXIMO_DE_VUELTAS; vuelta++) {
      const r = await cliente.messages.create(
        {
          model: modelo,
          max_tokens: MAX_TOKENS,
          system: sistema,
          messages: mensajes,
          tools: HERRAMIENTAS,
          tool_choice: { type: "auto" },
          thinking: { type: "adaptive" },
          output_config: { effort: "low" },
        },
        { signal: tiempo, maxRetries: 1 },
      );
      const t = tokensDeClaude(r.usage);
      total.entrada += t.entrada;
      total.salida += t.salida;
      total.cache += t.cache;
      nombre = nombreDeClaude(r);

      if (r.stop_reason === "tool_use") {
        mensajes.push({ role: "assistant", content: r.content });
        const usos = r.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
        mensajes.push({ role: "user", content: usos.map((u) => resultadoDe(datos, u, llamadas)) });
        continue;
      }
      if (r.stop_reason === "end_turn") {
        fin = "respuesta";
        texto = r.content
          .filter((b): b is Anthropic.TextBlock => b.type === "text")
          .map((b) => b.text)
          .join("")
          .trim();
      } else {
        // refusal, max_tokens, pause_turn (no hay herramientas de servidor), contexto lleno…: nada que enseñar.
        fin = "parado";
        console.info("[preparacion.chat] el modelo paró sin respuesta:", r.stop_reason);
      }
      break;
    }
  } catch (e) {
    // Sin el texto del atleta en el registro (G-01): solo la clase del error.
    console.warn("[preparacion.chat] el modelo no pudo responder:", porQueFallo(e));
    return { texto: NO_LO_TENGO, citas: [], tablas: [], herramientas: herramientasUsadas(llamadas, false), rechazo: "error", uso: usoDe(nombre, total) };
  }

  const uso = usoDe(nombre, total);
  if (fin === "parado") return { texto: NO_LO_TENGO, citas: [], tablas: [], herramientas: herramientasUsadas(llamadas, false), rechazo: "error", uso };

  // Al validador, solo los DATOS (`paraElModelo`): el eco de lo que pidió el modelo no es fuente de cifras.
  // Sin más vueltas, el texto va vacío y el validador lo cambia.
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

/** Ejecuta UNA llamada del modelo: la entrada se valida con su esquema antes; si no pasa, vuelve como error sin ejecutar. */
function resultadoDe(datos: DatosDelChat, uso: Anthropic.ToolUseBlock, llamadas: Llamada[]): Anthropic.ToolResultBlockParam {
  const nombre = (NOMBRES_DE_HERRAMIENTA as readonly string[]).includes(uso.name) ? (uso.name as NombreDeHerramienta) : null;
  if (!nombre) return { type: "tool_result", tool_use_id: uso.id, is_error: true, content: "Esa herramienta no existe." };
  const leida = ESQUEMAS_DE_ENTRADA[nombre].safeParse(uso.input);
  if (!leida.success) return { type: "tool_result", tool_use_id: uso.id, is_error: true, content: "Entrada no válida para esta herramienta." };
  const r = ejecutar(datos, nombre, leida.data);
  llamadas.push({ nombre, entrada: leida.data as Record<string, unknown>, r });
  return { type: "tool_result", tool_use_id: uso.id, content: JSON.stringify(loQueLeeElModelo(r)) };
}

function usoDe(nombre: string | null, t: { entrada: number; salida: number; cache: number }): UsoDelChat | null {
  if (nombre === null) return null;
  return { modelo: nombre, ...t, costeUsd: costeDeLlamada(nombre, t.entrada, t.salida, t.cache) };
}

function herramientasUsadas(llamadas: Llamada[], conTablas: boolean): HerramientaUsada[] {
  const conTabla = new Set(conTablas ? llamadas.filter((l) => l.r.tabla).slice(-MAXIMO_DE_TABLAS) : []);
  return llamadas.slice(0, 12).map((l) => ({ nombre: l.nombre, entrada: l.entrada, tabla: conTabla.has(l) ? l.r.tabla : null }));
}

/** El contexto de las frases prohibidas, del plan del informe (como `contextoDelValidador` de `motor/redaccion.ts` en entrenos-online). */
function contextoDelValidador(d: DatosDelChat) {
  const plan = d.cifras?.plan;
  return { hayCarga: !!plan?.carga.aplica, hayPrevision: (plan?.clima.origen ?? d.cifras?.clima?.origen) === "prevision" };
}
