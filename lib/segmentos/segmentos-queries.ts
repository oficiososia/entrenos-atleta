import "server-only";

import { cache } from "react";

import { leerTodas } from "@/lib/actividades/leer";
import type { FilaDeTraza } from "@/lib/actividades/traza-resumida";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { deporteDeLaActividad } from "./detectar";
import { ordenarLaLista, resumenDePasos, type PasoBreve, type SegmentoEnLaLista } from "./resumen";
import {
  COLUMNAS_DE_PASO,
  COLUMNAS_DE_SEGMENTO,
  COLUMNAS_DE_SEGMENTO_CON_FORMA,
  pasoDeFila,
  segmentoConFormaDeFila,
  segmentoDeFila,
  type DeporteDeSegmento,
  type FilaDePaso,
  type FilaDeSegmento,
  type PasoPorSegmento,
  type SegmentoConForma,
} from "./segmento";

/**
 * LEER «MIS SEGMENTOS» del atleta que ha entrado (tablas `segmentos` y
 * `segmento_pasos`, migración 20261119100000 de entrenos-online; el modelo, en
 * `segmento.ts`). SOLO LEE: aquí no se mide nada — los pasos se guardan al
 * llegar una actividad (`al-llegar.ts`) y al crear el segmento o pulsar
 * «Buscar otra vez» (`historico.ts`).
 *
 *   · `leerMisSegmentos`: la lista, cada uno con el resumen de sus pasos;
 *   · `leerSegmento`: uno con su forma y todos sus pasos (la ficha);
 *   · `leerOrigenDeActividad`: el recorrido de una actividad suya, para la
 *     pantalla de crear (su traza resumida, sin la potencia ni el pulso);
 *   · `leerActividadesConRecorrido`: sus últimas salidas de las que se puede
 *     crear un segmento.
 *
 * La RLS ya deja ver solo lo suyo; el filtro por atleta va igual. Si las
 * tablas aún no existen (Nexo desplegado antes que la migración) se dice
 * `sin-tabla` y las pantallas lo cuentan sin romperse; cualquier otro fallo es
 * `error`, nunca una lista vacía.
 *
 * Lo llaman las páginas de `/rutas/segmentos`.
 */
export type Lectura<T> = { estado: "ok"; datos: T } | { estado: "sin-tabla" } | { estado: "error" };

function fallo<T>(donde: string, error: { code?: string; message?: string }): Lectura<T> {
  if (error.code === "PGRST205" || error.code === "42P01") {
    console.warn(`[segmentos] ${donde}: la tabla aún no existe (falta la migración 20261119100000)`);
    return { estado: "sin-tabla" };
  }
  console.error(`[segmentos] ${donde}`, error.message);
  return { estado: "error" };
}

interface FilaBreve {
  segmento_id: string;
  actividad_id: string;
  inicio_at: string;
  duracion_s: number;
  pausa_s: number;
  calidad: PasoBreve["calidad"];
}

export const leerMisSegmentos = cache(async (): Promise<Lectura<SegmentoEnLaLista[]>> => {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: [] };
  const supabase = await createClient();
  const [s, p] = await Promise.all([
    supabase.from("segmentos").select(COLUMNAS_DE_SEGMENTO).eq("athlete_id", athleteId).order("created_at", { ascending: false }),
    leerTodas<FilaBreve>((desde, hasta) =>
      supabase
        .from("segmento_pasos")
        .select("segmento_id, actividad_id, inicio_at, duracion_s, pausa_s, calidad")
        .eq("athlete_id", athleteId)
        .order("id")
        .range(desde, hasta),
    ),
  ]);
  if (s.error) return fallo("lista", s.error);
  if (p.error) return fallo("pasos de la lista", p.error);
  const porSegmento = new Map<string, PasoBreve[]>();
  for (const f of p.filas) {
    const paso: PasoBreve = { actividadId: f.actividad_id, inicioAt: f.inicio_at, duracionS: f.duracion_s, pausaS: f.pausa_s, calidad: f.calidad };
    const lista = porSegmento.get(f.segmento_id);
    if (lista) lista.push(paso);
    else porSegmento.set(f.segmento_id, [paso]);
  }
  const lista: SegmentoEnLaLista[] = [];
  for (const fila of (s.data ?? []) as unknown as FilaDeSegmento[]) {
    const segmento = segmentoDeFila(fila);
    if (segmento) lista.push({ ...segmento, resumen: resumenDePasos(porSegmento.get(segmento.id) ?? []) });
  }
  return { estado: "ok", datos: ordenarLaLista(lista) };
});

export interface SegmentoConPasos {
  segmento: SegmentoConForma;
  /** Del más reciente al más antiguo. */
  pasos: PasoPorSegmento[];
}

