import "server-only";

import { cache } from "react";

import { leerTodas } from "@/lib/actividades/leer";
import { trazaDeLaFila, type FilaDeTraza } from "@/lib/actividades/traza-resumida";
import { currentAthleteIdOrNull, getCurrentAthlete } from "@/lib/auth";
import type { SegmentoEnElMapa } from "@/lib/rutas/mapa-de-trazas";
import { createClient } from "@/lib/supabase/server";

import { compararPasos, type TramoComparado } from "./comparar";
import { leerActividadesParaMedir, leerSalidasConRecorrido, type SalidaConRecorrido } from "./al-llegar";
import { deporteDeLaActividad } from "./detectar";
import { pasosEnLaActividad, subidasPropuestas, type PasoEnLaActividad, type SegmentoDelPaso, type SubidaPropuesta } from "./en-la-actividad";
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
 *   · `leerOrigenDeRuta`: lo mismo, de una ruta suya de «Mis rutas»;
 *   · `leerActividadesConRecorrido`: sus últimas salidas de las que se puede
 *     crear un segmento (de intervals.icu y de TrainingPeaks, cada una UNA
 *     vez);
 *   · `leerSegmentosDeLaSesion`: lo mismo que la siguiente, eligiendo la
 *     traza de la sesión (la de intervals.icu si la tiene; si no, la de su
 *     fichero de TrainingPeaks);
 *   · `leerSegmentosDeLaActividad`: lo que el detalle de una actividad enseña
 *     de esto — por qué segmentos suyos pasó y las subidas que se le proponen
 *     (se CALCULAN al pintar, de su traza; no se guarda nada). Va en DOS
 *     FASES, que la ficha usa sueltas para no esperar a la segunda:
 *     `empezarSegmentosDeLaActividad` (o `…DeLaSesion`: su traza y sus pasos,
 *     cada uno con su segmento: ya se sabe todo menos su puesto) y
 *     `acabarSegmentos` (todas las veces de cada segmento, para el puesto).
 *
 * LOS DEL ENTRENADOR (decisión D2 del dueño, paso 3): el atleta ve también los
 * segmentos de SU entrenador en los que tiene algún tiempo, marcados
 * (`delEntrenador`), con SUS pasos y nada más — nunca los de otro atleta, y
 * no puede cambiarlos. Uno del entrenador por el que aún no ha pasado NO sale:
 * aquí se enseña lo que ya hizo, no adónde ir. Hace falta la migración
 * 20261119110000 (sin ella la base no devuelve esas filas y no pasa nada).
 *
 * La RLS ya deja ver solo lo suyo; el filtro por dueño va igual. Si las
 * tablas aún no existen (Nexo desplegado antes que la migración) se dice
 * `sin-tabla` y las pantallas lo cuentan sin romperse; cualquier otro fallo es
 * `error`, nunca una lista vacía.
 *
 * Lo llaman las páginas de `/rutas/segmentos` y el detalle de una actividad
 * (`app/(app)/actividades/[id]/page.tsx`).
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

/** Quién ha entrado: su ficha y la de su entrenador. */
async function quienSoy(): Promise<{ athleteId: string; coachId: string | null } | null> {
  try {
    const atleta = await getCurrentAthlete();
    return atleta ? { athleteId: atleta.id, coachId: atleta.coach_id ?? null } : null;
  } catch {
    return null;
  }
}

/** El filtro de `segmentos` que deja los suyos y los de su entrenador (va en un `or`). */
const suyosYDeSuEntrenador = (yo: { athleteId: string; coachId: string | null }): string =>
  yo.coachId ? `athlete_id.eq.${yo.athleteId},coach_id.eq.${yo.coachId}` : `athlete_id.eq.${yo.athleteId}`;

interface FilaBreve {
  segmento_id: string;
  actividad_id: string;
  inicio_at: string;
  duracion_s: number;
  pausa_s: number;
  calidad: PasoBreve["calidad"];
}

