import "server-only";

/**
 * LAS ESCRITURAS del atleta en la sección social: sus tres consentimientos,
 * aplaudir / quitar el aplauso, comentar y borrar su comentario. Cada una es
 * UNA RPC SECURITY DEFINER (`contrato.ts`) que vuelve a comprobarlo todo en
 * la base (que ve el ítem, que no es suyo, que es mayor de edad…); aquí se
 * valida la entrada y se traduce el error a algo que se pueda leer.
 *
 * Quién lo llama: `app/(app)/grupo/actions.ts` (fino: sesión, esto y el aviso).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { RPC_GRUPO, motivoDelError, type ItemTipo, type MotivoDeError } from "@/lib/grupo-social/contrato";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";

type Supa = Pick<SupabaseClient, "rpc">;

export type Escritura<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const MENSAJES: Partial<Record<MotivoDeError, string>> = {
  sin_sesion: "Tu sesión ha caducado. Vuelve a entrar.",
  sin_grupo: "Ya no estás en ningún grupo.",
  sin_atleta: "Tu cuenta no está vinculada a un atleta.",
  sin_consentimiento: "Para esto tienes que compartir tus entrenos con tu grupo.",
  menor: "Los menores de 16 años no pueden participar en el grupo.",
  no_visible: "Ese entreno ya no está visible.",
  solo_atletas: "Solo los atletas pueden aplaudir.",
  propio: "No puedes aplaudirte a ti mismo.",
  texto_no_valido: `El comentario tiene que tener entre 1 y ${PARAMETROS_GRUPO_SOCIAL.maxComentario} caracteres.`,
  version_no_valida: "No se pudo guardar: recarga la página e inténtalo otra vez.",
};

/** El texto de un error de estas RPC para la pantalla (genérico si no es de los conocidos). */
export function mensajeDeError(error: { message?: string | null }, generico: string): string {
  const motivo = motivoDelError(error);
  return (motivo && MENSAJES[motivo]) ?? generico;
}

export async function guardarAjustes(
  supabase: Supa,
  athleteId: string,
  ajustes: { comparteEntrenos: boolean; comparteInsignias: boolean; enRankings: boolean },
): Promise<Escritura> {
  const { error } = await supabase.rpc(RPC_GRUPO.guardarAjustes, {
    p_comparte_entrenos: ajustes.comparteEntrenos,
    p_comparte_insignias: ajustes.comparteInsignias,
    p_en_rankings: ajustes.enRankings,
    // La versión del texto que ha leído: también al decir que no, para no volver a preguntarle.
    p_version: PARAMETROS_GRUPO_SOCIAL.versionConsentimiento,
    p_athlete_id: athleteId,
  });
  if (error) {
    console.error("[grupo] grupo_guardar_ajustes", error.message);
    return { ok: false, error: mensajeDeError(error, "No se pudo guardar. Inténtalo de nuevo.") };
  }
  return { ok: true };
}

export async function aplaudir(supabase: Supa, tipo: ItemTipo, id: string): Promise<Escritura<{ aplausos: number }>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.aplaudir, { p_item_tipo: tipo, p_item_id: id });
  if (error) {
    console.error("[grupo] grupo_aplaudir", error.message);
    return { ok: false, error: mensajeDeError(error, "No se pudo aplaudir. Inténtalo de nuevo.") };
  }
  return { ok: true, aplausos: Number(data) || 0 };
}

export async function quitarAplauso(supabase: Supa, tipo: ItemTipo, id: string): Promise<Escritura<{ aplausos: number }>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.quitarAplauso, { p_item_tipo: tipo, p_item_id: id });
  if (error) {
    console.error("[grupo] grupo_quitar_aplauso", error.message);
    return { ok: false, error: mensajeDeError(error, "No se pudo quitar el aplauso.") };
  }
  return { ok: true, aplausos: Number(data) || 0 };
}

/** El texto de un comentario tal y como se guarda, o `null` si no vale. */
export function cuerpoDeComentario(crudo: unknown): string | null {
  const t = typeof crudo === "string" ? crudo.trim() : "";
  if (t.length < 1 || Array.from(t).length > PARAMETROS_GRUPO_SOCIAL.maxComentario) return null;
  return t;
}

export async function comentar(
  supabase: Supa,
  tipo: ItemTipo,
  id: string,
  cuerpo: string,
): Promise<Escritura<{ id: string }>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.comentar, { p_item_tipo: tipo, p_item_id: id, p_cuerpo: cuerpo });
  if (error || typeof data !== "string") {
    if (error) console.error("[grupo] grupo_comentar", error.message);
    return { ok: false, error: error ? mensajeDeError(error, "No se pudo publicar el comentario.") : "No se pudo publicar el comentario." };
  }
  return { ok: true, id: data };
}

export async function borrarComentario(supabase: Supa, comentarioId: string): Promise<Escritura> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.borrarComentario, { p_comentario_id: comentarioId });
  if (error) {
    console.error("[grupo] grupo_borrar_comentario", error.message);
    return { ok: false, error: mensajeDeError(error, "No se pudo borrar el comentario.") };
  }
  // false = no era suyo o ya estaba borrado: para él, el comentario ya no está.
  if (data !== true) return { ok: false, error: "Ese comentario ya no se puede borrar." };
  return { ok: true };
}
