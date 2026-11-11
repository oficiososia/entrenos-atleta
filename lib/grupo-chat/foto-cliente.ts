/**
 * Subir una FOTO al chat del grupo desde el navegador del atleta: se reduce y
 * se limpia de EXIF con `comprimirFoto` (la misma del chat con el entrenador)
 * y se sube con su sesión a `grupo-adjuntos/<group_id>/chat/<uuid>.jpg` (la
 * policy `grupo_adjuntos_insert_miembro` solo deja su grupo y esa carpeta).
 * La action después solo la ENLAZA (y la base comprueba que existe).
 */

import { comprimirFoto, ErrorDeAdjunto } from "@/lib/athlete/chat-adjuntos-cliente";
import { BUCKET_CHAT, MAX_BYTES_FOTO } from "@/lib/grupo-chat/contrato";
import { rutaDeFoto, type FotoDelChat } from "@/lib/grupo-chat/validar";
import { createClient } from "@/lib/supabase/client";

export async function subirFotoAlGrupo(groupId: string, archivo: File): Promise<FotoDelChat> {
  const { blob, mime } = await comprimirFoto(archivo);
  if (mime !== "image/jpeg") throw new ErrorDeAdjunto("Solo fotos.");
  if (blob.size > MAX_BYTES_FOTO) throw new ErrorDeAdjunto("La foto pesa demasiado (2 MB como mucho).");
  const path = rutaDeFoto(groupId, crypto.randomUUID(), "image/jpeg");
  const { error } = await createClient()
    .storage.from(BUCKET_CHAT)
    .upload(path, blob, { contentType: "image/jpeg", cacheControl: "3600", upsert: false });
  if (error) {
    console.error("[subirFotoAlGrupo]", error.message);
    throw new ErrorDeAdjunto("No se pudo subir la foto. Inténtalo de nuevo.");
  }
  return { path, mime: "image/jpeg", bytes: blob.size };
}
