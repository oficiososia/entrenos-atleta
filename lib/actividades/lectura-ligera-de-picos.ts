/**
 * LA LECTURA LIGERA DE LOS PICOS (23-dic-2026) — lo que lee el recálculo de
 * las curvas de /analitica sin pedir el histórico entero con sus streams en UNA
 * consulta.
 *
 * POR QUÉ: el 21-dic un atleta importó su historial de intervals.icu (499
 * actividades, 59 MB de streams). `leerParaPicos` (`lib/carga/lectura-de-picos.ts`)
 * embebe `intervals_activity_details(streams)` en la lectura de actividades: una
 * sola consulta que Postgres tiene que montar entera, que pasa de los 8 s de
 * `statement_timeout` del rol `authenticated` y se cancela (registros del
 * 23-dic, 09:46 y 09:48 UTC). Ni con un segundo intento cabe.
 *
 * QUÉ HACE, en tres pasos y sin migración:
 *   1. Las actividades del atleta SIN detalle (`leerActividades`, columnas de
 *      siempre, ya fundidas intervals.icu ↔ TrainingPeaks).
 *   2. De las de bici y carrera con fila de intervals.icu, SOLO las cuatro
 *      series que usan las curvas (`watts`, `velocity_smooth`, `bucket_s`,
 *      `sampled_at_s`), con la sintaxis de rutas JSON de PostgREST
 *      (`watts:streams->watts`), en trozos de `IDS_POR_TROZO` ids, uno tras
 *      otro. Nada de posición, altitud, pulso, cadencia ni temperatura (8 de
 *      las 12 series), y nada de natación, fuerza u otros deportes.
 *      Medido en Nexo el 23-dic con el atleta más pesado: un trozo de 20
 *      salidas, 242 ms (1.686 bloques); el histórico entero, ~25 trozos en
 *      serie, unos 6 s EN TOTAL y ninguna consulta cerca de los 8 s. La
 *      consulta de antes no acaba ni sin límite de tiempo.
 *   3. Lo agregado de los .FIT de TrainingPeaks de las sesiones que no traen
 *      otra cosa (`leerAgregadosDeTrainingPeaks`), igual que `leerParaPicos`.
 *
 * Devuelve lo MISMO que `leerParaPicos` (`LecturaParaPicos`): las cuentas de
 * `cached-queries.ts` no cambian. La fusión de fuentes sale igual porque se
 * lee el histórico entero en el paso 1; los streams solo se pegan después.
 *
 * Por qué no guardar la MMP de cada actividad (otra tabla): este recálculo ya
 * no va dentro de la petición (`picos-persistidos.ts`: va en `after`, una vez
 * al día o cuando entra una actividad), así que unos segundos en segundo plano
 * no los ve nadie. Una tabla por actividad pedía migración, escritura en cada
 * sincronización y relleno del histórico, para ahorrar esos segundos.
 *
 * Sin `server-only`: no crea cliente, lo recibe (así se prueba).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { sportToDiscipline } from "@/lib/actividades/discipline";
import type { Actividad, DetalleActividad } from "@/lib/actividades/fusion";
import { leerActividades } from "@/lib/actividades/leer";
import type { StreamsCompactos } from "@/lib/actividades/streams";
import { toMmpInputs } from "@/lib/actividades/curva-de-potencia";
import type { MmpGuardada } from "@/lib/actividades/mmp-guardada";
import type { RitmoGuardado } from "@/lib/actividades/mejores-marcas";
import { leerAgregadosDeTrainingPeaks, type LecturaParaPicos } from "@/lib/carga/lectura-de-picos";
import { ritmoDeActividad } from "@/lib/carga/picos-de-carrera";

/** Actividades por consulta de streams: ~240 ms el trozo con el atleta más pesado. */
export const IDS_POR_TROZO = 20;

/** Solo las series que leen las curvas de potencia y de ritmo, con su ruta JSON. */
export const SELECCION_DE_STREAMS =
  "activity_id, watts:streams->watts, velocity_smooth:streams->velocity_smooth, bucket_s:streams->bucket_s, sampled_at_s:streams->sampled_at_s";

interface FilaDeStreams {
  activity_id: string;
  watts?: unknown;
  velocity_smooth?: unknown;
  bucket_s?: unknown;
  sampled_at_s?: unknown;
}

const numeros = (v: unknown): number[] | undefined => (Array.isArray(v) ? (v as number[]) : undefined);

