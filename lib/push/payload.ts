// ESPEJO de entrenos-online/lib/push/payload.ts — adaptado: Nexo no avisa de mensajes del chat (eso lo emite el entrenador), así que aquí solo viven el contrato `{ title, body, url, tag }`, el recorte y el TTL; sin `buildChatPushPayload` ni sus constantes. Un arreglo en lo común debe llevarse allí (y al revés).
/**
 * payload.ts — el CONTENIDO de un aviso Web Push, y nada más (puro: sin
 * web-push, sin Supabase).
 *
 * El contrato con el service worker de Nexo (`lib/pwa/service-worker.ts`) es
 * `{ title, body, url, tag }`: pulsar el aviso abre `url`, y un `tag` igual
 * SUSTITUYE al aviso anterior en vez de apilarse. El mismo contrato usa el
 * emisor del entrenador (chat y tablón); si cambia, cambia en los dos repos.
 *
 * Quién lo usa: `lib/push/send-core.ts` (el reparto), `lib/push/emisor.ts`
 * (el envío con web-push) y `lib/grupo-social/avisos.ts` (los avisos de
 * aplausos y comentarios del grupo).
 */

/** Cuántos caracteres de texto enseña el aviso (la pantalla de bloqueo corta antes). */
export const PUSH_BODY_MAX = 140;

/** TTL del aviso en el servicio de push: pasadas 24 h ya no merece la pena entregarlo. */
export const PUSH_TTL_SECONDS = 24 * 60 * 60;

/**
 * El aviso tal y como lo lee el service worker. Se llama `ChatPushPayload`
 * por el original del entrenador (y para que `send-core.ts` sea idéntico en
 * los dos repos); vale para cualquier aviso, no solo para el chat.
 */
export interface ChatPushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/** Colapsa los saltos de línea y recorta a `max` caracteres con «…». */
export function truncateForPush(text: string, max = PUSH_BODY_MAX): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  // Se corta por puntos de código y no por unidades UTF-16: partir un emoji por
  // la mitad deja un carácter roto en la pantalla de bloqueo.
  const chars = Array.from(flat);
  if (chars.length <= max) return flat;
  return `${chars.slice(0, max - 1).join("").trimEnd()}…`;
}
