import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  BUCKET_ADJUNTOS,
  SEGUNDOS_URL_FIRMADA,
  type AdjuntoSubido,
  type CamposAdjunto,
} from "@/lib/athlete/chat-adjuntos";

/**
 * Fila de `coach_athlete_messages` normalizada para el atleta.
 *
 * La tabla no está en `database.types.ts` (se creó en el repo del coach con
 * las migrations 20260803170000 y 20260808120000). Los tipos se definen aquí
 * manualmente con el mismo contrato que la BD.
 *
 * Columnas disponibles por GRANT:
 *  - SELECT: todas (grant select on ... to authenticated)
 *  - INSERT: solo vía RPC `athlete_post_message` (no policy directa para atleta)
 *  - UPDATE: solo `read_at` (y solo vía RPC `athlete_mark_channel_read`)
 */
export type MessageSenderRole = "coach" | "athlete";

export interface ChannelMessage extends CamposAdjunto {
  id: string;
  athlete_id: string;
  assignment_id: string | null;
  sender_user_id: string | null;
  sender_role: MessageSenderRole;
  body: string;
  created_at: string;
  read_at: string | null;
  broadcast_id: string | null;
  /**
   * URL firmada del adjunto, puesta en el SERVIDOR al leer la página
   * (`conUrlsFirmadas`). No es columna: los mensajes que llegan por Realtime
   * no la traen y la burbuja la pide en el navegador.
   */
  attachment_url?: string | null;
}

export type PostMessageResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export type MarkReadResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

/** Columnas de siempre; las del adjunto (fotos y audios) se piden aparte. */
const COLUMNAS_BASE =
  "id, athlete_id, assignment_id, sender_user_id, sender_role, body, created_at, read_at, broadcast_id";
const COLUMNAS_ADJUNTO =
  "attachment_path, attachment_kind, attachment_mime, attachment_bytes, attachment_duration_s";

/** Una fila sin adjunto (BD sin la migración de adjuntos, o mensaje de texto). */
const SIN_ADJUNTO: CamposAdjunto = {
  attachment_path: null,
  attachment_kind: null,
  attachment_mime: null,
  attachment_bytes: null,
  attachment_duration_s: null,
};

/** `undefined_column` de Postgres: la migración de adjuntos aún no está aplicada. */
function faltaColumnaDeAdjunto(error: { code?: string; message?: string }): boolean {
  return error.code === "42703" || /attachment_/i.test(error.message ?? "");
}

/**
 * Cuántos mensajes trae cada página del hilo. La pantalla abre con los últimos
 * `MENSAJES_POR_PAGINA` y «Ver mensajes anteriores» pide la página de antes
 * (cursor `created_at` + `id` del más antiguo que ya se ve). Antes se leía el
 * hilo ENTERO en cada visita (14-nov-2026, informe de carga).
 */
export const MENSAJES_POR_PAGINA = 40;

/** El mensaje más antiguo que ya se ve: de ahí hacia atrás va la página siguiente. */
export interface CursorDelHilo {
  created_at: string;
  id: string;
}

export type FetchMessagesResult =
  | {
      ok: true;
      /** En orden de creación (el más antiguo primero). */
      messages: ChannelMessage[];
      /** Quedan mensajes más antiguos que el primero de `messages`. */
      hayAnteriores: boolean;
    }
  | { ok: false; error: string };

/**
 * De las filas leídas en orden DESCENDENTE (`tamano + 1` como mucho) a la
 * página que se pinta: las `tamano` más recientes en orden ascendente, y si
 * había una de más (`hayAnteriores`). Pura.
 */
export function paginaDelHilo<T>(filasDesc: readonly T[], tamano: number): { filas: T[]; hayAnteriores: boolean } {
  const hayAnteriores = filasDesc.length > tamano;
  return { filas: filasDesc.slice(0, tamano).reverse(), hayAnteriores };
}