export const leerMisSegmentos = cache(async (): Promise<Lectura<SegmentoEnLaLista[]>> => {
  const yo = await quienSoy();
  if (!yo) return { estado: "ok", datos: [] };
  const { athleteId } = yo;
  const supabase = await createClient();
  const [s, p] = await Promise.all([
    supabase.from("segmentos").select(COLUMNAS_DE_SEGMENTO).or(suyosYDeSuEntrenador(yo)).order("created_at", { ascending: false }),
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
    if (!segmento) continue;
    const suyos = porSegmento.get(segmento.id) ?? [];
    // Uno del entrenador sale solo si ya tiene algún tiempo suyo en él.
    if (segmento.delEntrenador && suyos.length === 0) continue;
    lista.push({ ...segmento, resumen: resumenDePasos(suyos) });
  }
  return { estado: "ok", datos: ordenarLaLista(lista) };
});

export interface SegmentoConPasos {
  segmento: SegmentoConForma;
  /** Del más reciente al más antiguo. */
  pasos: PasoPorSegmento[];
}

/**
 * Un segmento con su forma y SUS pasos: uno suyo, o uno de su entrenador en el
 * que tiene algún tiempo. `datos: null` si no existe, no le toca o es del
 * entrenador y aún no ha pasado por él.
 */
export async function leerSegmento(id: string): Promise<Lectura<SegmentoConPasos | null>> {
  const yo = await quienSoy();
  if (!yo) return { estado: "ok", datos: null };
  const { athleteId } = yo;
  const supabase = await createClient();
  const [s, p] = await Promise.all([
    supabase.from("segmentos").select(COLUMNAS_DE_SEGMENTO_CON_FORMA).eq("id", id).or(suyosYDeSuEntrenador(yo)).maybeSingle(),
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
  const pasos = p.filas.map(pasoDeFila).filter((x): x is PasoPorSegmento => x !== null);
  if (segmento.delEntrenador && pasos.length === 0) return { estado: "ok", datos: null };
  return { estado: "ok", datos: { segmento, pasos } };
}

/** Lo que la pantalla de crear necesita de la actividad de origen. */
export interface OrigenDeActividad {
  de: "actividad";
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
 * El recorrido de una actividad suya para crear un segmento (`actividadId` es
 * el id de la fuente de su traza: `i…` de intervals.icu o `tp-…` de
 * TrainingPeaks); `datos: null` si no es suya, no tiene traza guardada o no es
 * de bici ni de carrera al aire libre.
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
    // El deporte, el nombre y el día, de la lectura única de las dos fuentes (`i…` y `tp-…`).
    leerActividadesParaMedir(supabase, [actividadId]),
  ]);
  if (t.error) return fallo("origen: traza", t.error);
  if (!a) return { estado: "error" };
  const actividad = a.get(actividadId);
  if (!t.data || !actividad) return { estado: "ok", datos: null };
  const deporte = deporteDeLaActividad(actividad);
  if (!deporte) return { estado: "ok", datos: null };
  const todos = (t.data.canales ?? {}) as Record<string, string>;
  const canales: Record<string, string> = {};
  for (const c of CANALES_DE_LA_PANTALLA) if (typeof todos[c] === "string") canales[c] = todos[c];
  return {
    estado: "ok",
    datos: {
      de: "actividad",
      actividadId,
      nombre: actividad.nombre ?? "Actividad",
      dia: actividad.dia ?? "",
      deporte,
      traza: { ...t.data, canales },
    },
  };
}

/** Lo que la pantalla de crear necesita de una ruta guardada: su forma tal como está en la base (sin tiempo: nadie la ha recorrido). */
export interface OrigenDeRuta {
  de: "ruta";
  rutaId: string;
  nombre: string;
  deporte: DeporteDeSegmento;
  /** Polilínea (precisión 5) y sus alturas a la par, como en `athlete_routes`. */
  puntos: string;
  alturas: number[] | null;
}

/** De dónde sale un segmento nuevo. */
export type OrigenDeSegmentoNuevo = OrigenDeActividad | OrigenDeRuta;

/**
 * Una ruta suya de «Mis rutas» para crear un segmento; `datos: null` si no es
 * suya, o si va EN LÍNEA RECTA entre pueblos (no es un camino: ninguna salida
 * pasaría por él).
 */
export async function leerOrigenDeRuta(rutaId: string): Promise<Lectura<OrigenDeRuta | null>> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: null };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_routes")
    .select("nombre, deporte, puntos, alturas, en_linea_recta")
    .eq("id", rutaId)
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (error) return fallo("origen: ruta", error);
  if (!data || data.en_linea_recta || (data.deporte !== "bici" && data.deporte !== "carrera") || !data.puntos) return { estado: "ok", datos: null };
  return {
    estado: "ok",
    datos: { de: "ruta", rutaId, nombre: data.nombre, deporte: data.deporte, puntos: data.puntos, alturas: (data.alturas as number[] | null) ?? null },
  };
}

