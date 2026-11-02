import "server-only";

/**
 * LOS AVISOS PUSH del grupo que salen de Nexo: tras aplaudir o comentar, pide
 * a la base a quién avisar (`grupo_push_destinos_item`) y lo manda con
 * `lib/push/emisor.ts`. Las suscripciones caducadas (404/410) se sueltan con
 * `grupo_push_soltar`.
 *
 * El camino del SECRETO: las dos RPC solo responden a quien trae el secreto
 * `grupo_push` (`GRUPO_PUSH_DB_SECRET`), PROPIO de Nexo: desde
 * 20261102210000_grupo_social_validador2.sql ya no vale el `grupo_cron` del
 * cron del entrenador (Nexo no lo tiene); el atleta con su JWT y sin secreto
 * recibe 42501. Por eso esto
 * corre SOLO en el servidor (`after()` de la server action) y el secreto nunca
 * llega al navegador. Con el secreto, la base no puede fiarse de `auth.uid()`
 * para saber quién actuó: se le pasa `p_autor_user_id` (el usuario de la
 * sesión que acaba de aplaudir o comentar) y ella comprueba que ACABA de
 * hacerlo, agrupa (aplausos: máx. uno cada 3 h; comentarios: máx. uno por
 * autor→dueño cada 10 min, y cada comentario da destinos UNA vez) y apunta el
 * aviso. Cero filas = no se envía nada.
 *
 * El título del ítem del aviso de comentario lo pone la base (`titulo_item`):
 * nada que escriba el cliente acaba en el móvil de otro.
 *
 * REGLAS: nunca hace fallar el aplauso ni el comentario (corre con `after()`
 * DESPUÉS de responder y captura todo); sin claves VAPID o sin el secreto, ni
 * consulta (un aviso en el log UNA vez por proceso). Un 42501 con el secreto
 * puesto es configuración rota (secreto distinto del de la base): se registra
 * como tal, no se traga.
 *
 * Quién lo llama: `app/(app)/grupo/actions.ts`.
 */

import { after } from "next/server";

import { avisoDeAplausos, avisoDeComentario } from "@/lib/grupo-social/avisos-texto";
import { RPC_GRUPO, type FilaDestinoPush, type ItemTipo } from "@/lib/grupo-social/contrato";
import { nombreDelItem } from "@/lib/grupo-social/pantalla";
import { readVapidConfig } from "@/lib/push/config";
import { avisarSinClavesUnaVez, enviarAviso, esDestinoPush } from "@/lib/push/emisor";

/** Lo mínimo del cliente de Supabase (el de la sesión del atleta). */
export interface RpcLike {
  rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{
    data: unknown;
    error: { message?: string | null; code?: string | null } | null;
  }>;
}

export type MotivoAviso = { motivo: "aplauso" } | { motivo: "comentario"; comentario: string };

/** Quién actuó y con qué secreto se pide a la base. */
export interface Credencial {
  /** `GRUPO_PUSH_DB_SECRET`: solo servidor. */
  secreto: string;
  /** El user id de la sesión que acaba de aplaudir o comentar. */
  autorUserId: string;
}

/** Una fila de `grupo_push_destinos_item` (el contrato nuevo añade `titulo_item`). */
type FilaDestinoItem = Partial<FilaDestinoPush> & { titulo_item?: string | null };

type EnvLike = Record<string, string | undefined>;

/** El secreto `grupo_push` del entorno, o `null` si no está. */
export function leerSecretoDelGrupo(env: EnvLike = process.env): string | null {
  return env.GRUPO_PUSH_DB_SECRET?.trim() || null;
}

let avisadoSinSecreto = false;

/** Como sin VAPID: UNA vez por proceso, no en cada aplauso. */
function avisarSinSecretoUnaVez(): void {
  if (avisadoSinSecreto) return;
  avisadoSinSecreto = true;
  console.warn("[grupo] Sin GRUPO_PUSH_DB_SECRET: Nexo no enviará avisos del grupo (aplausos, comentarios).");
}

function registrarError(fn: string, error: { message?: string | null; code?: string | null }): void {
  if (error.code === "42501") {
    console.error(
      `[grupo] ${fn} rechazó la llamada (42501): ¿GRUPO_PUSH_DB_SECRET distinto del secreto grupo_push de la base, o la acción ya no consta?`,
      error.message,
    );
    return;
  }
  console.error(`[grupo] ${fn}`, error.code ?? "", error.message);
}

/** Pide los destinos y manda el aviso. No lanza. */
export async function avisarDelGrupo(
  supabase: RpcLike,
  itemTipo: ItemTipo,
  itemId: string,
  que: MotivoAviso,
  cred: Credencial,
): Promise<void> {
  try {
    const { data, error } = await supabase.rpc(RPC_GRUPO.pushDestinosItem, {
      p_item_tipo: itemTipo,
      p_item_id: itemId,
      p_motivo: que.motivo,
      p_secreto: cred.secreto,
      p_autor_user_id: cred.autorUserId,
    });
    if (error) {
      registrarError("grupo_push_destinos_item", error);
      return;
    }
    const filas = (Array.isArray(data) ? data : []) as FilaDestinoItem[];
    const destinos = filas.filter(esDestinoPush);
    // Cero filas = nada que enviar (agrupado en la base, ya avisado, o sin dispositivos).
    if (destinos.length === 0) return;
    const primera = filas[0]!;
    const payload =
      que.motivo === "aplauso"
        ? avisoDeAplausos(primera.autores, primera.total_autores)
        : avisoDeComentario(
            primera.autores?.[0],
            nombreDelItem(itemTipo, typeof primera.titulo_item === "string" ? primera.titulo_item : null),
            que.comentario,
          );

    await enviarAviso(destinos, payload, async (endpoint) => {
      const { error: e } = await supabase.rpc(RPC_GRUPO.pushSoltar, { p_endpoint: endpoint, p_secreto: cred.secreto });
      if (e) {
        registrarError("grupo_push_soltar", e);
        throw new Error(e.message ?? "grupo_push_soltar");
      }
    });
  } catch (error) {
    console.error("[grupo] aviso", error);
  }
}

/**
 * Programa el aviso para DESPUÉS de responder (`after()`). Fuera de una
 * petición (tests, scripts) `after` lanza: entonces se lanza sin esperar.
 * Nunca lanza hacia quien llama. Sin VAPID, sin secreto o sin usuario, no
 * hace nada.
 */
export function programarAvisoDelGrupo(
  supabase: RpcLike,
  itemTipo: ItemTipo,
  itemId: string,
  que: MotivoAviso,
  autorUserId: string | null | undefined,
  env: EnvLike = process.env,
): void {
  if (!readVapidConfig(env)) {
    avisarSinClavesUnaVez();
    return;
  }
  const secreto = leerSecretoDelGrupo(env);
  if (!secreto) {
    avisarSinSecretoUnaVez();
    return;
  }
  if (!autorUserId) return;
  const job = () => avisarDelGrupo(supabase, itemTipo, itemId, que, { secreto, autorUserId });
  try {
    after(job);
  } catch {
    void job();
  }
}
