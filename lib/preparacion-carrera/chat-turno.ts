import "server-only";

import type Anthropic from "@anthropic-ai/sdk";

import { responderTurno, type TurnoRespondido } from "./chat-ia";
import { PREGUNTA_DE_SALUD_GUARDADA, RESPUESTA_DE_COMIDA, RESPUESTA_DE_SALUD, type ResultadoDelTurno } from "./chat-modelo";
import { apuntarUso, cargarDatosDelChat, guardarRespuesta, preguntarAlChat } from "./chat-queries";
import { preguntaDeLoQueCome, preguntaDeSalud } from "./chat-salud";
import { respuestaSinIa } from "./chat-sin-ia";
import type { ClienteDeMisInformes } from "./mis-informes-queries";

/**
 * UNA PREGUNTA, DE PRINCIPIO A FIN (lo que hace `POST /api/chat-carrera`):
 *   1. carga los datos de la carrera del informe con la sesión (si no es suyo,
 *      ni cuenta ni gasta) y si es adulto para la IA;
 *   2. LA PUERTA DE SALUD, ANTES DE GUARDAR NADA (`chat-salud.ts`;
 *      VALIDACION-DATOS §5 y §9): si la pregunta es de salud, lo que se guarda
 *      es «[pregunta de salud]» (`PREGUNTA_DE_SALUD_GUARDADA`), nunca su
 *      texto, y ni va a la IA ni se contesta (cuenta para el tope igual);
 *   3. `chat_carrera_preguntar`: el tope en la base, guarda la pregunta y da
 *      el historial corto;
 *   4. Claude con sus herramientas y el validador (`chat-ia.ts`) SOLO con un
 *      ADULTO (`adulto === true`: VALIDACION-DATOS §6 y la Política de uso de
 *      Anthropic) y con cliente y secreto. Si no, la respuesta por reglas,
 *      gratis, con el texto del informe entregado (`chat-sin-ia.ts`). Los
 *      topes son los mismos: van en el paso 3;
 *   5. guarda la respuesta con el secreto (sin secreto, no se guarda) y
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
  /** null sin `ANTHROPIC_API_KEY`: responde por reglas (también con un menor, aunque lo haya). */
  claude: Anthropic | null;
  /** null sin `PREPARAR_CARRERA_DB_SECRET`: no se puede guardar lo que responde Claude, así que responde por reglas y no se guarda. */
  secreto: string | null;
}): Promise<ResultadoDelTurno> {
  const carga = await cargarDatosDelChat(cliente, informeId);
  if (!carga.ok) {
    const motivo = carga.motivo === "sin_ficha" ? "informe_no_listo" : carga.motivo;
    return { ok: false, motivo };
  }
  // La puerta de salud va ANTES de guardar: de una pregunta de salud no queda el texto, solo la marca.
  const deSalud = preguntaDeSalud(texto);
  const pregunta = await preguntarAlChat(cliente, informeId, deSalud ? PREGUNTA_DE_SALUD_GUARDADA : texto);
  if (pregunta.resultado === "tope") return { ok: false, motivo: "tope", vuelveA: pregunta.vuelveA };
  if (pregunta.resultado !== "ok") return { ok: false, motivo: pregunta.resultado };

  // Una pregunta de SALUD ni va a la IA ni se contesta: al entrenador (`chat-salud.ts`). Cuenta para el tope igual.
  // Tampoco «ajústame la comida a lo que comí» (VALIDACION-PLAN-COMIDAS C5): la carga no tiene seguimiento.
  const turno: TurnoRespondido = deSalud
    ? { texto: RESPUESTA_DE_SALUD, citas: [], tablas: [], herramientas: [], rechazo: "salud", uso: null }
    : preguntaDeLoQueCome(texto)
      ? { texto: RESPUESTA_DE_COMIDA, citas: [], tablas: [], herramientas: [], rechazo: "salud", uso: null }
      : chatConIa({ adulto: carga.adulto, claude, secreto }) && claude
      ? await responderTurno({ datos: carga.datos, historial: pregunta.historial, pregunta: texto.trim(), cliente: claude })
      : respuestaSinIa(carga.datos, carga.secciones, texto.trim());
  await Promise.all([secreto ? guardarRespuesta(cliente, secreto, pregunta.preguntaId, turno) : null, apuntarUso(cliente, userId, turno.uso)]);
  return { ok: true, respuesta: { texto: turno.texto, citas: turno.citas, tablas: turno.tablas, restantes: pregunta.restantes } };
}

/**
 * ¿Le contestará la IA? Lo mismo que decide `atenderPregunta`: adulto, con
 * cliente de Claude y con el secreto para guardar. La hoja lo usa para el
 * aviso de arriba (con IA o por reglas), ANTES de la primera pregunta.
 */
export function chatConIa({ adulto, claude, secreto }: { adulto: boolean; claude: Anthropic | null; secreto: string | null }): boolean {
  return adulto && !!claude && !!secreto;
}
