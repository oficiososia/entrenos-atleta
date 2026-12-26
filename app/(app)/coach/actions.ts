"use server";

import { requireAthlete } from "@/lib/auth";
import {
  fetchChannelMessages,
  markChannelRead,
  postMessage,
  type FetchMessagesResult,
} from "@/lib/athlete/messages";
import { esquemaAdjunto, type AdjuntoSubido } from "@/lib/athlete/chat-adjuntos";
import { leerSesionesCitadas, type SesionCitada } from "@/lib/chat/sesiones-citadas";

/**
 * Resultado de las actions del canal coach↔atleta.
 *
 * Misma forma que `AssignmentActionResult`, `GoalEventActionResult` y
 * `SaveResult`: unión discriminada por `ok`. Un fallo silencioso aquí
 * sería el mismo bug que ya ocurrió dos veces en este repo.
 */
export type CoachMessageActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

/**
 * El atleta envía un mensaje al canal.
 *
 * `body` (texto, opcional si hay adjunto) y `adjunto` (opcional): el JSON de lo
 * que `subirAdjunto` devolvió tras subir la foto o el audio DIRECTAMENTE a
 * Storage desde el navegador. Aquí se valida en servidor (tipo, tamaño, y que la
 * ruta esté en la carpeta de ESTE atleta); la RPC de la BD lo vuelve a comprobar.
 * La longitud del texto la repite `postMessage` y, después, la RPC.
 */
export async function sendMessage(
  formData: FormData,
): Promise<CoachMessageActionResult> {
  const athlete = await requireAthlete();

  const body = String(formData.get("body") ?? "").trim();

  let adjunto: AdjuntoSubido | null = null;
  const crudo = formData.get("adjunto");
  if (typeof crudo === "string" && crudo.length > 0) {
    let json: unknown;
    try {
      json = JSON.parse(crudo);
    } catch {
      return { ok: false, error: "El archivo adjunto no es válido." };
    }
    const parsed = esquemaAdjunto(athlete.id).safeParse(json);
    if (!parsed.success) {
      return { ok: false, error: "El archivo adjunto no es válido." };
    }
    adjunto = parsed.data;
  }

  if (!body && !adjunto) {
    return { ok: false, error: "El mensaje no puede estar vacío." };
  }
  if (body.length > 2000) {
    return { ok: false, error: "El mensaje es demasiado largo (máx. 2000 caracteres)." };
  }

  const result = await postMessage(athlete.id, body, null, adjunto);
  if (!result.ok) {
    // `result.error` es el mensaje de Postgres — lo logueamos en `postMessage`;
    // aquí traducimos a algo legible para el atleta.
    const raw = result.error.toLowerCase();
    if (raw.includes("atleta no encontrado") || raw.includes("sin permiso")) {
      return {
        ok: false,
        error: "No se pudo enviar: tu sesión no está vinculada a un atleta. Recarga la página.",
      };
    }
    if (raw.includes("vacio") || raw.includes("largo")) {
      return { ok: false, error: "El mensaje no puede estar vacío ni superar 2000 caracteres." };
    }
    return { ok: false, error: "No se pudo enviar el mensaje. Inténtalo de nuevo." };
  }

  // No se llama a `revalidatePath`: el canal usa Realtime para mensajes nuevos.
  // Revalidar aquí provocaría un refetch del Server Component que cargaría el
  // historial otra vez mientras el mensaje ya apareció por el socket.
  // El `id` de la fila vuelve al cliente: con él la burbuja que salió al
  // momento («Enviando») se casa con el mensaje de verdad y no se duplica.
  return { ok: true, id: result.id };
}

/**
 * Marca como leídos todos los mensajes del coach en el canal del atleta.
 *
 * Se llama al abrir la pantalla, solo si hay mensajes sin leer (lo comprueba
 * el Server Component antes de incluir la llamada). La acción no hace nada
 * malo si se llama en vano — la RPC hace UPDATE con WHERE `read_at IS NULL`
 * y si no hay filas que cumplan, escribe cero filas.
 *
 * No devuelve `{ ok: true }` en el sentido de «toast de confirmación»: marcar
 * leído es una operación silenciosa, sin feedback visible. El resultado solo
 * sirve para log de errores.
 */
export async function markCoachMessagesRead(): Promise<CoachMessageActionResult> {
  const athlete = await requireAthlete();
  const result = await markChannelRead(athlete.id);
  if (!result.ok) {
    console.error("[markCoachMessagesRead]", result.error);
    return { ok: false, error: result.error };
  }
  return { ok: true };
}

/**
 * «Ver mensajes anteriores»: la página del hilo de justo antes del mensaje más
 * antiguo que ya se ve (cursor `created_at` + `id`). Solo lectura; la RLS sigue
 * mandando y el atleta sale de la sesión, no del cliente.
 */
export async function cargarMensajesAnteriores(cursor: {
  created_at: string;
  id: string;
}): Promise<FetchMessagesResult & { sesiones?: Record<string, SesionCitada> }> {
  const athlete = await requireAthlete();
  if (
    typeof cursor?.created_at !== "string" ||
    Number.isNaN(Date.parse(cursor.created_at)) ||
    typeof cursor?.id !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(cursor.id)
  ) {
    return { ok: false, error: "Cursor no válido." };
  }
  const pagina = await fetchChannelMessages(athlete.id, { created_at: cursor.created_at, id: cursor.id });
  if (!pagina.ok) return pagina;
  // Las sesiones que citan los mensajes de ESTA página, para su tarjeta.
  return { ...pagina, sesiones: await leerSesionesCitadas(pagina.messages.map((m) => m.assignment_id)) };
}
