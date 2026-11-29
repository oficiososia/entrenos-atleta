import "server-only";

import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";

import type { TurnoRespondido, UsoDelChat } from "./chat-ia";
import { todayIso } from "@/lib/athlete/agenda";

import {
  adultoParaElChat,
  COLUMNAS_MENSAJE,
  mensajeDeFila,
  resultadoDePreguntar,
  RPC_CHAT_CARRERA,
  TABLAS_CHAT_CARRERA,
  type DatosDelChat,
  type MensajeDelChat,
  type ResultadoDePreguntar,
} from "./chat-modelo";
import { leerMiInforme } from "./del-atleta";
import type { ClienteDeMisInformes } from "./mis-informes-queries";
import type { SeccionDelInforme } from "./modelo";
import { datosDelChat } from "./motor/pintar-chat";

/**
 * EL CHAT «PREGÚNTALE A TU CARRERA» Y LA BASE, con la SESIÓN del atleta (RLS de
 * las migraciones 20261127100000, 20261128100000 y 20261128120000 de
 * entrenos-online):
 *   · `cargarDatosDelChat` — la FILA ENTREGADA del informe (solo uno suyo y
 *     `listo`) y si es adulto para la IA (`adultoParaElChat`, con la fecha de
 *     nacimiento de su ficha y el `adulto` del informe). La fila,
 *     pintada por `motor/pintar-chat.ts` (`datosDelChat`, MOTOR-UNICO
 *     §2.5 y §6): la carrera de la foto congelada, el entorno guardado al
 *     generar y las cifras de la fila, sin lo que el entrenador ocultó (sus
 *     consultas contestan «eso no lo tengo»). Nada de la ficha viva del
 *     catálogo: el chat sabe lo mismo que el informe. Es lo único que leen las
 *     herramientas;
 *   · `preguntarAlChat` — `chat_carrera_preguntar`: suyo, el tope y el historial;
 *   · `guardarRespuesta` — `chat_carrera_responder` con el secreto
 *     `preparar_carrera` (el atleta no puede escribir respuestas);
 *   · `apuntarUso` — una fila en `ai_usage` del propio atleta (su RLS:
 *     `user_id = auth.uid()`), sin texto;
 *   · `leerConversacion` — lo ya hablado de un informe, para abrir la hoja.
 *
 * Sin la migración del chat: `sin_activar`, nunca «no hay nada».
 * NADA de lo que escribe el atleta va a los registros (G-01).
 */

export type CargaDelChat =
  // `secciones`: las del informe entregado, para la respuesta sin IA (`chat-sin-ia.ts`, que copia su texto).
  // `adulto`: ¿puede hablar con la IA? (`adultoParaElChat`: solo si consta que tiene 18 o más).
  | { ok: true; datos: DatosDelChat; secciones: SeccionDelInforme[]; adulto: boolean }
  | { ok: false; motivo: "no_es_tuyo" | "informe_no_listo" | "sin_ficha" | "sin_activar" | "error" };

export async function cargarDatosDelChat(cliente: ClienteDeMisInformes, informeId: string): Promise<CargaDelChat> {
  const informe = await leerMiInforme(cliente, informeId);
  if (!informe.ok) return { ok: false, motivo: informe.sinActivar ? "sin_activar" : "error" };
  if (!informe.datos) return { ok: false, motivo: "no_es_tuyo" };
  if (informe.datos.estado !== "listo") return { ok: false, motivo: "informe_no_listo" };
  // Una fila sin la foto de la carrera (anterior al 28-nov) no tiene de qué hablar.
  const datos = datosDelChat(informe.datos);
  if (!datos) return { ok: false, motivo: "sin_ficha" };
  const adulto = adultoParaElChat({
    adultoDelInforme: informe.datos.entradas?.atleta?.adulto,
    nacimiento: await nacimientoDeLaFicha(cliente, informe.datos.athlete_id),
    hoy: todayIso(),
  });
  return { ok: true, datos, secciones: [...(informe.datos.secciones ?? [])], adulto };
}

