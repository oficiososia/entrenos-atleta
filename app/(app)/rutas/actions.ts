"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { PUNTOS_MAXIMOS_RUTA } from "@/lib/rutas/forma-de-la-ruta";
import { NOMBRE_MAX } from "@/lib/rutas/mis-rutas";
import { largoEnRecta, MAX_PUEBLOS, MIN_PUEBLOS, nombreDePueblos, PUEBLOS_MAX_M } from "@/lib/rutas/pueblos";
import { borrarRuta as borrar, insertarRuta, renombrarRuta as renombrar, trazarPorPueblos } from "@/lib/rutas/rutas-escritura";

/**
 * LAS ACTIONS DE «MIS RUTAS» (`/rutas`): guardar una ruta de un GPX (los
 * puntos llegan ya leídos y simplificados del navegador: el fichero no se
 * sube), crear una por sus pueblos de paso (BRouter en el servidor), renombrar
 * y borrar. Validan la entrada (zod) y la sesión (`requireAthlete`) y delegan
 * en `lib/rutas/rutas-escritura.ts`.
 *
 * Los puntos viajan en el CUERPO, nunca en la URL.
 */

export type Resultado<T = undefined> = { ok: true; datos: T } | { ok: false; motivo: string };

const Nombre = z.string().trim().min(1).max(NOMBRE_MAX);
const Deporte = z.enum(["bici", "carrera"]);
const Lat = z.number().min(-90).max(90);
const Lon = z.number().min(-180).max(180);

const DesdeGpx = z.object({
  nombre: Nombre,
  deporte: Deporte,
  puntos: z
    .array(z.object({ lat: Lat, lon: Lon, ele: z.number().min(-500).max(9000).nullable() }))
    .min(2)
    .max(PUNTOS_MAXIMOS_RUTA),
});

const Pueblo = z.object({ nombre: z.string().trim().min(1).max(120), lat: Lat, lon: Lon });
const DesdePueblos = z.object({
  nombre: z.string().trim().max(NOMBRE_MAX).optional(),
  deporte: Deporte,
  pueblos: z.array(Pueblo).min(MIN_PUEBLOS).max(MAX_PUEBLOS),
});

const Id = z.object({ id: z.string().uuid() });
const Renombrar = Id.extend({ nombre: Nombre });

function revalidar() {
  revalidatePath("/rutas", "layout");
}

export async function guardarRutaGpx(entrada: unknown): Promise<Resultado<{ id: string }>> {
  const athlete = await requireAthlete();
  const p = DesdeGpx.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "La ruta no se ha podido leer." };
  const r = await insertarRuta({
    athleteId: athlete.id,
    nombre: p.data.nombre,
    deporte: p.data.deporte,
    origen: "gpx",
    puntos: p.data.puntos,
    pueblos: null,
    enLineaRecta: false,
  });
  if (r.ok) revalidar();
  return r;
}

export async function crearRutaDePueblos(entrada: unknown): Promise<Resultado<{ id: string; enLineaRecta: boolean }>> {
  const athlete = await requireAthlete();
  const p = DesdePueblos.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: `Pon de ${MIN_PUEBLOS} a ${MAX_PUEBLOS} pueblos.` };
  const { deporte, pueblos } = p.data;
  if (largoEnRecta(pueblos) > PUEBLOS_MAX_M[deporte]) {
    return { ok: false, motivo: `Demasiado larga: como mucho ${PUEBLOS_MAX_M[deporte] / 1000} km en línea recta.` };
  }
  const trazado = await trazarPorPueblos(pueblos, deporte);
  const r = await insertarRuta({
    athleteId: athlete.id,
    nombre: p.data.nombre || nombreDePueblos(pueblos),
    deporte,
    origen: "pueblos",
    puntos: trazado.puntos,
    pueblos,
    enLineaRecta: trazado.enLineaRecta,
  });
  if (!r.ok) return r;
  revalidar();
  return { ok: true, datos: { id: r.datos.id, enLineaRecta: trazado.enLineaRecta } };
}

export async function renombrarRuta(entrada: unknown): Promise<Resultado> {
  await requireAthlete();
  const p = Renombrar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: `El nombre, de 1 a ${NOMBRE_MAX} letras.` };
  const r = await renombrar(p.data.id, p.data.nombre);
  if (r.ok) revalidar();
  return r;
}

export async function borrarRuta(entrada: unknown): Promise<Resultado> {
  await requireAthlete();
  const p = Id.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Esa ruta ya no está." };
  const r = await borrar(p.data.id);
  if (r.ok) revalidar();
  return r;
}
