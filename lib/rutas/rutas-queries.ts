import "server-only";

import { cache } from "react";

import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import {
  DEPORTES_DE_RUTA,
  MAX_COMPARADAS,
  resumenDeFila,
  rutaDeFila,
  SALIDAS_QUE_CUENTAN,
  velocidadHabitual,
  type FilaDeRuta,
  type RutaGuardada,
  type RutaResumen,
  type VelocidadHabitual,
} from "./mis-rutas";
import type { DeporteDeRuta } from "./paso-por-la-ruta";

/**
 * LEER «MIS RUTAS» del atleta que ha entrado (tabla `athlete_routes`, la
 * ÚNICA fuente; el modelo en `mis-rutas.ts`): la lista sin los puntos
 * (`leerMisRutas`), una o varias con su forma (`leerRuta`, `leerRutas`) y la
 * velocidad en llano con la que se abren (`leerVelocidadesHabituales`, de sus
 * salidas de intervals.icu).
 *
 * La RLS ya deja ver solo las suyas; el filtro por atleta va igual (el índice
 * es por atleta). Si la tabla aún no existe (Nexo desplegado antes que la
 * migración 20261118100000: PostgREST PGRST205, Postgres 42P01) se dice
 * `sin-tabla` y las pantallas lo cuentan sin romperse; cualquier otro fallo es
 * `error`, nunca una lista vacía.
 *
 * Lo llaman las páginas de `/rutas` y las actions de `app/(app)/rutas/`.
 */
export type Lectura<T> = { estado: "ok"; datos: T } | { estado: "sin-tabla" } | { estado: "error" };

const RESUMEN = "id, nombre, deporte, origen, largo_m, subida_m, en_linea_recta";
const COMPLETA = `${RESUMEN}, puntos, alturas, pueblos`;

function fallo<T>(donde: string, error: { code?: string; message?: string }): Lectura<T> {
  if (error.code === "PGRST205" || error.code === "42P01") {
    console.warn(`[rutas] ${donde}: la tabla aún no existe (falta la migración 20261118100000)`);
    return { estado: "sin-tabla" };
  }
  console.error(`[rutas] ${donde}`, error);
  return { estado: "error" };
}

export const leerMisRutas = cache(async (): Promise<Lectura<RutaResumen[]>> => {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: [] };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_routes")
    .select(RESUMEN)
    .eq("athlete_id", athleteId)
    .order("created_at", { ascending: false });
  if (error) return fallo("lista", error);
  return {
    estado: "ok",
    datos: (data ?? []).map((f) => resumenDeFila(f as FilaDeRuta)).filter((r): r is RutaResumen => r !== null),
  };
});

/** Varias rutas con su forma, en el orden de `ids` (las que no son suyas o no existen, fuera). */
export async function leerRutas(ids: readonly string[]): Promise<Lectura<RutaGuardada[]>> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId || ids.length === 0) return { estado: "ok", datos: [] };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_routes")
    .select(COMPLETA)
    .eq("athlete_id", athleteId)
    .in("id", ids.slice(0, MAX_COMPARADAS));
  if (error) return fallo("rutas", error);
  const porId = new Map(
    (data ?? []).map((f) => rutaDeFila(f as FilaDeRuta)).filter((r): r is RutaGuardada => r !== null).map((r) => [r.id, r]),
  );
  return { estado: "ok", datos: ids.map((id) => porId.get(id)).filter((r): r is RutaGuardada => r !== undefined) };
}

/** Una ruta con su forma; `datos: null` si no existe o no es suya. */
export async function leerRuta(id: string): Promise<Lectura<RutaGuardada | null>> {
  const r = await leerRutas([id]);
  return r.estado === "ok" ? { estado: "ok", datos: r.datos[0] ?? null } : r;
}

/**
 * La velocidad en llano de cada deporte, de sus últimas salidas al aire libre
 * (`velocidadHabitual`). Sin salidas o si la lectura falla, la de por defecto:
 * es un valor de partida que el atleta cambia en pantalla, no un dato que
 * haya que decir que falta.
 */
export const leerVelocidadesHabituales = cache(async (): Promise<Record<DeporteDeRuta, VelocidadHabitual>> => {
  const vacia = Object.fromEntries(DEPORTES_DE_RUTA.map((d) => [d, velocidadHabitual([], d)])) as Record<
    DeporteDeRuta,
    VelocidadHabitual
  >;
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return vacia;
  const desde = new Date(Date.now() - SALIDAS_QUE_CUENTAN.dias * 86_400_000).toISOString().slice(0, 10);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("intervals_activities")
    .select("type, distance_m, moving_time_s, trainer")
    .eq("athlete_id", athleteId)
    .in("type", [...SALIDAS_QUE_CUENTAN.tipos.bici, ...SALIDAS_QUE_CUENTAN.tipos.carrera])
    .gte("start_date_local", desde)
    .order("start_date_local", { ascending: false })
    .limit(60);
  if (error) {
    console.error("[rutas] velocidad habitual", error);
    return vacia;
  }
  const salidas = (data ?? []).map((a) => ({
    tipo: a.type,
    distanciaM: a.distance_m,
    enMovimientoS: a.moving_time_s,
    rodillo: a.trainer,
  }));
  return Object.fromEntries(DEPORTES_DE_RUTA.map((d) => [d, velocidadHabitual(salidas, d)])) as Record<
    DeporteDeRuta,
    VelocidadHabitual
  >;
});
