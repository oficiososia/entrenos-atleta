/**
 * Adjuntos del chat coach↔atleta (fotos y audios): contrato COMPARTIDO y PURO.
 *
 * Lo importan los tres lados sin arrastrar dependencias (ni `window`, ni
 * Supabase): el compositor y las burbujas (cliente), la server action
 * `sendMessage` (valida) y `lib/athlete/messages.ts` (pasa los campos a la
 * RPC). Es el ÚNICO sitio donde viven el bucket, los topes y las listas de
 * tipos; el cliente que sube y firma está en `chat-adjuntos-cliente.ts`.
 *
 * El contrato de BD lo fija la migración del repo del entrenador:
 *  · columnas nulas `attachment_path|kind|mime|bytes|duration_s` en
 *    `coach_athlete_messages` (un mensaje con adjunto puede llevar `body = ''`);
 *  · bucket PRIVADO `chat-adjuntos`, ≤ 10 MB, ruta `{athlete_id}/{uuid}.{ext}`.
 * Si cambia allí, cambia aquí; no se reinterpreta.
 */

import { z } from "zod";

export const BUCKET_ADJUNTOS = "chat-adjuntos";

/** Tope de un fichero (el del bucket). */
export const MAX_BYTES_ADJUNTO = 10 * 1024 * 1024;

/** Tope de un audio: 5 min. */
export const MAX_SEGUNDOS_AUDIO = 5 * 60;

/** Lado largo al que se comprime una foto antes de subirla. */
export const LADO_MAX_FOTO = 1600;

/** Cuánto vive una URL firmada (segundos). */
export const SEGUNDOS_URL_FIRMADA = 60 * 60;

export type TipoAdjunto = "image" | "audio";

/** mime base → extensión de la ruta. Es también la lista blanca de tipos. */
const EXTENSION_POR_MIME: Record<string, { tipo: TipoAdjunto; ext: string }> = {
  "image/jpeg": { tipo: "image", ext: "jpg" },
  "image/png": { tipo: "image", ext: "png" },
  "image/webp": { tipo: "image", ext: "webp" },
  "image/heic": { tipo: "image", ext: "heic" },
  "audio/webm": { tipo: "audio", ext: "webm" },
  "audio/mp4": { tipo: "audio", ext: "m4a" },
  "audio/mpeg": { tipo: "audio", ext: "mp3" },
  "audio/ogg": { tipo: "audio", ext: "ogg" },
  "audio/aac": { tipo: "audio", ext: "aac" },
};

/** Un adjunto ya subido a Storage, listo para colgarlo de un mensaje. */
export interface AdjuntoSubido {
  path: string;
  kind: TipoAdjunto;
  mime: string;
  bytes: number;
  /** Solo audio. */
  durationS: number | null;
}

/** Los campos del adjunto tal y como vienen en la fila del mensaje. */
export interface CamposAdjunto {
  attachment_path: string | null;
  attachment_kind: TipoAdjunto | null;
  attachment_mime: string | null;
  attachment_bytes: number | null;
  attachment_duration_s: number | null;
}

/** `audio/webm;codecs=opus` → `audio/webm` (minúsculas, sin parámetros). */
export function mimeBase(mime: string): string {
  return (mime.split(";")[0] ?? "").trim().toLowerCase();
}

export function esMimeAdjuntoValido(mime: string, tipo?: TipoAdjunto): boolean {
  const e = EXTENSION_POR_MIME[mimeBase(mime)];
  return !!e && (tipo === undefined || e.tipo === tipo);
}

/** Extensión de la ruta para un mime (ya validado), o `null`. */
export function extensionDeMime(mime: string): string | null {
  return EXTENSION_POR_MIME[mimeBase(mime)]?.ext ?? null;
}

/** `{athleteId}/{uuid}.{ext}` para un mime permitido; `null` si no lo es. */
export function rutaDeAdjunto(athleteId: string, uuid: string, mime: string): string | null {
  const ext = extensionDeMime(mime);
  return ext ? `${athleteId}/${uuid}.${ext}` : null;
}

/** `{uuid}.{ext}`, sin subcarpetas. */
const NOMBRE_DE_FICHERO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$/;

/**
 * ¿La ruta es de ESTE atleta y tiene la forma `{athleteId}/{uuid}.{ext}`?
 * Es la guarda de la action: el cliente nunca puede colgar de su mensaje un
 * fichero de otra carpeta (la RLS del bucket ya lo impediría subir, pero la
 * referencia vive en la fila y esa la escribe la RPC).
 */
export function esRutaDelAtleta(path: string, athleteId: string): boolean {
  if (!athleteId || athleteId.includes("/")) return false;
  const carpeta = `${athleteId}/`;
  return path.startsWith(carpeta) && NOMBRE_DE_FICHERO.test(path.slice(carpeta.length));
}

/** Validación de servidor de lo que llega del cliente. */
export function esquemaAdjunto(athleteId: string) {
  return z
    .object({
      path: z.string().min(1).max(200),
      kind: z.enum(["image", "audio"]),
      mime: z.string().min(1).max(100),
      bytes: z.number().int().positive().max(MAX_BYTES_ADJUNTO),
      durationS: z.number().int().min(0).max(MAX_SEGUNDOS_AUDIO + 5).nullable(),
    })
    .superRefine((a, ctx) => {
      if (!esRutaDelAtleta(a.path, athleteId)) {
        ctx.addIssue({ code: "custom", message: "ruta fuera de tu carpeta", path: ["path"] });
      }
      if (!esMimeAdjuntoValido(a.mime, a.kind)) {
        ctx.addIssue({ code: "custom", message: "tipo no permitido", path: ["mime"] });
      } else if (!a.path.endsWith(`.${extensionDeMime(a.mime)}`)) {
        ctx.addIssue({ code: "custom", message: "extensión y tipo no coinciden", path: ["path"] });
      }
      if (a.kind === "image" && a.durationS !== null) {
        ctx.addIssue({ code: "custom", message: "una foto no tiene duración", path: ["durationS"] });
      }
    })
    .transform((a): AdjuntoSubido => ({ ...a, mime: mimeBase(a.mime) }));
}

/**
 * Tamaño de una foto reducida para que su lado largo no pase de `max`
 * (nunca amplía). Redondea al píxel.
 */
export function dimensionesReducidas(
  ancho: number,
  alto: number,
  max: number = LADO_MAX_FOTO,
): { ancho: number; alto: number } {
  const lado = Math.max(ancho, alto);
  if (!(lado > max)) return { ancho, alto };
  const k = max / lado;
  return { ancho: Math.max(1, Math.round(ancho * k)), alto: Math.max(1, Math.round(alto * k)) };
}

/**
 * El formato de grabación. Primero MP4/AAC: es el que reproduce cualquier
 * Safari (el entrenador puede estar en un iPad) y lo graba Chrome reciente;
 * WebM/Opus solo se usa si el navegador no sabe MP4. Devuelve `""` si no sabe
 * ninguno (el navegador elegirá el suyo y se leerá del `blob.type`).
 */
export function elegirMimeDeGrabacion(admite: (mime: string) => boolean): string {
  const candidatos = [
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  return candidatos.find((m) => admite(m)) ?? "";
}

/** `75` → `1:15`. */
export function formatearDuracion(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** ¿Este mensaje lleva adjunto utilizable (ruta + tipo conocido)? */
export function tieneAdjunto(m: Pick<CamposAdjunto, "attachment_path" | "attachment_kind">): boolean {
  return !!m.attachment_path && (m.attachment_kind === "image" || m.attachment_kind === "audio");
}
