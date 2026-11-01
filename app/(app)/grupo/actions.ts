"use server";

/**
 * Las acciones de `/grupo`. FINAS: sesión del atleta, validar la entrada,
 * delegar en `lib/grupo-social/` (lecturas, escrituras, avisos) y, tras un
 * aplauso o un comentario, programar el aviso push con `after()` (nunca
 * retrasa ni hace fallar la respuesta). El aviso va por el camino del secreto
 * (`GRUPO_CRON_DB_SECRET`, `lib/grupo-social/avisos.ts`): solo servidor.
 *
 * Sin `revalidatePath` en aplausos y comentarios: la pantalla es optimista y
 * ya pinta lo nuevo; revalidar recargaría el feed entero bajo el dedo. Al
 * guardar los consentimientos SÍ, porque cambia lo que se puede ver.
 */

import { revalidatePath } from "next/cache";

import { getCurrentUser, requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { programarAvisoDelGrupo } from "@/lib/grupo-social/avisos";
import type { FilaComentario, FilaFeed, ItemTipo } from "@/lib/grupo-social/contrato";
import {
  aplaudir as aplaudirEnLaBase,
  borrarComentario as borrarEnLaBase,
  comentar as comentarEnLaBase,
  cuerpoDeComentario,
  guardarAjustes as guardarEnLaBase,
  quitarAplauso as quitarEnLaBase,
  type Escritura,
} from "@/lib/grupo-social/escrituras";
import { leerComentarios, leerFeed, leerMiGrupo } from "@/lib/grupo-social/lecturas";
import { esItemTipo, type Lectura } from "@/lib/grupo-social/pantalla";

const ITEM_NO_VALIDO = { ok: false as const, error: "Ese entreno no es válido." };

function itemValido(tipo: unknown, id: unknown): tipo is ItemTipo {
  return esItemTipo(tipo) && typeof id === "string" && id.length > 0 && id.length <= 64;
}

export async function guardarAjustesDelGrupo(ajustes: {
  comparteEntrenos: boolean;
  comparteInsignias: boolean;
  enRankings: boolean;
}): Promise<Escritura> {
  await requireAthlete();
  const supabase = await createClient();
  // La MISMA ficha que la base usa para el grupo (`grupo_contexto`), no la de
  // `requireAthlete`: con varias fichas, guardar en otra cambiaría los
  // consentimientos de un grupo que no es el que tiene en pantalla.
  const grupo = await leerMiGrupo(supabase);
  if (grupo.estado !== "con_grupo") {
    return { ok: false, error: grupo.estado === "fallo" ? "No se pudo guardar. Inténtalo de nuevo." : "Ya no estás en ningún grupo." };
  }
  const r = await guardarEnLaBase(supabase, grupo.ajustes.athlete_id, {
    comparteEntrenos: ajustes.comparteEntrenos === true,
    comparteInsignias: ajustes.comparteInsignias === true,
    enRankings: ajustes.enRankings === true,
  });
  if (r.ok) revalidatePath("/grupo");
  return r;
}

/** El user id de la sesión: la base lo necesita para el aviso (va con el secreto, no con el JWT). */
async function autorDeLaSesion(): Promise<string | null> {
  return (await getCurrentUser())?.id ?? null;
}

export async function aplaudir(tipo: ItemTipo, id: string): Promise<Escritura<{ aplausos: number }>> {
  if (!itemValido(tipo, id)) return ITEM_NO_VALIDO;
  await requireAthlete();
  const supabase = await createClient();
  const r = await aplaudirEnLaBase(supabase, tipo, id);
  if (r.ok) programarAvisoDelGrupo(supabase, tipo, id, { motivo: "aplauso" }, await autorDeLaSesion());
  return r;
}

export async function quitarAplauso(tipo: ItemTipo, id: string): Promise<Escritura<{ aplausos: number }>> {
  if (!itemValido(tipo, id)) return ITEM_NO_VALIDO;
  await requireAthlete();
  const supabase = await createClient();
  return quitarEnLaBase(supabase, tipo, id);
}

export async function comentar(
  tipo: ItemTipo,
  id: string,
  texto: string,
): Promise<Escritura<{ id: string }>> {
  if (!itemValido(tipo, id)) return ITEM_NO_VALIDO;
  const cuerpo = cuerpoDeComentario(texto);
  if (!cuerpo) return { ok: false, error: "Escribe algo (máximo 500 caracteres)." };
  await requireAthlete();
  const supabase = await createClient();
  const r = await comentarEnLaBase(supabase, tipo, id, cuerpo);
  if (r.ok) {
    // El título del entreno del aviso lo pone la base (`titulo_item`), no el cliente.
    programarAvisoDelGrupo(supabase, tipo, id, { motivo: "comentario", comentario: cuerpo }, await autorDeLaSesion());
  }
  return r;
}

export async function borrarComentario(comentarioId: string): Promise<Escritura> {
  if (typeof comentarioId !== "string" || !/^[0-9a-f-]{36}$/i.test(comentarioId)) {
    return { ok: false, error: "Ese comentario no es válido." };
  }
  await requireAthlete();
  const supabase = await createClient();
  return borrarEnLaBase(supabase, comentarioId);
}

export async function cargarComentarios(tipo: ItemTipo, id: string): Promise<Lectura<FilaComentario[]>> {
  if (!itemValido(tipo, id)) return { estado: "fallo", mensaje: "ítem no válido" };
  await requireAthlete();
  const supabase = await createClient();
  return leerComentarios(supabase, tipo, id);
}

export async function cargarMasFeed(cursor: string): Promise<Lectura<FilaFeed[]>> {
  if (typeof cursor !== "string" || cursor.length === 0 || cursor.length > 200) {
    return { estado: "fallo", mensaje: "cursor no válido" };
  }
  await requireAthlete();
  const supabase = await createClient();
  return leerFeed(supabase, cursor);
}
