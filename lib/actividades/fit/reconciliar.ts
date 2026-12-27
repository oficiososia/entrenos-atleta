/**
 * LO SUBIDO A MANO QUE LUEGO LLEGA DE INTERVALS.ICU (27-dic-2026): dos filas
 * de la misma salida (`gemelas.ts`) → una. Al leer ya se ven como una
 * (`fusion.ts`), así que esto no corre prisa: lo hace la app del atleta, con
 * su sesión, al abrir «Hoy» y al pulsar «Traer ahora» (`traerMisActividades`).
 *
 * SE FUNDE EN LA IMPORTADA, que es la que intervals.icu seguirá actualizando
 * (al traerla otra vez, la base la busca por su id). De la subida se queda:
 *
 *   · lo que a la importada le falte (el recorrido, las series, las vueltas,
 *     las zonas, el largo de la piscina, la carga…; `completar.ts`);
 *   · la sesión del plan, y con ella el esfuerzo, la sensación y las notas del
 *     atleta, que viven en la sesión (`sesionQueQueda`).
 *
 * EL ORDEN ES LO QUE EVITA PERDER NADA: primero se copia, luego se enlaza y
 * solo entonces se quita la subida. Si algo falla antes, no se quita nada y se
 * repite la próxima vez. Enlazar antes de quitar importa además por la base:
 * al quedarse sin ninguna actividad, la sesión volvería a «pendiente».
 *
 * NO SE TOCA la subida suelta (sin sesión) que tenga aplausos o comentarios
 * del grupo: van con su id y el atleta no puede moverlos a otra. Se queda
 * fundida al leer. `grupo_aplausos` solo se mira en ese caso.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { emparejarSubidas, FUENTE_SUBIDA, sesionQueQueda } from "../gemelas";
import type { ClienteActividades } from "../leer";
import { COLUMNAS_RELLENABLES, completarActividad, type DetalleParaGuardar } from "./completar";

/** La importación trae los últimos 90 días; con margen. */
const DIAS = 120;
/** Fundir una son varias escrituras: las demás, la próxima vez (mientras, ya se leen fundidas). */
const POR_VEZ = 12;

const COLUMNAS_DE_LA_PAREJA = "id, athlete_id, source, start_date, start_date_local, type, moving_time_s, elapsed_time_s";

/** ¿Le han aplaudido o comentado? `null` = no se ha podido saber. */
async function tieneReacciones(sb: SupabaseClient, id: string): Promise<boolean | null> {
  const p = { p_item_tipo: "actividad", p_item_id: id };
  const [a, c] = await Promise.all([sb.rpc("grupo_aplausos_de", p), sb.rpc("grupo_comentarios_de", p)]);
  for (const { error } of [a, c]) {
    // 42501: no está en el grupo (o ya salió de él). Sin la función, tampoco hay grupo.
    if (error && !["42501", "PGRST202", "42883"].includes(error.code ?? "")) return null;
  }
  const n = ((Array.isArray(a.data) ? a.data[0] : a.data) as { n?: number } | null)?.n ?? 0;
  return n > 0 || (Array.isArray(c.data) && c.data.length > 0);
}

/** Funde una subida en su importada. `true` si la subida ya no está. */
async function fundirEnLaBase(supabase: ClienteActividades, subidaId: string, importadaId: string): Promise<boolean> {
  const sb = supabase as unknown as SupabaseClient;
  const [s, d, i] = await Promise.all([
    sb.from("intervals_activities").select(`matched_assignment_id, manual_pair, ${COLUMNAS_RELLENABLES.join(", ")}`).eq("id", subidaId).maybeSingle(),
    sb.from("intervals_activity_details").select("hr_zone_buckets, power_zone_buckets, streams, laps").eq("activity_id", subidaId).maybeSingle(),
    sb.from("intervals_activities").select("matched_assignment_id, manual_pair").eq("id", importadaId).maybeSingle(),
  ]);
  const error = s.error ?? d.error ?? i.error;
  if (error) throw new Error(error.message);
  if (!s.data || !i.data) return false;
  type Emparejado = { matched_assignment_id: string | null; manual_pair: boolean | null };
  const { matched_assignment_id, manual_pair, ...fila } = s.data as unknown as Emparejado & Record<string, unknown>;
  const importada = i.data as Emparejado;

  if (!matched_assignment_id && (await tieneReacciones(sb, subidaId)) !== false) return false;

  // 1. Copiar.
  const vacio: DetalleParaGuardar = { hr_zone_buckets: null, power_zone_buckets: null, streams: null, laps: null };
  const { ok } = await completarActividad(supabase, importadaId, { fila, detalle: (d.data as DetalleParaGuardar | null) ?? vacio });
  if (!ok) return false;

  // 2. Enlazar.
  const queda = sesionQueQueda(importada, { matched_assignment_id, manual_pair });
  if (queda.matched_assignment_id !== importada.matched_assignment_id || queda.manual_pair !== (importada.manual_pair === true)) {
    const { data, error: e } = await sb.from("intervals_activities").update(queda).eq("id", importadaId).select("id");
    if (e || data?.length !== 1) throw new Error(e?.message ?? "la importada no se pudo enlazar");
  }

  // 3. Quitar: su traza (con sus pasos por los segmentos) y su fila (con su detalle).
  const t = await sb.from("actividad_trazas").delete().eq("actividad_id", subidaId);
  if (t.error) throw new Error(t.error.message);
  const f = await sb.from("intervals_activities").delete().eq("id", subidaId).eq("source", FUENTE_SUBIDA);
  if (f.error) throw new Error(f.error.message);
  return true;
}

/** Funde las subidas del atleta que ya están importadas. Cuántas. Nunca lanza. */
export async function reconciliarSubidas(supabase: ClienteActividades, athleteId: string, ahora = Date.now()): Promise<number> {
  let fundidas = 0;
  try {
    const desde = new Date(ahora - DIAS * 86_400_000).toISOString();
    const subidas = await supabase
      .from("intervals_activities")
      .select(COLUMNAS_DE_LA_PAREJA)
      .eq("athlete_id", athleteId)
      .eq("source", FUENTE_SUBIDA)
      .gte("start_date_local", desde);
    if (subidas.error) throw new Error(subidas.error.message);
    if (!subidas.data?.length) return 0;

    const horas = subidas.data.map((f) => Date.parse(f.start_date_local));
    const todas = await supabase
      .from("intervals_activities")
      .select(COLUMNAS_DE_LA_PAREJA)
      .eq("athlete_id", athleteId)
      .gte("start_date_local", new Date(Math.min(...horas) - 14 * 3_600_000).toISOString())
      .lte("start_date_local", new Date(Math.max(...horas) + 14 * 3_600_000).toISOString());
    if (todas.error) throw new Error(todas.error.message);

    for (const [subida, importada] of [...emparejarSubidas(todas.data ?? [])].slice(0, POR_VEZ)) {
      try {
        if (await fundirEnLaBase(supabase, subida, importada)) fundidas++;
      } catch (e) {
        console.error("[actividades.reconciliar]", subida, importada, e instanceof Error ? e.message : "error");
      }
    }
  } catch (e) {
    console.error("[actividades.reconciliar]", e instanceof Error ? e.message : "error");
  }
  return fundidas;
}
