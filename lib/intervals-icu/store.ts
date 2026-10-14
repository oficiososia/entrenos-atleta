import "server-only";

/**
 * Guardar lo traído de intervals.icu (`intervals_activities` y su detalle) y
 * leer lo justo para ENLAZAR cada actividad con su gemela de Strava.
 *
 * La detección de «la misma sesión» NO vive aquí: es la de
 * `lib/actividades/fusion.ts` (`detectarGemelas`), la misma con la que se leen
 * las actividades. Aquí solo se escribe el enlace (`matched_strava_id`) que
 * esa detección decide, para que la base cuente cada sesión una vez en el
 * «hecho» de las asignaciones (migración 20261013100100).
 *
 * TOLERA QUE LA MIGRACIÓN 20261013100000 NO ESTÉ: si faltan las columnas
 * nuevas o la tabla de detalle, guarda las columnas de siempre y lo dice en el
 * log.
 *
 * La usan la traída (`app/api/intervals-icu/sync/route.ts`) y el sync de
 * Strava (`app/api/strava/sync/route.ts`), que al terminar enlaza las gemelas
 * que hayan llegado antes por intervals.icu.
 */

import type {
  IcuActividadTraida,
} from "@/lib/intervals-icu/activities";
import { detectarGemelas, type FilaIntervals, type FilaStrava } from "@/lib/actividades/fusion";
import { esFaltaDeEsquema, type ClienteActividades } from "@/lib/actividades/leer";
import type { Json } from "@/lib/database.types";