/** Un segmento suyo con su forma y sus pasos; `datos: null` si no existe o no es suyo. */
export async function leerSegmento(id: string): Promise<Lectura<SegmentoConPasos | null>> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: null };
  const supabase = await createClient();
  const [s, p] = await Promise.all([
    supabase.from("segmentos").select(COLUMNAS_DE_SEGMENTO_CON_FORMA).eq("id", id).eq("athlete_id", athleteId).maybeSingle(),
    leerTodas<FilaDePaso>((desde, hasta) =>
      supabase
        .from("segmento_pasos")
        .select(COLUMNAS_DE_PASO)
        .eq("segmento_id", id)
        .eq("athlete_id", athleteId)
        .order("inicio_at", { ascending: false })
        .order("id")
        .range(desde, hasta),
    ),
  ]);
  if (s.error) return fallo("ficha", s.error);
  if (p.error) return fallo("pasos de la ficha", p.error);
  const segmento = s.data ? segmentoConFormaDeFila(s.data as unknown as FilaDeSegmento) : null;
  if (!segmento) return { estado: "ok", datos: null };
  return { estado: "ok", datos: { segmento, pasos: p.filas.map(pasoDeFila).filter((x): x is PasoPorSegmento => x !== null) } };
}

/** Lo que la pantalla de crear necesita de la actividad de origen. */
export interface OrigenDeActividad {
  actividadId: string;
  nombre: string;
  /** El día local de la salida (`AAAA-MM-DD`). */
  dia: string;
  deporte: DeporteDeSegmento;
  /** Su traza resumida, solo con el tiempo, la distancia y la altitud: lo que la pantalla enseña. */
  traza: Pick<FilaDeTraza, "version" | "polilinea" | "canales" | "min_lat" | "min_lon" | "max_lat" | "max_lon">;
}

const CANALES_DE_LA_PANTALLA = ["t_s", "d_m", "mov_s", "alt_m"] as const;

/**
 * El recorrido de una actividad suya (de intervals.icu) para crear un
 * segmento; `datos: null` si no es suya, no tiene traza guardada o no es de
 * bici ni de carrera al aire libre.
 */
export async function leerOrigenDeActividad(actividadId: string): Promise<Lectura<OrigenDeActividad | null>> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: null };
  const supabase = await createClient();
  const [t, a] = await Promise.all([
    supabase
      .from("actividad_trazas")
      .select("version, polilinea, canales, min_lat, min_lon, max_lat, max_lon")
      .eq("actividad_id", actividadId)
      .eq("athlete_id", athleteId)
      .maybeSingle(),
    supabase.from("intervals_activities").select("name, type, trainer, start_date_local").eq("id", actividadId).eq("athlete_id", athleteId).maybeSingle(),
  ]);
  if (t.error) return fallo("origen: traza", t.error);
  if (a.error) return fallo("origen: actividad", a.error);
  if (!t.data || !a.data) return { estado: "ok", datos: null };
  const deporte = deporteDeLaActividad({ tipo: a.data.type, rodillo: a.data.trainer });
  if (!deporte) return { estado: "ok", datos: null };
  const todos = (t.data.canales ?? {}) as Record<string, string>;
  const canales: Record<string, string> = {};
  for (const c of CANALES_DE_LA_PANTALLA) if (typeof todos[c] === "string") canales[c] = todos[c];
  return {
    estado: "ok",
    datos: {
      actividadId,
      nombre: a.data.name ?? "Actividad",
      dia: String(a.data.start_date_local).slice(0, 10),
      deporte,
      traza: { ...t.data, canales },
    },
  };
}

export interface ActividadConRecorrido {
  id: string;
  nombre: string;
  dia: string;
  deporte: DeporteDeSegmento;
  distanciaM: number | null;
}

/** Cuántas de sus últimas salidas se miran, y cuántas se enseñan. */
const SALIDAS_QUE_SE_MIRAN = 200;
export const SALIDAS_PARA_ELEGIR = 60;

/** Sus últimas salidas de bici y carrera con recorrido guardado, de la más reciente a la más antigua. */
export async function leerActividadesConRecorrido(): Promise<Lectura<ActividadConRecorrido[]>> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: [] };
  const supabase = await createClient();
  const a = await supabase
    .from("intervals_activities")
    .select("id, name, type, trainer, start_date_local, distance_m")
    .eq("athlete_id", athleteId)
    .order("start_date_local", { ascending: false })
    .limit(SALIDAS_QUE_SE_MIRAN);
  if (a.error) return fallo("salidas", a.error);
  const salidas: ActividadConRecorrido[] = [];
  for (const f of a.data ?? []) {
    const deporte = deporteDeLaActividad({ tipo: f.type, rodillo: f.trainer });
    if (deporte) salidas.push({ id: f.id, nombre: f.name ?? "Actividad", dia: String(f.start_date_local).slice(0, 10), deporte, distanciaM: f.distance_m ?? null });
  }
  if (salidas.length === 0) return { estado: "ok", datos: [] };
  const t = await supabase.from("actividad_trazas").select("actividad_id").eq("athlete_id", athleteId).in("actividad_id", salidas.map((s) => s.id));
  if (t.error) return fallo("salidas: trazas", t.error);
  const conTraza = new Set((t.data ?? []).map((f) => f.actividad_id as string));
  return { estado: "ok", datos: salidas.filter((s) => conTraza.has(s.id)).slice(0, SALIDAS_PARA_ELEGIR) };
}

/** ¿Tiene esta actividad un recorrido del que crear un segmento? Para pintar o no el botón. Si falla, que no. */
export async function tieneRecorridoParaSegmento(actividadId: string, tipo: string | null, rodillo: boolean | null): Promise<boolean> {
  if (!deporteDeLaActividad({ tipo, rodillo })) return false;
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.from("actividad_trazas").select("actividad_id").eq("actividad_id", actividadId).eq("athlete_id", athleteId).maybeSingle();
  return !error && !!data;
}