/**
 * El filtro PostgREST «estrictamente antes del cursor» en el orden
 * (`created_at` desc, `id` desc): misma fecha y menor id también cuenta, para
 * que dos mensajes del mismo instante no se salten ni se repitan. Pura.
 */
export function filtroAntesDe(cursor: CursorDelHilo): string {
  const t = `"${cursor.created_at}"`;
  return `created_at.lt.${t},and(created_at.eq.${t},id.lt.${cursor.id})`;
}

/**
 * Una página del canal del atleta: los `MENSAJES_POR_PAGINA` más recientes o,
 * con `antesDe`, los de justo antes de ese mensaje. Se devuelven en orden de
 * creación.
 *
 * RLS `cam_athlete_read` (`fn_athlete_is_self`) garantiza que solo llegan
 * filas de este atleta — la query no necesita filtro explícito.
 *
 * Devuelve `{ ok: true, messages, hayAnteriores }` o `{ ok: false, error }`.
 */
export async function fetchChannelMessages(
  athleteId: string,
  antesDe?: CursorDelHilo | null,
): Promise<FetchMessagesResult> {
  if (!athleteId) {
    return { ok: false, error: "athleteId requerido" };
  }

  const supabase = await createClient();

  // La RLS del atleta (`cam_athlete_read`) filtra por `fn_athlete_is_self`,
  // que comprueba `athletes.user_id = auth.uid()`. El `eq` explícito en
  // `athlete_id` actúa como estrechamiento de índice (usa `cam_channel_idx`),
  // no como guarda de seguridad — esa ya la pone la BD. Se pide UNA fila de
  // más para saber si quedan anteriores sin otra consulta de recuento.
  const pedir = (columnas: string) => {
    let q = supabase
      .from("coach_athlete_messages")
      .select(columnas)
      .eq("athlete_id", athleteId);
    if (antesDe) q = q.or(filtroAntesDe(antesDe));
    return q
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(MENSAJES_POR_PAGINA + 1);
  };

  let { data, error } = await pedir(`${COLUMNAS_BASE}, ${COLUMNAS_ADJUNTO}`);

  // Despliegue antes que la migración: sin las columnas del adjunto el chat
  // sigue funcionando como hasta ahora en vez de caerse entero.
  if (error && faltaColumnaDeAdjunto(error)) {
    ({ data, error } = await pedir(COLUMNAS_BASE));
  }

  if (error) {
    console.error("[fetchChannelMessages]", error);
    return { ok: false, error: error.message };
  }

  type Fila = Omit<ChannelMessage, keyof CamposAdjunto> & Partial<CamposAdjunto>;
  const { filas, hayAnteriores } = paginaDelHilo((data ?? []) as unknown as Fila[], MENSAJES_POR_PAGINA);
  const messages = filas.map((f) => ({ ...SIN_ADJUNTO, ...f }));
  return { ok: true, messages: await conUrlsFirmadas(supabase, messages), hayAnteriores };
}

/**
 * Firma en el SERVIDOR, en UNA petición a Storage para toda la página
 * (`createSignedUrls`), las fotos y audios de `messages` y deja la URL en
 * `attachment_url`. Antes cada burbuja la pedía desde el navegador al hidratar
 * —una petición por adjunto, y la foto era un esqueleto hasta que bajaba el
 * cliente de Supabase—. Si la firma falla, los mensajes salen sin URL y la
 * burbuja la pide como antes (no se pierde nada).
 */
async function conUrlsFirmadas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  messages: ChannelMessage[],
): Promise<ChannelMessage[]> {
  const rutas = [...new Set(messages.map((m) => m.attachment_path).filter((p): p is string => !!p))];
  if (rutas.length === 0) return messages;
  const { data, error } = await supabase.storage.from(BUCKET_ADJUNTOS).createSignedUrls(rutas, SEGUNDOS_URL_FIRMADA);
  if (error || !data) {
    console.error("[fetchChannelMessages.firmar]", error?.message);
    return messages;
  }
  const porRuta = new Map<string, string>();
  for (const d of data) if (d.path && d.signedUrl && !d.error) porRuta.set(d.path, d.signedUrl);
  return messages.map((m) =>
    m.attachment_path && porRuta.has(m.attachment_path) ? { ...m, attachment_url: porRuta.get(m.attachment_path)! } : m,
  );
}

