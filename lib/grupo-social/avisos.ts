import "server-only";

/**
 * LOS AVISOS PUSH del grupo que salen de Nexo: tras aplaudir o comentar, pide
 * a la base a quién avisar (`grupo_push_destinos_item`, que comprueba que
 * quien llama ACABA de hacerlo, agrupa los aplausos —máx. uno cada 3 h— y
 * apunta el aviso) y lo manda con `lib/push/emisor.ts`. Las suscripciones
 * caducadas (404/410) se sueltan con `grupo_push_soltar`.
 *
 * REGLAS: nunca hace fallar el aplauso ni el comentario (corre con `after()`
 * DESPUÉS de responder y captura todo); sin claves VAPID, ni consulta.
 *
 * Quién lo llama: `app/(app)/grupo/actions.ts`.
 */

import { after } from "next/server";

import { avisoDeAplausos, avisoDeComentario } from "@/lib/grupo-social/avisos-texto";
import { RPC_GRUPO, type FilaDestinoPush, type ItemTipo } from "@/lib/grupo-social/contrato";
import { readVapidConfig } from "@/lib/push/config";
import { avisarSinClavesUnaVez, enviarAviso, esDestinoPush } from "@/lib/push/emisor";

/** Lo mínimo del cliente de Supabase (el de la sesión del atleta). */
export interface RpcLike {
  rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{
    data: unknown;
    error: { message?: string | null; code?: string | null } | null;
  }>;
}

export type MotivoAviso =
  | { motivo: "aplauso" }
  | { motivo: "comentario"; nombreDelItem: string; comentario: string };

/** Pide los destinos y manda el aviso. No lanza. */
export async function avisarDelGrupo(
  supabase: RpcLike,
  itemTipo: ItemTipo,
  itemId: string,
  que: MotivoAviso,
): Promise<void> {
  try {
    const { data, error } = await supabase.rpc(RPC_GRUPO.pushDestinosItem, {
      p_item_tipo: itemTipo,
      p_item_id: itemId,
      p_motivo: que.motivo,
    });
    if (error) {
      console.error("[grupo] grupo_push_destinos_item", error.message);
      return;
    }
    const filas = (Array.isArray(data) ? data : []) as Partial<FilaDestinoPush>[];
    const destinos = filas.filter(esDestinoPush);
    // Cero filas = no hay nada que enviar (dentro de la ventana de aplausos, o sin dispositivos).
    if (destinos.length === 0) return;
    const primera = filas[0]!;
    const payload =
      que.motivo === "aplauso"
        ? avisoDeAplausos(primera.autores, primera.total_autores)
        : avisoDeComentario(primera.autores?.[0], que.nombreDelItem, que.comentario);

    await enviarAviso(destinos, payload, async (endpoint) => {
      const { error: e } = await supabase.rpc(RPC_GRUPO.pushSoltar, { p_endpoint: endpoint });
      if (e) throw new Error(e.message ?? "grupo_push_soltar");
    });
  } catch (error) {
    console.error("[grupo] aviso", error);
  }
}

/**
 * Programa el aviso para DESPUÉS de responder (`after()`). Fuera de una
 * petición (tests, scripts) `after` lanza: entonces se lanza sin esperar.
 * Nunca lanza hacia quien llama.
 */
export function programarAvisoDelGrupo(
  supabase: RpcLike,
  itemTipo: ItemTipo,
  itemId: string,
  que: MotivoAviso,
): void {
  if (!readVapidConfig()) {
    avisarSinClavesUnaVez();
    return;
  }
  const job = () => avisarDelGrupo(supabase, itemTipo, itemId, que);
  try {
    after(job);
  } catch {
    void job();
  }
}