/** Una salida suya de la que se puede crear un segmento; su `id` es el de la fuente de su traza (`i…` o `tp-…`). */
export type ActividadConRecorrido = SalidaConRecorrido;

/** Cuántas de sus últimas actividades se miran (de cada fuente), y cuántas salidas se enseñan. */
const SALIDAS_QUE_SE_MIRAN = 200;
export const SALIDAS_PARA_ELEGIR = 60;

/**
 * Sus últimas salidas de bici y carrera con recorrido guardado, de la más
 * reciente a la más antigua: las de intervals.icu y las de TrainingPeaks,
 * cada salida UNA vez (`leerSalidasConRecorrido`).
 */
export async function leerActividadesConRecorrido(): Promise<Lectura<ActividadConRecorrido[]>> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "ok", datos: [] };
  const supabase = await createClient();
  const salidas = await leerSalidasConRecorrido(supabase, { athleteId, seMiran: SALIDAS_QUE_SE_MIRAN, cuantas: SALIDAS_PARA_ELEGIR });
  return salidas ? { estado: "ok", datos: salidas } : { estado: "error" };
}

/** Lo de «Mis segmentos» que enseña el detalle de una actividad. */
export interface SegmentosDeLaActividad {
  /** El id de la fuente de la traza con la que se ha medido (`i…` o `tp-…`): el que lleva «Crear segmento». */
  actividadId: string;
  deporte: DeporteDeSegmento;
  /** Por qué segmentos pasó (los suyos y los de su entrenador), en su orden; `null` si no se han podido leer (se dice, no se calla). */
  pasos: PasoEnLaActividad[] | null;
  /** Las subidas de su perfil que aún no son un segmento. */
  subidas: SubidaPropuesta[];
}

/** El segmento de un paso, embebido en su fila (la clave ajena `segmento_id`); `null` si la RLS no se lo deja ver. */
type FilaDelSegmento = Omit<SegmentoDelPaso, "delEntrenador"> & { athlete_id: string | null; coach_id: string | null };
type FilaDePasoConSegmento = FilaDePaso & { t_inicio_s: number; segmentos: FilaDelSegmento | null };

/** Un paso de esta salida antes de saber las demás veces: falta su puesto y lo que le saca el mejor. */
export type PasoPrevisto = Pick<PasoEnLaActividad, "paso" | "segmento" | "enEstaSalida"> & {
  /** Tendrá puesto (es un paso limpio). */
  conPuesto: boolean;
};

/**
 * Lo que se sabe tras la primera fase. `acabado`: no hay nada más que leer (no
 * pasó por ningún segmento que vea, o sus pasos no se han podido leer). Si no,
 * falta la segunda: las demás veces que hizo esos segmentos.
 */
export type SegmentosEmpezados =
  | { acabado: true; actividadId: string; datos: SegmentosDeLaActividad }
  | {
      acabado: false;
      actividadId: string;
      deporte: DeporteDeSegmento;
      /** Lo que ya se sabe que saldrá: los pasos, en su orden, y las subidas (estas, definitivas). */
      previsto: { pasos: PasoPrevisto[]; subidas: SubidaPropuesta[] };
      /** Lo que necesita la segunda fase. */
      falta: { athleteId: string; pasos: PasoPorSegmento[]; segmentos: ReadonlyMap<string, SegmentoDelPaso> };
    };

