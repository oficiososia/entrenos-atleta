import "server-only";

/**
 * EL AVISO PUSH de un mensaje que escribe un ATLETA en el chat del grupo
 * (spec `entrenos-online/docs/specs/grupo-chat/DISENO.md` §5.1). Lo manda el
 * SERVIDOR de Nexo, después de responder (`after()`), por el camino del
 * secreto de Nexo (`GRUPO_PUSH_DB_SECRET`, el mismo de los aplausos,
 * `lib/grupo-social/avisos.ts`): `grupo_push_destinos_chat` con el secreto y
 * el user id de la sesión, que la base exige que sea el AUTOR del mensaje. Así
 * los endpoints de un compañero nunca llegan al navegador.
 *
 * A quién y cuántas veces lo decide la base: solo a quien tiene avisos
 * «todo», como mucho uno cada 30 min por grupo, nunca al autor. El texto, el
 * del contrato común (`avisoDelChatDelGrupo`, espejo). Las caducadas, con
 * `grupo_push_soltar` y el mismo secreto.
 *
 * Nunca lanza; sin claves VAPID o sin el secreto, no hace nada.
 * Quién lo llama: `app/(app)/grupo/chat/actions.ts`.
 */

import { after } from "next/server";

import { avisoDelChatDelGrupo, RPC_CHAT } from "@/lib/grupo-chat/contrato";
import { RPC_GRUPO } from "@/lib/grupo-social/contrato";
import { leerSecretoDelGrupo, type RpcLike } from "@/lib/grupo-social/avisos";
import { readVapidConfig } from "@/lib/push/config";
import { enviarAviso, esDestinoPush } from "@/lib/push/emisor";

interface FilaDestino {
  grupo_nombre?: string | null;
  autor_nombre?: string | null;
  cuerpo?: string | null;
  con_foto?: boolean | null;
  es_sistema?: boolean | null;
}

export async function avisarDelMensaje(supabase: RpcLike, mensajeId: string, secreto: string, autorUserId: string): Promise<void> {
  try {
    const { data, error } = await supabase.rpc(RPC_CHAT.pushDestinos, {
      p_mensaje_id: mensajeId,
      p_secreto: secreto,
      p_autor_user_id: autorUserId,
    });
    if (error) {
      console.error("[grupo-chat] grupo_push_destinos_chat", error.code ?? "", error.message);
      return;
    }
    const filas: unknown[] = Array.isArray(data) ? data : [];
    const destinos = filas.filter(esDestinoPush);
    if (destinos.length === 0) return;
    const f = filas[0] as FilaDestino;
    const payload = avisoDelChatDelGrupo({
      grupoNombre: f.grupo_nombre,
      autorNombre: f.autor_nombre,
      cuerpo: f.cuerpo ?? "",
      conFoto: f.con_foto === true,
      esSistema: f.es_sistema === true,
    });
    if (payload.body === "") return;
    await enviarAviso(destinos, payload, async (endpoint) => {
      const { error: e } = await supabase.rpc(RPC_GRUPO.pushSoltar, { p_endpoint: endpoint, p_secreto: secreto });
      if (e) throw new Error(e.message ?? "grupo_push_soltar");
    });
  } catch (e) {
    console.error("[grupo-chat] aviso", e);
  }
}

/** Después de responder. Sin VAPID, sin secreto o sin usuario, nada. Nunca lanza. */
export function programarAvisoDelMensaje(
  supabase: RpcLike,
  mensajeId: string,
  autorUserId: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): void {
  if (!readVapidConfig(env) || !autorUserId) return;
  const secreto = leerSecretoDelGrupo(env);
  if (!secreto) return;
  const job = () => avisarDelMensaje(supabase, mensajeId, secreto, autorUserId);
  try {
    after(job);
  } catch {
    void job();
  }
}
