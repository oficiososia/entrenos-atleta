"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { buscarLocalidades, municipioDe, NOMBRE_SIN_MUNICIPIO, type Localidad } from "@/lib/meteo/localidad";
import { redondearCoordenada } from "@/lib/meteo/open-meteo";
import { createClient } from "@/lib/supabase/server";

/**
 * «Tu localidad para el tiempo» (Ajustes): buscarla, guardarla y quitarla. La
 * lógica vive en `lib/meteo/localidad.ts`; aquí solo se valida y se escribe.
 *
 * La escritura va por `athlete_update_own_profile`, la única vía por la que el
 * atleta escribe en `athletes` (migración `entrenos-online` 20261031130000,
 * que añade las columnas y los parámetros). Hasta que esa migración esté
 * aplicada, la función con estos parámetros NO existe y PostgREST responde
 * PGRST202: se le dice que aún no se puede guardar, sin fingir un guardado.
 *
 * Las coordenadas llegan en el cuerpo, se redondean a 2 decimales aquí (y otra
 * vez en la base) y nunca viajan en la URL.
 */

export type ResultadoGuardar = { ok: true; nombre: string } | { ok: false; motivo: string };

const Texto = z.object({ texto: z.string().trim().min(2).max(80) });

export async function buscarLocalidad(
  entrada: unknown,
): Promise<{ estado: "ok"; localidades: Localidad[] } | { estado: "error"; motivo: string }> {
  await requireAthlete();
  const p = Texto.safeParse(entrada);
  if (!p.success) return { estado: "error", motivo: "Escribe al menos dos letras." };
  const r = await buscarLocalidades(p.data.texto);
  if (!r.ok) {
    console.error("[ajustes.tiempo] buscar", r.error);
    return { estado: "error", motivo: "No se ha podido buscar. Inténtalo en un momento." };
  }
  return { estado: "ok", localidades: r.localidades };
}

const Punto = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

const Guardar = Punto.extend({ nombre: z.string().trim().min(1).max(120) });

async function escribir(args: {
  p_weather_place_name?: string;
  p_weather_lat?: number;
  p_weather_lon?: number;
  p_weather_clear?: boolean;
}): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("athlete_update_own_profile", args);
  if (error) {
    console.error("[ajustes.tiempo] guardar", error);
    if (error.code === "PGRST202") {
      return { ok: false, motivo: "Todavía no se puede guardar tu localidad." };
    }
    return {
      ok: false,
      motivo:
        error.code === "42501"
          ? "Tu cuenta no está vinculada a ninguna ficha de atleta. Habla con tu entrenador."
          : "No se ha podido guardar. Inténtalo en un momento.",
    };
  }
  // La función devuelve la fila: sin ella, no se cuenta como guardado.
  if (!data) return { ok: false, motivo: "No se ha podido confirmar el guardado." };
  // «Hoy», el día y Ajustes leen la localidad: todo lo de (app).
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function guardarLocalidad(entrada: unknown): Promise<ResultadoGuardar> {
  await requireAthlete();
  const p = Guardar.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Localidad no válida." };
  const r = await escribir({
    p_weather_place_name: p.data.nombre,
    p_weather_lat: redondearCoordenada(p.data.lat),
    p_weather_lon: redondearCoordenada(p.data.lon),
  });
  return r.ok ? { ok: true, nombre: p.data.nombre } : r;
}

/** Desde el GPS: el municipio de OpenStreetMap como nombre, o uno genérico si no contesta. */
export async function guardarDesdeMiUbicacion(entrada: unknown): Promise<ResultadoGuardar> {
  await requireAthlete();
  const p = Punto.safeParse(entrada);
  if (!p.success) return { ok: false, motivo: "Ubicación no válida." };
  const lat = redondearCoordenada(p.data.lat);
  const lon = redondearCoordenada(p.data.lon);
  const nombre = (await municipioDe(lat, lon)) ?? NOMBRE_SIN_MUNICIPIO;
  const r = await escribir({ p_weather_place_name: nombre, p_weather_lat: lat, p_weather_lon: lon });
  return r.ok ? { ok: true, nombre } : r;
}

export async function quitarLocalidad(): Promise<{ ok: true } | { ok: false; motivo: string }> {
  await requireAthlete();
  return escribir({ p_weather_clear: true });
}