/**
 * Los segmentos embebidos que puede ver AQUÍ: los suyos y los de su entrenador.
 * Es la regla de `suyosYDeSuEntrenador`, que en un embebido no se puede pedir
 * como filtro sin perder el paso: quien además entrena ve por la RLS los de
 * otros, y esos no son de esta pantalla.
 */
function segmentosQueVe(filas: readonly FilaDePasoConSegmento[], yo: { athleteId: string; coachId: string | null }): Map<string, SegmentoDelPaso> {
  const segmentos = new Map<string, SegmentoDelPaso>();
  for (const { segmentos: f } of filas) {
    if (!f || !(f.athlete_id === yo.athleteId || (yo.coachId !== null && f.coach_id === yo.coachId))) continue;
    if ((f.deporte === "bici" || f.deporte === "carrera") && typeof f.nombre === "string") {
      segmentos.set(f.id, { id: f.id, nombre: f.nombre, deporte: f.deporte, tipo: f.tipo, delEntrenador: f.coach_id != null });
    }
  }
  return segmentos;
}

/**
 * Lo de los segmentos de UNA actividad suya (`actividadId` es el id de la
 * fuente de su traza: `i…` o `tp-…`): `null` si de
 * ella no se puede crear un segmento (no es de bici ni de carrera al aire
 * libre, o no tiene su traza resumida guardada) — entonces el detalle no
 * enseña nada de esto, ni «Crear segmento».
 *
 * SOLO LEE: los pasos son los que ya midió el detector al llegar la actividad
 * o al crear cada segmento; las subidas se calculan aquí, de la traza, y no se
 * guardan. Sin las tablas (migración sin aplicar) no hay pasos ni propuestas.
 */
export async function leerSegmentosDeLaActividad(actividadId: string, tipo: string | null, rodillo: boolean | null): Promise<SegmentosDeLaActividad | null> {
  const empezados = await empezarSegmentosDeLaActividad(actividadId, tipo, rodillo);
  return empezados && acabarSegmentos(empezados);
}

/** PRIMERA FASE: su traza y los pasos de ESTA salida, cada uno con su segmento (dos lecturas a la vez). `null`, como arriba. */
export async function empezarSegmentosDeLaActividad(actividadId: string, tipo: string | null, rodillo: boolean | null): Promise<SegmentosEmpezados | null> {
  const deporte = deporteDeLaActividad({ tipo, rodillo });
  if (!deporte) return null;
  const yo = await quienSoy();
  if (!yo) return null;
  const { athleteId } = yo;
  const supabase = await createClient();
  const [t, p] = await Promise.all([
    supabase
      .from("actividad_trazas")
      .select("version, polilinea, canales, min_lat, min_lon, max_lat, max_lon")
      .eq("actividad_id", actividadId)
      .eq("athlete_id", athleteId)
      .maybeSingle(),
    supabase
      .from("segmento_pasos")
      .select(`${COLUMNAS_DE_PASO}, t_inicio_s, segmentos(id, nombre, deporte, tipo, athlete_id, coach_id)`)
      .eq("actividad_id", actividadId)
      .eq("athlete_id", athleteId)
      .order("inicio_at"),
  ]);
  if (t.error) console.error("[segmentos] actividad: traza", t.error.message);
  const traza = t.data ? trazaDeLaFila(t.data as Pick<FilaDeTraza, "version" | "polilinea" | "canales" | "min_lat" | "min_lon" | "max_lat" | "max_lon">) : null;
  if (!traza) return null;
  if (p.error) {
    // Sin las tablas no hay nada que enseñar ni que guardar; otro fallo se dice.
    const pasos = fallo("actividad: pasos", p.error).estado === "sin-tabla" ? [] : null;
    return { acabado: true, actividadId, datos: { actividadId, deporte, pasos, subidas: [] } };
  }
  const filas = (p.data ?? []) as unknown as FilaDePasoConSegmento[];
  const segmentos = segmentosQueVe(filas, yo);
  // Un paso por un segmento que no ve ni sale ni tapa una subida.
  const queVe = filas.filter((f) => segmentos.has(f.segmento_id));
  const subidas = subidasPropuestas(
    traza,
    deporte,
    queVe.map((f) => ({ tInicioS: f.t_inicio_s, duracionS: f.duracion_s })),
  );
  const pasos = queVe.map(pasoDeFila).filter((x): x is PasoPorSegmento => x !== null);
  if (pasos.length === 0) return { acabado: true, actividadId, datos: { actividadId, deporte, pasos: [], subidas } };
  return {
    acabado: false,
    actividadId,
    deporte,
    previsto: {
      // La misma cuenta que la segunda fase, aún sin las demás veces: así el orden es el que tendrán.
      pasos: pasosEnLaActividad(pasos, segmentos, new Map()).map(({ paso, segmento, enEstaSalida, puesto }) => ({ paso, segmento, enEstaSalida, conPuesto: puesto != null })),
      subidas,
    },
    falta: { athleteId, pasos, segmentos },
  };
}

