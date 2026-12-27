/**
 * COMPLETAR UNA ACTIVIDAD QUE YA ESTÁ con lo que le falte (27-dic-2026). La
 * usan los dos sentidos de «no la dupliques»:
 *
 *   · se sube un .FIT de una salida que ya trajo intervals.icu, o que se subió
 *     antes de que la app guardara el recorrido (`subida.ts`): no se crea otra,
 *     se le añade a la que hay lo que el fichero sepa y ella no;
 *   · intervals.icu trae una que el atleta ya había subido
 *     (`reconciliar.ts`): la importada recibe lo de la subida.
 *
 * NUNCA PISA: solo escribe huecos (`huecosQueRellena`). La única serie que se
 * cambia entera es la que no trae recorrido, si la otra sí lo trae: mezclar
 * dos ficheros las dejaría desalineadas. Todo va con la sesión del atleta.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/lib/database.types";
import { guardarTrazaIcu } from "@/lib/intervals-icu/detalle";
import { detectarAlLlegar } from "@/lib/segmentos/al-llegar";
import type { DetalleActividad } from "../fusion";
import { huecosQueRellena } from "../gemelas";
import { esFaltaDeEsquema, type ClienteActividades } from "../leer";
import { serieDeStreams } from "../serie";
import type { StreamsCompactos } from "../streams";
import { trazaParaGuardar } from "../traza-resumida";

/** Las columnas de la fila que se pueden rellenar. El nombre no: la que ya está siempre tiene uno. */
export const COLUMNAS_RELLENABLES = [
  "description", "distance_m", "moving_time_s", "elapsed_time_s", "total_elevation_gain",
  "average_speed", "max_speed", "average_heartrate", "max_heartrate", "has_heartrate",
  "average_watts", "weighted_average_watts", "max_watts", "device_watts", "kilojoules",
  "average_cadence", "calories", "pool_length", "trainer", "device_name",
  "perceived_exertion", "feel", "tss", "if_factor", "eco", "carga_base", "carga_motivo",
] as const;

export type DetalleParaGuardar = Pick<DetalleActividad, "hr_zone_buckets" | "power_zone_buckets" | "streams" | "laps">;

/** De dónde se rellena: la fila (con los nombres de `intervals_activities`) y su detalle. */
export interface OrigenDeDatos {
  fila: Record<string, unknown>;
  detalle: DetalleParaGuardar;
}

/** Lo que se le añade, dicho para el atleta. */
export type Anadido = "recorrido" | "series" | "zonas" | "vueltas" | "sesion";

interface Plan {
  fila: Record<string, unknown>;
  detalle: Partial<DetalleParaGuardar>;
  conTraza: boolean;
  anadido: Anadido[];
}

const sinTipar = (sb: ClienteActividades) => sb as unknown as SupabaseClient;

/** ¿Da esta serie un recorrido que guardar? (ni rodillo, ni mundo virtual, ni GPS quieto). */
export function tieneRecorrido(streams: StreamsCompactos | null, tipo: unknown, rodillo: unknown): boolean {
  if (!streams?.lat || !streams.lng) return false;
  return (
    trazaParaGuardar({
      actividadId: "i0",
      athleteId: "",
      tipo: typeof tipo === "string" ? tipo : null,
      rodillo: rodillo === true,
      serie: serieDeStreams(streams),
    }) != null
  );
}

