/**
 * Adjuntos del chat — la parte de NAVEGADOR: comprimir la foto, subir a
 * Storage y firmar la URL con la que se ve o se oye. Usa el cliente Supabase
 * del navegador (`lib/supabase/client.ts`): la subida va directa, sin pasar los
 * bytes por una server action. Lo llaman `components/coach-chat/composer.tsx`
 * (subir) y `components/coach-chat/adjunto-mensaje.tsx` (firmar). El contrato
 * (bucket, topes, tipos, forma de la ruta) está en `chat-adjuntos.ts`.
 */

/**
 * El cliente de Supabase del navegador se pide al usarlo (subir, re-firmar),
 * no al abrir el chat: las fotos y audios del hilo ya llegan firmados del
 * servidor y su código (~240 kB) no hace falta para pintar.
 */
const createClient = () => import("@/lib/supabase/client").then((m) => m.createClient());

import {
  BUCKET_ADJUNTOS,
  LADO_MAX_FOTO,
  MAX_BYTES_ADJUNTO,
  SEGUNDOS_URL_FIRMADA,
  dimensionesReducidas,
  esMimeAdjuntoValido,
  mimeBase,
  rutaDeAdjunto,
  type AdjuntoSubido,
  type TipoAdjunto,
} from "./chat-adjuntos";

/** Fallo con un texto que ya se puede enseñar al atleta. */
export class ErrorDeAdjunto extends Error {}

/**
 * Reduce una foto a ~1600 px de lado largo y la recodifica en JPEG. Aplica la
 * orientación EXIF (sin eso las fotos de móvil salen tumbadas) y pinta un
 * fondo blanco antes (un PNG con transparencia saldría negro en JPEG).
 *
 * Re-dibujarla en un canvas además TIRA los metadatos (EXIF con el GPS de
 * dónde se hizo, el modelo del móvil, la hora). Por eso, si el navegador no
 * sabe descodificarla (un HEIC en Chrome, por ejemplo), NO se sube el original
 * —llevaría ese EXIF—: se rechaza con `FOTO_NO_PREPARABLE`, que el compositor
 * enseña tal cual. Como `prepareImage` del entrenador
 * (`components/messages/attachment-client.ts`, 05395f8f).
 */
export async function comprimirFoto(archivo: File): Promise<{ blob: Blob; mime: string }> {
  try {
    const bitmap = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const { ancho, alto } = dimensionesReducidas(bitmap.width, bitmap.height, LADO_MAX_FOTO);
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    if (!ctx) throw new Error("sin canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", 0.82));
    if (!blob) throw new Error("sin blob");
    return { blob, mime: "image/jpeg" };
  } catch {
    throw new ErrorDeAdjunto(FOTO_NO_PREPARABLE);
  }
}

/** Lo que se le dice a quien elige una foto que el navegador no puede re-codificar. */
export const FOTO_NO_PREPARABLE = "Esta foto no se puede preparar; prueba con otra o haz una captura.";

/**
 * Sube el fichero a `chat-adjuntos/{athleteId}/{uuid}.{ext}` y devuelve lo que
 * hay que pasar a `sendMessage`. El `contentType` va SIN parámetros
 * (`audio/webm`, no `audio/webm;codecs=opus`): el bucket compara con su lista.
 */
export async function subirAdjunto(
  athleteId: string,
  blob: Blob,
  mime: string,
  tipo: TipoAdjunto,
  durationS: number | null,
): Promise<AdjuntoSubido> {
  const base = mimeBase(mime);
  if (!esMimeAdjuntoValido(base, tipo)) {
    throw new ErrorDeAdjunto("Ese tipo de archivo no se puede enviar.");
  }
  if (blob.size > MAX_BYTES_ADJUNTO) {
    throw new ErrorDeAdjunto("El archivo pesa más de 10 MB.");
  }
  if (blob.size === 0) {
    throw new ErrorDeAdjunto("El archivo está vacío.");
  }
  const path = rutaDeAdjunto(athleteId, crypto.randomUUID(), base);
  if (!path) throw new ErrorDeAdjunto("Ese tipo de archivo no se puede enviar.");

  const { error } = await (await createClient())
    .storage.from(BUCKET_ADJUNTOS)
    .upload(path, blob, { contentType: base, cacheControl: "3600", upsert: false });
  if (error) {
    console.error("[subirAdjunto]", error.message);
    throw new ErrorDeAdjunto("No se pudo subir el archivo. Inténtalo de nuevo.");
  }
  return { path, kind: tipo, mime: base, bytes: blob.size, durationS };
}

/* ── URL firmada, con caché ───────────────────────────────────────────────── */

/** Se vuelve a firmar cuando le quedan menos de 5 min. */
const MARGEN_MS = 5 * 60_000;

const firmadas = new Map<string, { url: string; caduca: number }>();
const enVuelo = new Map<string, Promise<string | null>>();

/**
 * URL firmada (~1 h) de un adjunto. Se guarda por ruta mientras no caduque:
 * una burbuja que se desmonta y vuelve a montarse (volver a la pestaña) no
 * pide otra. Devuelve `null` si no se pudo firmar (el llamador pinta un
 * hueco con «no se pudo cargar»).
 */
export function urlFirmadaDe(path: string): Promise<string | null> {
  const guardada = firmadas.get(path);
  if (guardada && guardada.caduca - Date.now() > MARGEN_MS) return Promise.resolve(guardada.url);

  const previa = enVuelo.get(path);
  if (previa) return previa;

  const pedida = (async () => {
    try {
      const { data, error } = await (await createClient())
        .storage.from(BUCKET_ADJUNTOS)
        .createSignedUrl(path, SEGUNDOS_URL_FIRMADA);
      if (error || !data?.signedUrl) {
        console.error("[urlFirmadaDe]", error?.message);
        return null;
      }
      firmadas.set(path, { url: data.signedUrl, caduca: Date.now() + SEGUNDOS_URL_FIRMADA * 1000 });
      return data.signedUrl;
    } catch (e) {
      console.error("[urlFirmadaDe]", e);
      return null;
    } finally {
      enVuelo.delete(path);
    }
  })();
  enVuelo.set(path, pedida);
  return pedida;
}