/** Lo que se enseña cuando los segmentos de una salida no se han podido leer: se dice, no se calla. */
export const segmentosSinLeer = (e: { actividadId: string; deporte: DeporteDeSegmento }): SegmentosDeLaActividad => ({
  actividadId: e.actividadId,
  deporte: e.deporte,
  pasos: null,
  subidas: [],
});

/** SEGUNDA FASE: todas las veces que hizo esos segmentos (una lectura), para el puesto de cada paso. Sin nada que leer, lo que ya había. */
export async function acabarSegmentos(empezados: SegmentosEmpezados): Promise<SegmentosDeLaActividad> {
  if (empezados.acabado) return empezados.datos;
  const { actividadId, deporte, previsto, falta } = empezados;
  const supabase = await createClient();
  const todos = await leerTodas<FilaBreve>((desde, hasta) =>
    supabase
      .from("segmento_pasos")
      .select("segmento_id, actividad_id, inicio_at, duracion_s, pausa_s, calidad")
      .in("segmento_id", [...falta.segmentos.keys()])
      .eq("athlete_id", falta.athleteId)
      .order("id")
      .range(desde, hasta),
  );
  if (todos.error) {
    console.error("[segmentos] actividad: todas las veces", todos.error.message);
    return segmentosSinLeer(empezados);
  }
  const deCadaSegmento = new Map<string, PasoBreve[]>();
  for (const f of todos.filas) {
    const paso: PasoBreve = { actividadId: f.actividad_id, inicioAt: f.inicio_at, duracionS: f.duracion_s, pausaS: f.pausa_s, calidad: f.calidad };
    const lista = deCadaSegmento.get(f.segmento_id);
    if (lista) lista.push(paso);
    else deCadaSegmento.set(f.segmento_id, [paso]);
  }
  return { actividadId, deporte, pasos: pasosEnLaActividad(falta.pasos, falta.segmentos, deCadaSegmento), subidas: previsto.subidas };
}

/**
 * Lo mismo, de una SESIÓN que puede estar por las dos fuentes: con la traza de
 * intervals.icu si la tiene (manda ella: es la que se mide) y, si no, con la
 * de su fichero de TrainingPeaks (las que guarda la importación de su
 * entrenador). `null` si ninguna tiene traza.
 */
export async function leerSegmentosDeLaSesion(sesion: {
  intervals_id: string | null;
  trainingpeaks_id: string | null;
  sport_type: string | null;
  trainer: boolean | null;
}): Promise<SegmentosDeLaActividad | null> {
  const empezados = await empezarSegmentosDeLaSesion(sesion);
  return empezados && acabarSegmentos(empezados);
}

/** La primera fase de `leerSegmentosDeLaSesion`: elige la traza y lee los pasos de esa salida. */
export async function empezarSegmentosDeLaSesion(sesion: Parameters<typeof leerSegmentosDeLaSesion>[0]): Promise<SegmentosEmpezados | null> {
  for (const id of [sesion.intervals_id, sesion.trainingpeaks_id]) {
    const r = id ? await empezarSegmentosDeLaActividad(id, sesion.sport_type, sesion.trainer) : null;
    if (r) return r;
  }
  return null;
}

export type { SegmentoEnElMapa };

/**
 * Las líneas de los segmentos de la lista (los suyos y los de su entrenador por los que ha pasado), sin archivados,
 * para su capa en `/rutas/mapa` (`MIS-SEGMENTOS.md` §5.1). Sin la tabla, ninguno: el mapa sale igual.
 */
