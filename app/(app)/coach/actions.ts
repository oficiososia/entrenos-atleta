"use server";

import { requireAthlete } from "@/lib/auth";
import { postMessage, markChannelRead } from "@/lib/athlete/messages";

/**
 * Resultado de las actions del canal coach↔atleta.
 *
 * Misma forma que `AssignmentActionResult`, `GoalEventActionResult` y
 * `SaveResult`: unión discriminada por `ok`. Un fallo silencioso aquí
 * sería el mismo bug que ya ocurrió dos veces en este repo.
 */
export type CoachMessageActionResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * El atleta envía un mensaje al canal.
 *
 * La validación básica (longitud) ocurre en `postMessage` → la RPC de la BD
 * la repite con exactamente las mismas restricciones. Aquí se valida la
 * sesión y se asegura de tener `athlete.id` antes de llamar.
 */
export async function sendMessage(
  formData: FormData,
): Promise<CoachMessageActionResult> {
  const athlete = await requireAthlete();

  const body = String(formData.get("body") ?? "").trim();
  if (!body) {
    return { ok: false, error: "El mensaje no puede estar vacío." };
  }
  if (body.length > 2000) {
    return { ok: false, error: "El mensaje es demasiado largo (máx. 2000 caracteres)." };
  }

  const result = await postMessage(athlete.id, body);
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
  return { ok: true };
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
