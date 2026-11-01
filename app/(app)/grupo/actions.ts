"use server";

/**
 * Las acciones de `/grupo`. FINAS: sesión del atleta, validar la entrada,
 * delegar en `lib/grupo-social/` (lecturas, escrituras, avisos) y, tras un
 * aplauso o un comentario, programar el aviso push con `after()` (nunca
 * retrasa ni hace fallar la respuesta).
 *
 * Sin `revalidatePath` en aplausos y comentarios: la pantalla es optimista y
 * ya pinta lo nuevo; revalidar recargaría el feed entero bajo el dedo. Al
 * guardar los consentimientos SÍ, porque cambia lo que se puede ver.
 */

import { revalidatePath } from "next/cache";

import { requireAthlete } from "@/lib/auth";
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
import { leerComentarios, leerFeed } from "@/lib/grupo-social/lecturas";
import { esItemTipo, nombreDelItem, type Lectura } from "@/lib/grupo-social/pantalla";

const ITEM_NO_VALIDO = { ok: false as const, error: "Ese entreno no es válido." };

function itemValido(tipo: unknown, id: unknown): tipo is ItemTipo {
  return esItemTipo(tipo) && typeof id === "string" && id.length > 0 && id.length <= 64;
}

export async function guardarAjustesDelGrupo(ajustes: {
  comparteEntrenos: boolean;
  comparteInsignias: boolean;
  enRankings: boolean;
}): Promise<Escritura> {
  const athlete = await requireAthlete();
  const supabase = await createClient();
  const r = await guardarEnLaBase(supabase, athlete.id, {
    comparteEntrenos: ajustes.comparteEntrenos === true,
    comparteInsignias: ajustes.comparteInsignias === true,
    enRankings: ajustes.enRankings === true,
  });
  if (r.ok) revalidatePath("/grupo");
  return r;
}

export async function aplaudir(tipo: ItemTipo, id: string): Promise<Escritura<{ aplausos: number }>> {
  if (!itemValido(tipo, id)) return ITEM_NO_VALIDO;
  await requireAthlete();
  const supabase = await createClient();
  const r = await aplaudirEnLaBase(supabase, tipo, id);
  if (r.ok) programarAvisoDelGrupo(supabase, tipo, id, { motivo: "aplauso" });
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
  /** El título del entreno, solo para el texto del aviso al dueño. */
  tituloDelItem: string | null,
): Promise<Escritura<{ id: string }>> {
  if (!itemValido(tipo, id)) return ITEM_NO_VALIDO;
  const cuerpo = cuerpoDeComentario(texto);
  if (!cuerpo) return { ok: false, error: "Escribe algo (máximo 500 caracteres)." };
  await requireAthlete();
  const supabase = await createClient();
  const r = await comentarEnLaBase(supabase, tipo, id, cuerpo);
  if (r.ok) {
    programarAvisoDelGrupo(supabase, tipo, id, {
      motivo: "comentario",
      nombreDelItem: nombreDelItem(tipo, typeof tituloDelItem === "string" ? tituloDelItem : null),
      comentario: cuerpo,
    });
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