export async function leerSegmentosDelMapa(): Promise<SegmentoEnElMapa[]> {
  const lista = await leerMisSegmentos();
  if (lista.estado !== "ok") return [];
  const vivos = lista.datos.filter((s) => !s.archivadoAt);
  if (vivos.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("segmentos")
    .select("id, puntos")
    .in(
      "id",
      vivos.map((s) => s.id),
    );
  if (error) {
    console.error("[segmentos] mapa", error.message);
    return [];
  }
  const lineas = new Map((data ?? []).map((f) => [f.id as string, f.puntos as string | null]));
  return vivos.flatMap((s) => {
    const p = lineas.get(s.id);
    return p ? [{ id: s.id, nombre: s.nombre, deporte: s.deporte, largoM: s.largoM, p }] : [];
  });
}

/** Dos pasos por un segmento, tramo a tramo (`lib/segmentos/comparar.ts`). */
export interface ComparacionDePasos {
  segmento: SegmentoConForma;
  /** Todos sus pasos, para elegir (del más reciente al más antiguo). */
  pasos: PasoPorSegmento[];
  a: PasoPorSegmento;
  b: PasoPorSegmento;
  /** `null` si alguna de las dos trazas no está o no se puede partir. */
  tramos: TramoComparado[] | null;
}

/**
 * La comparación de dos pasos suyos por un segmento. Sin `a` o `b` válidos: A, su mejor paso limpio, y B, el último
 * que no sea A. `datos: null` si el segmento no le toca o tiene menos de dos pasos. SOLO LEE.
 */
export async function leerComparacion(segmentoId: string, pedidoA: string | null, pedidoB: string | null): Promise<Lectura<ComparacionDePasos | null>> {
  const ficha = await leerSegmento(segmentoId);
  if (ficha.estado !== "ok") return ficha;
  if (!ficha.datos || ficha.datos.pasos.length < 2) return { estado: "ok", datos: null };
  const { segmento, pasos } = ficha.datos;
  const mejor = pasos.filter((p) => p.calidad === "ok").reduce<PasoPorSegmento | null>((m, p) => (!m || p.duracionS < m.duracionS ? p : m), null) ?? pasos[0];
  let a = pasos.find((p) => p.id === pedidoA) ?? mejor;
  let b = pasos.find((p) => p.id === pedidoB && p.id !== a.id) ?? pasos.find((p) => p.id !== a.id)!;
  if (a.id === b.id) [a, b] = [pasos[0], pasos[1]];

  const supabase = await createClient();
  const [inicios, trazas] = await Promise.all([
    supabase.from("segmento_pasos").select("id, t_inicio_s").in("id", [a.id, b.id]),
    supabase
      .from("actividad_trazas")
      .select("actividad_id, version, polilinea, canales, min_lat, min_lon, max_lat, max_lon")
      .in("actividad_id", [...new Set([a.actividadId, b.actividadId])]),
  ]);
  if (inicios.error) console.error("[segmentos] comparar: inicios", inicios.error.message);
  if (trazas.error) console.error("[segmentos] comparar: trazas", trazas.error.message);
  const inicio = new Map((inicios.data ?? []).map((f) => [f.id as string, Number(f.t_inicio_s)]));
  const traza = new Map(
    ((trazas.data ?? []) as unknown as Array<FilaDeTraza & { actividad_id: string }>).map((f) => [f.actividad_id, trazaDeLaFila(f)] as const),
  );
  const ta = traza.get(a.actividadId);
  const tb = traza.get(b.actividadId);
  const ia = inicio.get(a.id);
  const ib = inicio.get(b.id);
  const tramos =
    ta && tb && Number.isFinite(ia) && Number.isFinite(ib)
      ? compararPasos(ta, { t_inicio_s: ia!, distancia_m: a.distanciaM }, tb, { t_inicio_s: ib!, distancia_m: b.distanciaM }, segmento.largoM)
      : null;
  return { estado: "ok", datos: { segmento, pasos, a, b, tramos } };
}
