/**
 * LAS MINIATURAS DEL FEED, GUARDADAS — la línea de 24 puntos de cada tarjeta de
 * /actividades. Antes el feed leía los streams COMPLETOS de las 30 últimas
 * actividades solo para reducirlos a 24 números (~690 bloques de disco y
 * ~490 ms de base EN CADA visita: la pantalla más abierta, con la computación
 * NANO del plan FREE de Supabase). Ahora la línea ya reducida se guarda por
 * actividad (`activity_sparklines`, migración 20261108170000 de
 * `entrenos-online/supabase/migrations`): el feed lee esa tabla y solo toca los
 * streams de las actividades NUEVAS, una vez cada una.
 *
 * `null` = esta capa no está disponible (migración sin aplicar o fallo de
 * lectura): quien llama usa el camino de siempre. Nunca hace peor la pantalla.
 *
 * Sin `server-only`: recibe el cliente (así se prueba). Lo llama
 * `lib/actividades/cached-queries.ts` (`getActivitiesForAthlete`).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Actividad } from "@/lib/actividades/fusion";
import {
  computeActivitySparkline,
  SPARKLINE_METRIC_PRIORITY,
  type ActivitySparkline,
  type SparklineStreams,
} from "@/lib/actividades/sparkline";

/** Ids por consulta (una URL con cientos de ids se pasa de largo). */
const IDS_POR_CONSULTA = 100;

interface FilaMiniatura {
  activity_id: string;
  metric: string;
  points: unknown;
}

function aMiniatura(f: FilaMiniatura): ActivitySparkline | null {
  if (!(SPARKLINE_METRIC_PRIORITY as readonly string[]).includes(f.metric)) return null;
  if (!Array.isArray(f.points) || f.points.length < 2 || !f.points.every((p) => typeof p === "number" && Number.isFinite(p))) return null;
  return { metric: f.metric as ActivitySparkline["metric"], points: f.points as number[] };
}

/**
 * La miniatura de cada actividad de intervals.icu de `actividades`, por id de
 * intervals. Las que aún no estaban guardadas se calculan (leyendo SOLO sus
 * streams) y se guardan. Una actividad sin streams utilizables no tiene
 * miniatura (y se reintenta la próxima vez: puede que sus streams lleguen
 * después).
 *
 * `diferir` (la página pasa `after` de next/server, 14-nov-2026): el guardado
 * de las nuevas va DESPUÉS de responder, no mientras se pinta. Sin él, se
 * espera aquí (pruebas).
 */
export async function miniaturasDeActividades(
  supabase: SupabaseClient,
  athleteId: string,
  actividades: readonly Actividad[],
  diferir?: (tarea: () => Promise<unknown>) => void,
): Promise<Map<string, ActivitySparkline> | null> {
  const ids = actividades.flatMap((a) => (a.intervals_id ? [a.intervals_id] : []));
  const miniaturas = new Map<string, ActivitySparkline>();
  if (ids.length === 0) return miniaturas;

  try {
    for (let i = 0; i < ids.length; i += IDS_POR_CONSULTA) {
      const { data, error } = await supabase
        .from("activity_sparklines" as never)
        .select("activity_id, metric, points")
        .in("activity_id", ids.slice(i, i + IDS_POR_CONSULTA));
      if (error) {
        // 42P01 / PGRST205: la tabla no existe todavía (migración sin aplicar).
        if (!["42P01", "PGRST205", "PGRST200"].includes(error.code ?? "")) console.warn("[sparklines-persistidos] lectura:", error.message);
        return null;
      }
      for (const f of (data ?? []) as unknown as FilaMiniatura[]) {
        const m = aMiniatura(f);
        if (m) miniaturas.set(f.activity_id, m);
      }
    }

    const faltan = ids.filter((id) => !miniaturas.has(id));
    if (faltan.length === 0) return miniaturas;

    const nuevas: Array<{ activity_id: string; metric: string; points: number[] }> = [];
    for (let i = 0; i < faltan.length; i += IDS_POR_CONSULTA) {
      const { data, error } = await supabase
        .from("intervals_activity_details")
        .select("activity_id, streams")
        .in("activity_id", faltan.slice(i, i + IDS_POR_CONSULTA));
      if (error) {
        console.warn("[sparklines-persistidos] streams:", error.message);
        return miniaturas; // lo que hay: las demás tarjetas salen sin línea esta vez
      }
      for (const f of (data ?? []) as unknown as Array<{ activity_id: string; streams: SparklineStreams | null }>) {
        const m = computeActivitySparkline(f.streams);
        if (!m) continue;
        miniaturas.set(f.activity_id, m);
        nuevas.push({ activity_id: f.activity_id, metric: m.metric, points: m.points });
      }
    }

    if (nuevas.length > 0) {
      const rpc = supabase as unknown as {
        rpc?: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: { message?: string } | null }>;
      };
      // De 60 en 60 (el tope de la función). Un fallo al guardar no estropea la pantalla: se recalcula la próxima vez.
      const guardar = async () => {
        for (let i = 0; i < nuevas.length && typeof rpc.rpc === "function"; i += 60) {
          try {
            const { error } = await rpc.rpc("fn_sparklines_guardar", { p_athlete_id: athleteId, p_items: nuevas.slice(i, i + 60) });
            if (error) {
              console.warn("[sparklines-persistidos] guardar:", error.message);
              break;
            }
          } catch (e) {
            console.warn("[sparklines-persistidos] guardar:", e instanceof Error ? e.message : e);
            break;
          }
        }
      };
      if (diferir) diferir(guardar);
      else await guardar();
    }
    return miniaturas;
  } catch (e) {
    console.warn("[sparklines-persistidos]", e instanceof Error ? e.message : e);
    return null;
  }
}