/** Las series de una fila, con la forma de `StreamsCompactos`; `null` si no hay con qué contar. */
function streamsDe(f: FilaDeStreams): StreamsCompactos | null {
  const bucket = typeof f.bucket_s === "number" ? f.bucket_s : Number(f.bucket_s);
  const sampled = numeros(f.sampled_at_s);
  const watts = numeros(f.watts);
  const velocity = numeros(f.velocity_smooth);
  if (!Number.isFinite(bucket) || bucket <= 0 || (!watts && !velocity)) return null;
  return {
    bucket_s: bucket,
    sampled_at_s: sampled ?? [],
    ...(watts ? { watts } : {}),
    ...(velocity ? { velocity_smooth: velocity } : {}),
  };
}

const conStreams = (a: Actividad, streams: StreamsCompactos | null): Actividad => ({
  ...a,
  detalle: {
    hr_zone_buckets: a.detalle?.hr_zone_buckets ?? null,
    power_zone_buckets: a.detalle?.power_zone_buckets ?? null,
    pace_zone_times: a.detalle?.pace_zone_times ?? null,
    laps: a.detalle?.laps ?? null,
    streams,
  } satisfies DetalleActividad,
});

/** Una consulta de streams; un `statement_timeout` (57014) se reintenta una vez. */
async function leerTrozo(
  supabase: SupabaseClient,
  ids: readonly string[],
): Promise<{ filas: FilaDeStreams[]; error: string | null }> {
  const consulta = () => supabase.from("intervals_activity_details").select(SELECCION_DE_STREAMS).in("activity_id", ids as string[]);
  let r = await consulta();
  if (r.error?.code === "57014") {
    await new Promise((ok) => setTimeout(ok, 400));
    r = await consulta();
  }
  if (r.error) return { filas: [], error: r.error.message };
  return { filas: (r.data ?? []) as unknown as FilaDeStreams[], error: null };
}

/** Las actividades del atleta con las series de las curvas, y lo agregado de TrainingPeaks. */
export async function leerParaPicosPorTrozos(
  supabase: SupabaseClient,
  athleteId: string,
  o: { idsPorTrozo?: number } = {},
): Promise<LecturaParaPicos> {
  const lectura = await leerActividades(supabase, { athleteIds: [athleteId] });
  if (!lectura.ok) {
    console.error("[leerParaPicosPorTrozos] actividades", lectura.error);
    return { ok: false, error: lectura.error };
  }

  const conCurva = lectura.actividades.filter((a) => {
    const d = sportToDiscipline(a.sport_type);
    return !!a.intervals_id && (d === "ciclismo" || d === "carrera");
  });
  const ids = conCurva.map((a) => a.intervals_id as string);
  const porTrozo = Math.max(1, o.idsPorTrozo ?? IDS_POR_TROZO);
  const streams = new Map<string, StreamsCompactos | null>();
  // En SERIE: varias a la vez volverían a apilar el trabajo en la base (plan nano).
  for (let i = 0; i < ids.length; i += porTrozo) {
    const r = await leerTrozo(supabase, ids.slice(i, i + porTrozo));
    if (r.error) {
      console.error("[leerParaPicosPorTrozos] streams", r.error);
      return { ok: false, error: r.error };
    }
    for (const f of r.filas) streams.set(f.activity_id, streamsDe(f));
  }

  const acts = lectura.actividades.map((a) =>
    a.intervals_id && streams.has(a.intervals_id) ? conStreams(a, streams.get(a.intervals_id) ?? null) : a,
  );

  // Lo agregado de los .FIT de TrainingPeaks, de las sesiones que no traen otra cosa (como `leerParaPicos`).
  const sinRitmoPropio = new Map<string, RitmoGuardado>();
  const idsTp = acts.flatMap((a) => {
    if (!a.trainingpeaks_id) return [];
    const d = sportToDiscipline(a.sport_type);
    if (d === "ciclismo" && toMmpInputs([a]).length === 0) return [a.trainingpeaks_id];
    if (d === "carrera" && ritmoDeActividad(a, sinRitmoPropio) == null) return [a.trainingpeaks_id];
    return [];
  });
  let mmpTp = new Map<string, MmpGuardada>();
  let ritmoTp = new Map<string, RitmoGuardado>();
  if (idsTp.length > 0) {
    const r = await leerAgregadosDeTrainingPeaks(supabase, idsTp);
    if (!r.ok) {
      console.error("[leerParaPicosPorTrozos] trainingpeaks_mmp", r.error);
      return { ok: false, error: r.error };
    }
    mmpTp = r.mmp;
    ritmoTp = r.ritmo;
  }
  return { ok: true, acts, mmpTp, ritmoTp };
}