/** Un día de margen a cada lado: una gemela está a minutos, nunca a un día. */
function conMargen(oldest: string, newest: string): { desde: string; hasta: string } {
  const d = new Date(`${oldest}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  const h = new Date(`${newest}T23:59:59Z`);
  h.setUTCDate(h.getUTCDate() + 1);
  return { desde: d.toISOString(), hasta: h.toISOString() };
}

/**
 * Lo mínimo de las filas de Strava del atleta en la ventana (con margen) para
 * detectar gemelas. `null` si la lectura falla: sin ella no se puede enlazar
 * y es mejor no escribir enlaces a ciegas.
 */
export async function fetchStravaParaDetectar(
  supabase: ClienteActividades,
  input: { athleteId: string; oldest: string; newest: string },
): Promise<FilaStrava[] | null> {
  const { desde, hasta } = conMargen(input.oldest, input.newest);
  const { data, error } = await supabase
    .from("strava_activities")
    .select("id, athlete_id, start_date_local, moving_time_s, sport_type")
    .eq("athlete_id", input.athleteId)
    .gte("start_date_local", desde)
    .lte("start_date_local", hasta);
  if (error) {
    console.error("[icu.store] strava para detectar:", error);
    return null;
  }
  return (data ?? []) as FilaStrava[];
}

/** Los enlaces que la base YA tiene para estas filas (los puso un sync anterior o el trigger exacto). */
export async function fetchEnlacesGuardados(
  supabase: ClienteActividades,
  ids: readonly string[],
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase
      .from("intervals_activities")
      .select("id, matched_strava_id")
      .in("id", ids.slice(i, i + 100))
      .not("matched_strava_id", "is", null);
    if (error) {
      console.error("[icu.store] enlaces guardados:", error);
      continue;
    }
    for (const r of (data ?? []) as Array<{ id: string; matched_strava_id: number }>) {
      out.set(r.id, Number(r.matched_strava_id));
    }
  }
  return out;
}

/**
 * Para cada actividad traída, el id de su gemela de Strava (o `null`), con la
 * detección única de `lib/actividades/fusion.ts`.
 */
export function enlacesDeLoTraido(
  traidas: readonly IcuActividadTraida[],
  strava: readonly FilaStrava[],
  guardados: ReadonlyMap<string, number>,
): Map<string, number | null> {
  const filas: FilaIntervals[] = traidas.map((t) => ({
    id: t.fila.id,
    athlete_id: t.fila.athlete_id,
    source: t.fila.source,
    external_id: t.fila.external_id,
    strava_id: t.extra.strava_id,
    start_date_local: t.fila.start_date_local,
    type: t.fila.type,
    moving_time_s: t.fila.moving_time_s,
    matched_strava_id: guardados.get(t.fila.id) ?? null,
  }));
  const gemelas = detectarGemelas(filas, strava);
  const out = new Map<string, number | null>();
  for (const f of filas) {
    const g = gemelas.get(f.id);
    // «fuera»: el enlace guardado apunta a una fila que no está en la ventana
    // leída; se conserva.
    out.set(f.id, g === "fuera" ? (guardados.get(f.id) ?? null) : (g ?? null));
  }
  return out;
}

/**
 * Guarda (o actualiza) lo traído. `onConflict: "id"` porque su id es estable:
 * volver a traer la misma ventana ACTUALIZA en vez de duplicar. NO se envían
 * `matched_assignment_id`, `manual_pair` ni `tss`: los escriben el emparejado
 * de la base, el atleta y el recálculo del TSS, y una traída no los pisa.
 */
export async function guardarActividadesIcu(
  supabase: ClienteActividades,
  traidas: readonly IcuActividadTraida[],
  enlaces: ReadonlyMap<string, number | null>,
): Promise<{ ok: boolean; message?: string; sinMigracion: boolean }> {
  if (traidas.length === 0) return { ok: true, sinMigracion: false };

  const completas = traidas.map((t) => ({
    ...t.fila,
    ...t.extra,
    // La actividad entera de su API: un objeto JSON, que el tipo no puede probar.
    datos: t.extra.datos as unknown as Json,
    matched_strava_id: enlaces.get(t.fila.id) ?? null,
  }));
  let { error } = await supabase.from("intervals_activities").upsert(completas, { onConflict: "id" });
  let sinMigracion = false;

  if (error && esFaltaDeEsquema(error)) {
    sinMigracion = true;
    console.warn("[icu.store] intervals_activities sin la migración 20261013100000: se guardan las columnas de siempre.");
    const base = traidas.map((t) => ({ ...t.fila, matched_strava_id: enlaces.get(t.fila.id) ?? null }));
    ({ error } = await supabase.from("intervals_activities").upsert(base, { onConflict: "id" }));
  }
  if (error) {
    console.error("[icu.store] upsert:", error);
    return { ok: false, message: error.message, sinMigracion };
  }

  // Las zonas (vienen dentro de la actividad: gratis) al detalle.
  if (!sinMigracion) {
    const zonas = traidas
      .filter((t) => t.zonas.hr_zone_buckets || t.zonas.power_zone_buckets || t.zonas.pace_zone_times)
      .map((t) => ({
        activity_id: t.fila.id,
        hr_zone_buckets: t.zonas.hr_zone_buckets as unknown as Json,
        power_zone_buckets: t.zonas.power_zone_buckets as unknown as Json,
        pace_zone_times: t.zonas.pace_zone_times,
        updated_at: new Date().toISOString(),
      }));
    if (zonas.length > 0) {
      const { error: ez } = await supabase
        .from("intervals_activity_details")
        .upsert(zonas, { onConflict: "activity_id" });
      if (ez && !esFaltaDeEsquema(ez)) console.error("[icu.store] zonas:", ez);
    }
  }
  return { ok: true, sinMigracion };
}

/** De estas actividades, las que todavía no tienen streams guardados. */
export async function idsSinStreams(
  supabase: ClienteActividades,
  ids: readonly string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("intervals_activity_details")
    .select("activity_id")
    .in("activity_id", ids)
    .not("streams", "is", null);
  if (error) {
    if (!esFaltaDeEsquema(error)) console.error("[icu.store] sin streams:", error);
    return [];
  }
  const con = new Set(((data ?? []) as Array<{ activity_id: string }>).map((r) => r.activity_id));
  return ids.filter((id) => !con.has(id));
}

/**
 * Enlaza con su gemela de Strava las filas de intervals.icu SIN enlace de la
 * ventana: lo llama el sync de Strava al terminar, para el caso «intervals.icu
 * llegó primero». Al enlazar, la base pasa la asignación a la gemela
 * (trigger de 20261013100100). Devuelve cuántas enlazó.
 */
export async function enlazarGemelasPendientes(
  supabase: ClienteActividades,
  input: { athleteId: string; oldest: string; newest: string },
): Promise<number> {
  const { desde, hasta } = conMargen(input.oldest, input.newest);
  const [strava, icu] = await Promise.all([
    fetchStravaParaDetectar(supabase, input),
    supabase
      .from("intervals_activities")
      .select("id, athlete_id, source, external_id, start_date_local, type, moving_time_s, matched_strava_id")
      .eq("athlete_id", input.athleteId)
      .is("matched_strava_id", null)
      .gte("start_date_local", desde)
      .lte("start_date_local", hasta),
  ]);
  if (!strava || icu.error) {
    if (icu.error) console.error("[icu.store] pendientes:", icu.error);
    return 0;
  }
  const filas = (icu.data ?? []) as FilaIntervals[];
  if (filas.length === 0) return 0;

  const gemelas = detectarGemelas(filas, strava);
  let enlazadas = 0;
  for (const f of filas) {
    const g = gemelas.get(f.id);
    if (typeof g !== "number") continue;
    const { error } = await supabase
      .from("intervals_activities")
      .update({ matched_strava_id: g })
      .eq("id", f.id)
      .is("matched_strava_id", null);
    if (error) console.error("[icu.store] enlazar", f.id, error);
    else enlazadas++;
  }
  return enlazadas;
}
