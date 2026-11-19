"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { esIdIntervals } from "@/lib/actividades/fusion";
import { requireAthlete } from "@/lib/auth";
import { buscarEnHistorico, type TandaDelHistorico } from "@/lib/segmentos/historico";
import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import { borrarSegmento as borrar, insertarSegmentoDeActividad, renombrarSegmento as renombrar } from "@/lib/segmentos/segmentos-escritura";

/**
 * LAS ACTIONS DE «MIS SEGMENTOS» (`/rutas/segmentos`): crear un segmento de
 * una actividad (el navegador manda la actividad y DOS DISTANCIAS, nunca
 * coordenadas: la forma la corta el servidor), buscarlo en las salidas ya
 * guardadas, renombrarlo y borrarlo. Validan la entrada (zod) y la sesión
 * (`requireAthlete`) y delegan en `lib/segmentos/`.
 *
 * AQUÍ es donde se mide (junto con la llegada de una actividad): crear lanza
 * la primera tanda de la búsqueda y «Buscar otra vez» la relanza. Abrir una
 * pantalla no mide nada.
 */

export type Resultado<T = undefined> = { ok: true; datos: T } | { ok: false; motivo: string };

const Nombre = z.string().trim().min(1).max(LIMITES_DE_SEGMENTO.nombreMax);
const Id = z.object({ id: z.string().uuid() });
const Renombrar = Id.extend({ nombre: Nombre });
const Crear = z.object({
  actividadId: z.string().max(40).refine(esIdIntervals),
  desdeM: z.number().finite().min(0).max(2_000_000),
  hastaM: z.number().finite().min(0).max(2_000_000),
  nombre: Nombre,
});
const Buscar = Id.extend({ cursor: z.string().max(64).nullable() });

function revalidar() {
  revalidatePath("/rutas/segmentos", "layout");
}

/** Crea el segmento y mira la primera tanda de sus salidas; si quedan más, `busqueda.siguiente` dice por dónde seguir. */
export async function crearSegmento(entrada: unknown): Promise<Resultado<{ id: string; busqueda: TandaDelHistorico | null }>> {
  const athlete = await requireAthlete();
  const p = Crear.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: `Ponle un nombre (de 1 a ${LIMITES_DE_SEGMENTO.nombreMax} letras).` };
  if (!(p.data.hastaM > p.data.desdeM)) return { ok: false, motivo: "El final tiene que ir después del inicio." };
  const r = await insertarSegmentoDeActividad({ athleteId: athlete.id, ...p.data });
  if (!r.ok) return r;
  // Si la búsqueda falla, el segmento ya está: su ficha deja seguirla.
  const b = await buscarEnHistorico(athlete.id, r.datos.id, null);
  revalidar();
  return { ok: true, datos: { id: r.datos.id, busqueda: b.ok ? b.tanda : null } };
}

/** Una tanda de la búsqueda en sus salidas (crear la empieza; «Buscar otra vez» y «Seguir buscando» la relanzan). */
export async function buscarEnMisSalidas(entrada: unknown): Promise<Resultado<TandaDelHistorico>> {
  const athlete = await requireAthlete();
  const p = Buscar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Ese segmento ya no está." };
  const r = await buscarEnHistorico(athlete.id, p.data.id, p.data.cursor || null);
  if (!r.ok) return r;
  if (r.tanda.siguiente === null) revalidar();
  return { ok: true, datos: r.tanda };
}

export async function renombrarSegmento(entrada: unknown): Promise<Resultado> {
  const athlete = await requireAthlete();
  const p = Renombrar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: `El nombre, de 1 a ${LIMITES_DE_SEGMENTO.nombreMax} letras.` };
  const r = await renombrar(athlete.id, p.data.id, p.data.nombre);
  if (r.ok) revalidar();
  return r;
}

export async function borrarSegmento(entrada: unknown): Promise<Resultado> {
  const athlete = await requireAthlete();
  const p = Id.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Ese segmento ya no está." };
  const r = await borrar(athlete.id, p.data.id);
  if (r.ok) revalidar();
  return r;
}
