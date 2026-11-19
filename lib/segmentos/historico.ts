import "server-only";

import { esFaltaDeEsquema } from "@/lib/actividades/leer";
import { trazaDeLaFila, type FilaDeTraza } from "@/lib/actividades/traza-resumida";
import { createClient } from "@/lib/supabase/server";

import { medirYGuardar, type ActividadParaMedir } from "./al-llegar";
import { COLUMNAS_DE_SEGMENTO_CON_FORMA, segmentoConFormaDeFila, type FilaDeSegmento } from "./segmento";

/**
 * BUSCAR UN SEGMENTO EN LAS SALIDAS YA GUARDADAS del atleta (caminos B y D de
 * `docs/specs/mis-rutas/MIS-SEGMENTOS.md` §4.2 y §4.4): al crearlo y al pulsar
 * «Buscar otra vez». Ninguna pantalla lo lanza al abrirse.
 *
 * Va por TANDAS, porque leer trazas es lo caro (~8,5 KB por hora de salida):
 *   1. sus trazas cuya caja CONTIENE la del segmento (el prefiltro, en la
 *      base, con el índice por atleta), de `TRAZAS_POR_TANDA` en
 *      `TRAZAS_POR_TANDA` por orden de `actividad_id`, desde el cursor;
 *   2. el deporte y el comienzo de esas actividades;
 *   3. el detector y la escritura de cada una (`medirYGuardar`);
 *   4. con `PRESUPUESTO_MS` gastados corta y devuelve por dónde va
 *      (`siguiente`): el navegador repite mientras lo haya. Al acabar pone
 *      `buscado_at`.
 *
 * Relanzar es seguro: la escritura sustituye los pasos de cada actividad y no
 * toca los que ya están igual. Hoy solo hay trazas de intervals.icu (`i…`);
 * las de TrainingPeaks no tienen tiempo por vértice y no se miran.
 *
 * Lo llaman las actions de `app/(app)/rutas/segmentos/actions.ts`.
 */
export const TRAZAS_POR_TANDA = 50;
/** Lo que una llamada puede tardar antes de devolver el cursor (la action tiene que contestar). */
export const PRESUPUESTO_MS = 8_000;

export interface TandaDelHistorico {
  /** Salidas de su zona miradas en esta llamada. */
  miradas: number;
  /** Pasos que han quedado guardados de ellas. */
  encontrados: number;
  /** Por dónde seguir; `null` = ha terminado. */
  siguiente: string | null;
}

export type ResultadoDelHistorico = { ok: true; tanda: TandaDelHistorico } | { ok: false; motivo: string };

const NO_SE_PUDO = "No se ha podido buscar en tus salidas. Inténtalo en un momento.";

type FilaLeida = Pick<FilaDeTraza, "actividad_id" | "version" | "polilinea" | "canales" | "min_lat" | "min_lon" | "max_lat" | "max_lon">;

export async function buscarEnHistorico(athleteId: string, segmentoId: string, cursor: string | null, ahora: () => number = Date.now): Promise<ResultadoDelHistorico> {
  const empieza = ahora();
  const supabase = await createClient();

  const s = await supabase.from("segmentos").select(COLUMNAS_DE_SEGMENTO_CON_FORMA).eq("id", segmentoId).eq("athlete_id", athleteId).maybeSingle();
  if (s.error) {
    if (!esFaltaDeEsquema(s.error)) console.error("[segmentos] histórico", s.error.message);
    return { ok: false, motivo: esFaltaDeEsquema(s.error) ? "Aún no se pueden guardar segmentos." : NO_SE_PUDO };
  }
  const segmento = s.data ? segmentoConFormaDeFila(s.data as unknown as FilaDeSegmento) : null;
  if (!segmento) return { ok: false, motivo: "Ese segmento ya no está." };

  // La caja del segmento, encogida en la tolerancia: la de la actividad tiene que envolverla.
  const [minLat, minLon, maxLat, maxLon] = segmento.caja;
  const dLat = segmento.toleranciaM / 111_195;
  const dLon = segmento.toleranciaM / (111_195 * Math.max(0.1, Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)));
  let consulta = supabase
    .from("actividad_trazas")
    .select("actividad_id, version, polilinea, canales, min_lat, min_lon, max_lat, max_lon")
    .eq("athlete_id", athleteId)
    .lte("min_lat", minLat + dLat)
    .gte("max_lat", maxLat - dLat)
    .lte("min_lon", minLon + dLon)
    .gte("max_lon", maxLon - dLon)
    .order("actividad_id")
    .limit(TRAZAS_POR_TANDA);
  if (cursor) consulta = consulta.gt("actividad_id", cursor);
  const t = await consulta;
  if (t.error) {
    console.error("[segmentos] histórico: trazas", t.error.message);
    return { ok: false, motivo: NO_SE_PUDO };
  }
  const filas = (t.data ?? []) as unknown as FilaLeida[];

  const actividades = new Map<string, ActividadParaMedir>();
  if (filas.length > 0) {
    const a = await supabase
      .from("intervals_activities")
      .select("id, type, trainer, start_date, start_date_local")
      .in("id", filas.map((f) => f.actividad_id));
    if (a.error) {
      console.error("[segmentos] histórico: actividades", a.error.message);
      return { ok: false, motivo: NO_SE_PUDO };
    }
    for (const f of a.data ?? []) {
      actividades.set(f.id, { id: f.id, tipo: f.type ?? null, rodillo: f.trainer ?? null, inicio: f.start_date ?? f.start_date_local ?? null });
    }
  }

  const tanda: TandaDelHistorico = { miradas: 0, encontrados: 0, siguiente: null };
  let ultima: string | null = null;
  let cortada = false;
  for (const fila of filas) {
    if (ahora() - empieza > PRESUPUESTO_MS) {
      cortada = true;
      break;
    }
    ultima = fila.actividad_id;
    const actividad = actividades.get(fila.actividad_id);
    const traza = actividad ? trazaDeLaFila(fila) : null;
    if (!actividad || !traza) continue;
    const pasos = await medirYGuardar(supabase, segmento, actividad, traza);
    if (pasos == null) continue;
    tanda.miradas++;
    tanda.encontrados += pasos;
  }

  if (cortada || filas.length === TRAZAS_POR_TANDA) {
    // Cortada antes de mirar ninguna: se vuelve a pedir desde el mismo sitio.
    tanda.siguiente = ultima ?? cursor ?? "";
    return { ok: true, tanda };
  }
  const { error } = await supabase.from("segmentos").update({ buscado_at: new Date().toISOString() }).eq("id", segmentoId).eq("athlete_id", athleteId);
  if (error) console.error("[segmentos] histórico: buscado_at", error.message);
  return { ok: true, tanda };
}