/** Qué le falta a la actividad `id` que `origen` tenga. No escribe. Lanza si no se puede leer. */
export async function loQueLeFalta(supabase: ClienteActividades, id: string, origen: OrigenDeDatos): Promise<Plan> {
  const sb = sinTipar(supabase);
  const [f, d, t] = await Promise.all([
    sb.from("intervals_activities").select(`type, ${COLUMNAS_RELLENABLES.join(", ")}`).eq("id", id).maybeSingle(),
    // Solo si hay algo: el primer elemento, no las series.
    sb
      .from("intervals_activity_details")
      .select("pulso:hr_zone_buckets->0, potencia:power_zone_buckets->0, vuelta:laps->0, cubo:streams->bucket_s")
      .eq("activity_id", id)
      .maybeSingle(),
    sb.from("actividad_trazas").select("actividad_id").eq("actividad_id", id).maybeSingle(),
  ]);
  if (f.error) throw new Error(f.error.message);
  if (d.error) throw new Error(d.error.message);
  if (t.error && !esFaltaDeEsquema(t.error)) throw new Error(t.error.message);
  if (!f.data) throw new Error(`la actividad ${id} no está`);
  const fila = f.data as unknown as Record<string, unknown>;
  const hay = (d.data ?? {}) as { pulso?: unknown; potencia?: unknown; vuelta?: unknown; cubo?: unknown };

  const { streams, laps, hr_zone_buckets, power_zone_buckets } = origen.detalle;
  // Sin la tabla de trazas (`t.error`) no hay nada que completar en ella.
  const conTraza = !t.error && !t.data && tieneRecorrido(streams, fila.type, fila.trainer);
  const detalle: Partial<DetalleParaGuardar> = {};
  const anadido: Anadido[] = [];
  if (streams && (hay.cubo == null || conTraza)) {
    detalle.streams = streams;
    if (hay.cubo == null) anadido.push("series");
  }
  if (conTraza) anadido.push("recorrido");
  if (hr_zone_buckets && hay.pulso == null) detalle.hr_zone_buckets = hr_zone_buckets;
  if (power_zone_buckets && hay.potencia == null) detalle.power_zone_buckets = power_zone_buckets;
  if (detalle.hr_zone_buckets || detalle.power_zone_buckets) anadido.push("zonas");
  if (laps?.length && hay.vuelta == null) {
    detalle.laps = laps;
    anadido.push("vueltas");
  }
  const rellenables = Object.fromEntries(COLUMNAS_RELLENABLES.filter((c) => c in origen.fila).map((c) => [c, origen.fila[c]]));
  return { fila: huecosQueRellena(fila, rellenables), detalle, conTraza, anadido };
}

/** Escribe el detalle de una actividad y, con recorrido, su traza y sus pasos por los segmentos. `false` si algo falló. */
export async function escribirDetalle(
  supabase: ClienteActividades,
  id: string,
  detalle: Partial<DetalleParaGuardar>,
  conTraza: boolean,
): Promise<boolean> {
  if (Object.values(detalle).some((v) => v != null)) {
    const { error } = await supabase.from("intervals_activity_details").upsert(
      { activity_id: id, ...(detalle as unknown as Record<string, Json>), updated_at: new Date().toISOString() },
      { onConflict: "activity_id" },
    );
    if (error) {
      console.error("[actividades.subida] detalle", id, error.message);
      return false;
    }
  }
  if (!conTraza || !detalle.streams) return true;
  // La misma traza y la misma detección que las que trae intervals.icu.
  if (!(await guardarTrazaIcu(supabase, id, detalle.streams))) return false;
  await detectarAlLlegar(supabase, id);
  return true;
}

/** Rellena los huecos de la actividad `id`. `ok: false` = algo no se escribió (se puede repetir). */
export async function completarActividad(
  supabase: ClienteActividades,
  id: string,
  origen: OrigenDeDatos,
): Promise<{ ok: boolean; anadido: Anadido[] }> {
  const plan = await loQueLeFalta(supabase, id, origen);
  if (Object.keys(plan.fila).length > 0) {
    const { error } = await sinTipar(supabase).from("intervals_activities").update(plan.fila).eq("id", id);
    if (error) {
      console.error("[actividades.subida] completar", id, error.message);
      return { ok: false, anadido: [] };
    }
  }
  const ok = await escribirDetalle(supabase, id, plan.detalle, plan.conTraza);
  return { ok, anadido: ok ? plan.anadido : [] };
}
