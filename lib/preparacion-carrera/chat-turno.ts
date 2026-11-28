import "server-only";

import type Anthropic from "@anthropic-ai/sdk";

import { responderTurno } from "./chat-ia";
import type { ResultadoDelTurno } from "./chat-modelo";
import { apuntarUso, cargarDatosDelChat, guardarRespuesta, preguntarAlChat } from "./chat-queries";
import type { ClienteDeMisInformes } from "./mis-informes-queries";

/**
 * UNA PREGUNTA, DE PRINCIPIO A FIN (lo que hace `POST /api/chat-carrera`):
 *   1. carga los datos de la carrera del informe con la sesión (si no es suyo,
 *      ni cuenta ni gasta);
 *   2. `chat_carrera_preguntar`: el tope en la base, guarda la pregunta y da
 *      el historial corto;
 *   3. Claude con sus herramientas y el validador (`chat-ia.ts`);
 *   4. guarda la respuesta con el secreto y apunta el gasto en `ai_usage`.
 * Si guardar la respuesta falla, se enseña igual (la pregunta ya contó).
 */
export async function atenderPregunta({
  cliente,
  userId,
  informeId,
  texto,
  claude,
  secreto,
}: {
  cliente: ClienteDeMisInformes;
  userId: string;
  informeId: string;
  texto: string;
  claude: Anthropic;
  secreto: string;
}): Promise<ResultadoDelTurno> {
  const carga = await cargarDatosDelChat(cliente, informeId);
  if (!carga.ok) {
    const motivo = carga.motivo === "sin_ficha" ? "informe_no_listo" : carga.motivo;
    return { ok: false, motivo };
  }
  const pregunta = await preguntarAlChat(cliente, informeId, texto);
  if (pregunta.resultado === "tope") return { ok: false, motivo: "tope", vuelveA: pregunta.vuelveA };
  if (pregunta.resultado !== "ok") return { ok: false, motivo: pregunta.resultado };

  const turno = await responderTurno({ datos: carga.datos, historial: pregunta.historial, pregunta: texto.trim(), cliente: claude });
  await Promise.all([guardarRespuesta(cliente, secreto, pregunta.preguntaId, turno), apuntarUso(cliente, userId, turno.uso)]);
  return { ok: true, respuesta: { texto: turno.texto, citas: turno.citas, tablas: turno.tablas, restantes: pregunta.restantes } };
}
