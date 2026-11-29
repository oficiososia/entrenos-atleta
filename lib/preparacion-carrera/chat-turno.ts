import "server-only";

import type Anthropic from "@anthropic-ai/sdk";

import { responderTurno, type TurnoRespondido } from "./chat-ia";
import { RESPUESTA_DE_SALUD, type ResultadoDelTurno } from "./chat-modelo";
import { apuntarUso, cargarDatosDelChat, guardarRespuesta, preguntarAlChat } from "./chat-queries";
import { preguntaDeSalud } from "./chat-salud";
import { respuestaSinIa } from "./chat-sin-ia";
import type { ClienteDeMisInformes } from "./mis-informes-queries";

/**
 * UNA PREGUNTA, DE PRINCIPIO A FIN (lo que hace `POST /api/chat-carrera`):
 *   1. carga los datos de la carrera del informe con la sesión (si no es suyo,
 *      ni cuenta ni gasta);
 *   2. `chat_carrera_preguntar`: el tope en la base, guarda la pregunta y da
 *      el historial corto;
 *   3. Claude con sus herramientas y el validador (`chat-ia.ts`); SIN IA
 *      (sin cliente de Claude o sin el secreto para guardar lo que responde),
 *      la respuesta por reglas, gratis, con el texto del informe entregado
 *      (`chat-sin-ia.ts`). Los topes son los mismos: van en el paso 2;
 *   4. guarda la respuesta con el secreto (sin secreto, no se guarda) y
 *      apunta el gasto en `ai_usage` (la de reglas no gasta).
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
  /** null sin `ANTHROPIC_API_KEY`: responde por reglas. */
  claude: Anthropic | null;
  /** null sin `PREPARAR_CARRERA_DB_SECRET`: no se puede guardar lo que responde Claude, así que responde por reglas y no se guarda. */
  secreto: string | null;
}): Promise<ResultadoDelTurno> {
  const carga = await cargarDatosDelChat(cliente, informeId);
  if (!carga.ok) {
    const motivo = carga.motivo === "sin_ficha" ? "informe_no_listo" : carga.motivo;
    return { ok: false, motivo };
  }
  const pregunta = await preguntarAlChat(cliente, informeId, texto);
  if (pregunta.resultado === "tope") return { ok: false, motivo: "tope", vuelveA: pregunta.vuelveA };
  if (pregunta.resultado !== "ok") return { ok: false, motivo: pregunta.resultado };

  // Una pregunta de SALUD ni va a la IA ni se contesta: al entrenador (`chat-salud.ts`). Cuenta para el tope igual.
  const turno: TurnoRespondido = preguntaDeSalud(texto)
    ? { texto: RESPUESTA_DE_SALUD, citas: [], tablas: [], herramientas: [], rechazo: "salud", uso: null }
    : claude && secreto
      ? await responderTurno({ datos: carga.datos, historial: pregunta.historial, pregunta: texto.trim(), cliente: claude })
      : respuestaSinIa(carga.datos, carga.secciones, texto.trim());
  await Promise.all([secreto ? guardarRespuesta(cliente, secreto, pregunta.preguntaId, turno) : null, apuntarUso(cliente, userId, turno.uso)]);
  return { ok: true, respuesta: { texto: turno.texto, citas: turno.citas, tablas: turno.tablas, restantes: pregunta.restantes } };
}
