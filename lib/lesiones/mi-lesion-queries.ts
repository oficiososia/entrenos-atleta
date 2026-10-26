/**
 * mi-lesion-queries.ts — La LECTURA de la lesión del atleta para su app: sus
 * lesiones por `fn_mis_lesiones()` (con su título desde 20261024190000; nunca
 * `notes`, que son del entrenador), las etapas de esas lesiones (`injury_stages`) y lo que ha
 * apuntado de dolor los últimos días (`injury_reports`). Devuelve las tarjetas
 * «Tu lesión» (`tarjetasDeLesiones`, el espejo) y esos reportes.
 *
 * FAIL-SOFT con la migración 20261024130000 sin aplicar: si falta la función o
 * la tabla, `sin-migracion` y la app sigue como antes (sin tarjeta ni campo de
 * dolor). Cualquier OTRO fallo es `error`: no se pinta como «sin lesión».
 *
 * `leerPeriodosDeMiLesion`: los tramos de sus lesiones por etapa (también las
 * de alta) para la banda de su PMC (`periodosDeLesion`, el espejo).
 *
 * La llaman la página de inicio (`app/(app)/page.tsx`), el día del calendario
 * (`app/(app)/calendario/dia/[date]/page.tsx`) y la escritura del dolor
 * (`mi-lesion-escritura.ts`), siempre con el cliente de la sesión.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isoOfUtc, parseIso } from "@/lib/athlete/agenda";
import type { Database } from "@/lib/database.types";
import { faltaLaMigracionDeLesiones } from "@/lib/lesiones/dolor-del-atleta";
import {
  periodosDeLesion,
  tarjetasDeLesiones,
  type MiEtapa,
  type MiLesion,
  type MiReporte,
  type PeriodoDeLesion,
  type TarjetaDeLesion,
} from "@/lib/lesiones/para-el-atleta";

export type ClienteLesiones = SupabaseClient<Database>;

export type MiLesionLeida =
  | { estado: "sin-migracion" }
  | { estado: "error"; error: string }
  | { estado: "ok"; tarjetas: TarjetaDeLesion[]; reportes: MiReporte[] };

/** Días hacia atrás de reportes que se leen: ayer y anteayer bastan para la mañana siguiente y el dolor ya apuntado. */
const DIAS_DE_REPORTES = 3;

function fallo(donde: string, e: { message: string; code?: string | null }): MiLesionLeida {
  if (faltaLaMigracionDeLesiones(e)) return { estado: "sin-migracion" };
  console.error(`[leerMiLesion] ${donde}`, e);
  return { estado: "error", error: e.message };
}

/** Sus lesiones abiertas como tarjetas + sus reportes de dolor recientes. */
export async function leerMiLesion(supabase: ClienteLesiones, athleteId: string, hoy: string): Promise<MiLesionLeida> {
  const ls = await supabase.rpc("fn_mis_lesiones");
  if (ls.error) return fallo("fn_mis_lesiones", ls.error);

  const lesiones: MiLesion[] = (ls.data ?? []).map((l) => ({
    id: l.id,
    body_zone: l.body_zone,
    side: l.side ?? null,
    status: l.status,
    tejido: l.tejido ?? null,
    started_on: l.started_on ?? null,
    alta_prevista: l.alta_prevista ?? null,
    etapa_actual_id: l.etapa_actual_id ?? null,
    nota_para_atleta: l.nota_para_atleta ?? null,
  }));
  // Sin lesiones abiertas no hay nada que pintar ni que preguntar: ni un viaje más.
  const abiertas = lesiones.filter((l) => l.status !== "historica");
  if (abiertas.length === 0) return { estado: "ok", tarjetas: [], reportes: [] };

  const desde = parseIso(hoy);
  desde.setUTCDate(desde.getUTCDate() - DIAS_DE_REPORTES);
  const [et, rp] = await Promise.all([
    supabase
      .from("injury_stages")
      .select("id, injury_id, orden, etapa, inicio_previsto, inicio_real, restrictions, solo_aviso, criterio_paso")
      .in(
        "injury_id",
        abiertas.map((l) => l.id),
      ),
    supabase
      .from("injury_reports")
      .select("assignment_id, fecha, tipo, dolor, como_siempre")
      .eq("athlete_id", athleteId)
      .gte("fecha", isoOfUtc(desde)),
  ]);
  if (et.error) return fallo("injury_stages", et.error);
  if (rp.error) return fallo("injury_reports", rp.error);

  const etapas: MiEtapa[] = (et.data ?? []).map((e) => ({ ...e, restrictions: e.restrictions ?? [], solo_aviso: e.solo_aviso ?? [] }));
  const reportes: MiReporte[] = (rp.data ?? []).map((r) => ({
    assignment_id: r.assignment_id,
    fecha: r.fecha,
    tipo: r.tipo === "manana_siguiente" ? "manana_siguiente" : "sesion",
    dolor: r.dolor,
    como_siempre: r.como_siempre,
  }));
  return { estado: "ok", tarjetas: tarjetasDeLesiones(abiertas, etapas, hoy), reportes };
}

/**
 * Los tramos de sus lesiones por etapa, para la banda de su PMC. Fail-soft:
 * sin la migración o si no se pueden leer, ninguno (es un dibujo encima de la
 * curva, no un dato que falte de ella).
 */
export async function leerPeriodosDeMiLesion(supabase: ClienteLesiones, hoy: string): Promise<PeriodoDeLesion[]> {
  const ls = await supabase.rpc("fn_mis_lesiones");
  if (ls.error) {
    if (!faltaLaMigracionDeLesiones(ls.error)) console.error("[leerPeriodosDeMiLesion] fn_mis_lesiones", ls.error);
    return [];
  }
  const lesiones = (ls.data ?? []).map((l) => ({ id: l.id, body_zone: l.body_zone, side: l.side ?? null, status: l.status }));
  if (lesiones.length === 0) return [];
  const et = await supabase
    .from("injury_stages")
    .select("id, injury_id, orden, etapa, inicio_previsto, inicio_real, restrictions, solo_aviso, criterio_paso")
    .in(
      "injury_id",
      lesiones.map((l) => l.id),
    );
  if (et.error) {
    if (!faltaLaMigracionDeLesiones(et.error)) console.error("[leerPeriodosDeMiLesion] injury_stages", et.error);
    return [];
  }
  const etapas: MiEtapa[] = (et.data ?? []).map((e) => ({ ...e, restrictions: e.restrictions ?? [], solo_aviso: e.solo_aviso ?? [] }));
  return periodosDeLesion(lesiones, etapas, hoy);
}