/** La fecha de nacimiento de la ficha del informe (la suya: RLS). `null` si no consta o no se pudo leer: entonces manda el informe. */
async function nacimientoDeLaFicha(cliente: ClienteDeMisInformes, athleteId: string | null): Promise<string | null> {
  if (!athleteId) return null;
  try {
    const { data, error } = await cliente.from("athletes").select("birthdate").eq("id", athleteId).maybeSingle();
    if (error) return null;
    const b = (data as { birthdate?: unknown } | null)?.birthdate;
    return typeof b === "string" ? b : null;
  } catch {
    return null;
  }
}

export async function preguntarAlChat(
  cliente: ClienteDeMisInformes,
  informeId: string,
  texto: string,
): Promise<ResultadoDePreguntar | { resultado: "sin_activar" | "error" }> {
  try {
    const { data, error } = await cliente.rpc(RPC_CHAT_CARRERA.preguntar, { p_informe_id: informeId, p_texto: texto });
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.chat.preguntar]", error.code);
      return { resultado: esSinActivar(error) ? "sin_activar" : "error" };
    }
    return resultadoDePreguntar(data) ?? { resultado: "error" };
  } catch (e) {
    console.error("[preparacion.chat.preguntar]", e instanceof Error ? e.name : "error");
    return { resultado: "error" };
  }
}

/** Guarda la respuesta (con el secreto). `false` si no se pudo: la respuesta se enseña igual. */
export async function guardarRespuesta(cliente: ClienteDeMisInformes, secreto: string, preguntaId: string, turno: TurnoRespondido): Promise<boolean> {
  try {
    const { error } = await cliente.rpc(RPC_CHAT_CARRERA.responder, {
      p_secreto: secreto,
      p_pregunta_id: preguntaId,
      p_texto: turno.texto,
      p_citas: turno.citas,
      p_herramientas: turno.herramientas,
      p_rechazo: turno.rechazo,
      p_modelo: turno.uso?.modelo ?? null,
      p_coste_usd: turno.uso?.costeUsd ?? null,
    });
    if (error) console.error("[preparacion.chat.responder]", error.code);
    return !error;
  } catch (e) {
    console.error("[preparacion.chat.responder]", e instanceof Error ? e.name : "error");
    return false;
  }
}

/**
 * El gasto en `ai_usage`, como el resto del proyecto (`entrenos-online/lib/ai/
 * usage-recorder.ts`): tarea `race_chat`, tokens y coste, sin texto. La fila
 * es del ATLETA (su `auth.uid()`): la RLS no deja otra. Best-effort: nunca
 * lanza ni cambia la respuesta.
 */
export async function apuntarUso(cliente: ClienteDeMisInformes, userId: string, uso: UsoDelChat | null): Promise<void> {
  if (!uso) return;
  try {
    const { error } = await cliente.from("ai_usage").insert({
      user_id: userId,
      kind: "chat",
      task: "race_chat",
      tool: null,
      model: uso.modelo,
      prompt_tokens: uso.entrada,
      completion_tokens: uso.salida,
      cached_input_tokens: uso.cache,
      cost_usd: uso.costeUsd ?? 0,
      metadata: { app: "nexo", coste_conocido: uso.costeUsd !== null },
    });
    if (error) console.warn("[preparacion.chat.uso]", error.code);
  } catch (e) {
    console.warn("[preparacion.chat.uso]", e instanceof Error ? e.name : "error");
  }
}

/** Lo hablado de un informe (lo suyo, por la RLS), del más antiguo al más nuevo. */
export async function leerConversacion(cliente: ClienteDeMisInformes, informeId: string, limite = 40): Promise<MensajeDelChat[] | null> {
  try {
    const { data, error } = await cliente
      .from(TABLAS_CHAT_CARRERA.mensajes)
      .select(COLUMNAS_MENSAJE)
      .eq("informe_id", informeId)
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.chat.leer]", error.code);
      return null;
    }
    return ((data ?? []) as Array<Record<string, unknown>>).map(mensajeDeFila).reverse();
  } catch (e) {
    console.error("[preparacion.chat.leer]", e instanceof Error ? e.name : "error");
    return null;
  }
}