/**
 * Devuelve cuántos mensajes del coach están sin leer por el atleta.
 *
 * Se usa para el badge de la pestaña Coach. Cuenta solo filas
 * `sender_role='coach' AND read_at IS NULL`, que son las que afectan al badge
 * del atleta (definición exacta de la spec §4).
 */
export async function fetchUnreadCount(athleteId: string): Promise<number> {
  if (!athleteId) return 0;

  const supabase = await createClient();
  const { count, error } = await supabase
    .from("coach_athlete_messages")
    .select("id", { count: "exact", head: true })
    .eq("athlete_id", athleteId)
    .eq("sender_role", "coach")
    .is("read_at", null);

  if (error) {
    console.error("[fetchUnreadCount]", error);
    return 0;
  }
  return count ?? 0;
}

/**
 * El atleta envía un mensaje al canal.
 *
 * SUPERFICIE ÚNICA DE ESCRITURA: RPC `athlete_post_message` (SECURITY
 * DEFINER). No hay policy de INSERT directa para el atleta — es a propósito
 * para que `sender_role` nunca lo pueda fijar el cliente.
 *
 * Desde la migración 20260808120000, `p_assignment_id` es opcional (F2):
 * NULL = mensaje suelto del hilo general.
 *
 * Devuelve `{ ok: true, id }` con el UUID de la fila creada, o
 * `{ ok: false, error }` con el mensaje de la excepción de Postgres.
 */
export async function postMessage(
  athleteId: string,
  body: string,
  assignmentId?: string | null,
  adjunto?: AdjuntoSubido | null,
): Promise<PostMessageResult> {
  if (!athleteId) {
    return { ok: false, error: "athleteId requerido" };
  }
  const trimmed = body.trim();
  // Un mensaje con foto o audio puede ir sin texto; uno sin adjunto, no.
  if ((trimmed.length === 0 && !adjunto) || trimmed.length > 2000) {
    return { ok: false, error: "El mensaje no puede estar vacío ni superar 2000 caracteres." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("athlete_post_message", {
    p_athlete_id: athleteId,
    p_body: trimmed,
    p_assignment_id: assignmentId ?? null,
    // Los parámetros del adjunto solo viajan si hay adjunto: un mensaje de
    // texto llama a la RPC exactamente igual que antes de la migración.
    ...(adjunto
      ? {
          p_attachment_path: adjunto.path,
          p_attachment_kind: adjunto.kind,
          p_attachment_mime: adjunto.mime,
          p_attachment_bytes: adjunto.bytes,
          p_attachment_duration_s: adjunto.durationS ?? undefined,
        }
      : {}),
  });

  if (error) {
    console.error("[postMessage]", error);
    return { ok: false, error: error.message };
  }

  // La RPC devuelve el UUID de la fila creada como string.
  return { ok: true, id: String(data) };
}

/**
 * Marca como leídos todos los mensajes del canal (anclados y sueltos).
 *
 * Solo se debe llamar cuando hay algo sin leer — no escribe en BD si ya está
 * todo leído (la RPC hace UPDATE con WHERE `read_at IS NULL`, así que si no
 * hay filas que cumplan la condición, `row_count = 0` y devuelve 0, sin
 * escribir nada).
 *
 * Devuelve `{ ok: true, count }` con cuántas filas se marcaron, o
 * `{ ok: false, error }`.
 */
export async function markChannelRead(
  athleteId: string,
): Promise<MarkReadResult> {
  if (!athleteId) {
    return { ok: false, error: "athleteId requerido" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("athlete_mark_channel_read", {
    p_athlete_id: athleteId,
  });

  if (error) {
    console.error("[markChannelRead]", error);
    return { ok: false, error: error.message };
  }

  return { ok: true, count: Number(data ?? 0) };
}
