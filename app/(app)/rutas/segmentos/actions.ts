"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { esIdConTraza } from "@/lib/actividades/fusion";
import { requireAthlete } from "@/lib/auth";
import { buscarEnHistorico, type TandaDelHistorico } from "@/lib/segmentos/historico";
import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import {
  archivarSegmento as archivar,
  borrarSegmento as borrar,
  insertarSegmentoDeActividad,
  insertarSegmentoDeRuta,
  renombrarSegmento as renombrar,
} from "@/lib/segmentos/segmentos-escritura";

/**
 * LAS ACTIONS DE «MIS SEGMENTOS» (`/rutas/segmentos`): crear un segmento de
 * una actividad o de una ruta guardada (el navegador manda de dónde sale y DOS
 * DISTANCIAS, nunca coordenadas: la forma la corta el servidor), buscarlo en
 * las salidas ya guardadas, renombrarlo, archivarlo y borrarlo. Validan la
 * entrada (zod) y la sesión (`requireAthlete`) y delegan en `lib/segmentos/`.
 *
 * AQUÍ es donde se mide (junto con la llegada de una actividad): crear lanza
 * la primera tanda de la búsqueda y «Buscar otra vez» la relanza. Abrir una
 * pantalla no mide nada.
 *
 * `crearSegmento` es la ÚNICA creación: la usan la pantalla de crear (de una
 * actividad o de una ruta) y «Guardar» de una subida propuesta en el detalle
 * de una actividad (`subidaDetectada`).
 */

export type Resultado<T = undefined> = { ok: true; datos: T } | { ok: false; motivo: string };

const Nombre = z.string().trim().min(1).max(LIMITES_DE_SEGMENTO.nombreMax);
const Id = z.object({ id: z.string().uuid() });
const Renombrar = Id.extend({ nombre: Nombre });
const Archivar = Id.extend({ archivar: z.boolean() });
const Trozo = { desdeM: z.number().finite().min(0).max(2_000_000), hastaM: z.number().finite().min(0).max(2_000_000), nombre: Nombre };
/** De una actividad (`actividadId`: `i…` de intervals.icu o `tp-…` de TrainingPeaks) o de una ruta (`rutaId`): una de las dos, nunca coordenadas. */
const Crear = z.union([
  z.object({ actividadId: z.string().max(40).refine(esIdConTraza), subidaDetectada: z.boolean().optional(), ...Trozo }).strict(),
  z.object({ rutaId: z.string().uuid(), ...Trozo }).strict(),
]);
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
  const r = "rutaId" in p.data ? await insertarSegmentoDeRuta({ athleteId: athlete.id, ...p.data }) : await insertarSegmentoDeActividad({ athleteId: athlete.id, ...p.data });
  if (!r.ok) return r;
  // Si la búsqueda falla, el segmento ya está: su ficha deja seguirla.
  const b = await buscarEnHistorico({ athleteId: athlete.id }, r.datos.id, null);
  revalidar();
  return { ok: true, datos: { id: r.datos.id, busqueda: b.ok ? b.tanda : null } };
}

/** Una tanda de la búsqueda en sus salidas (crear la empieza; «Buscar otra vez» y «Seguir buscando» la relanzan). */
export async function buscarEnMisSalidas(entrada: unknown): Promise<Resultado<TandaDelHistorico>> {
  const athlete = await requireAthlete();
  const p = Buscar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Ese segmento ya no está." };
  const r = await buscarEnHistorico({ athleteId: athlete.id }, p.data.id, p.data.cursor || null);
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

/** Archiva el segmento (ya no se mide en las salidas nuevas) o lo recupera; al recuperarlo, quien llama relanza la búsqueda. */
export async function archivarSegmento(entrada: unknown): Promise<Resultado> {
  const athlete = await requireAthlete();
  const p = Archivar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Ese segmento ya no está." };
  const r = await archivar(athlete.id, p.data.id, p.data.archivar);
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
