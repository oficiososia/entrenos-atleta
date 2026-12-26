import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { nombreDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import type { Database } from "@/lib/database.types";
import { esClaveInsignia, tituloDeInsignia } from "@/lib/grupo-social/insignias";
import { createClient } from "@/lib/supabase/server";

import {
  componerAvisos,
  diaEnMadrid,
  nombreEnFrase,
  SIN_FUENTES,
  sumarDias,
  type FilaCarrera,
  type FilaInsigniaGanada,
  type FilaMensaje,
  type FilaSesionComentada,
  type FilaSesionNueva,
  type Fuentes,
} from "./componer";
import { novedadesDeLaCampana, sueloDeLaCampana } from "./campana";
import { NADA_LEIDO, type Leidos } from "./leidos";
import { VENTANA_DIAS, type Aviso, type Novedad } from "./modelo";

/**
 * leer.ts — LOS AVISOS DEL ATLETA, leídos y compuestos en el servidor.
 *
 * `leerAvisos` es LA función de la que cuelga la pantalla. Hoy compone los
 * avisos de cuatro lecturas pequeñas, cada una con su tope y su ventana de 14
 * días (ninguna recorre el historial):
 *
 *   1. `coach_athlete_messages`: los 20 últimos comentarios de tu entrenador
 *      en una sesión (los mensajes sueltos del chat no: son del chat);
 *   2. `workout_assignments`: las 40 últimas sesiones creadas, de hoy a cuatro semanas;
 *   3. `grupo_insignias`: tus 10 últimas insignias de la ventana;
 *   4. `athlete_goal_events`: tus carreras de hoy en adelante (y las de tu grupo).
 *
 * Y dos de adorno, que la campana no hace: el nombre de tu entrenador y las
 * sesiones de sus comentarios (para decir «tu sesión de bici del martes»).
 *
 * LA CAMPANA DE «HOY» NO PAGA ESO (`leerNovedades`): solo pregunta por lo que
 * todavía puede estar sin leer en este dispositivo, es decir, lo llegado
 * después de su último «todo leído» (`hasta`, en la cookie de `leidos.ts`).
 * Son dos lecturas con ese suelo, casi siempre vacías (sesiones nuevas e
 * insignias), y una tercera (comentarios) solo si el chat tiene algo sin
 * leer, que «Hoy» ya lo sabe. Las carreras salen de la carga de «Hoy».
 *
 * EL DÍA QUE EXISTA LA TABLA `avisos` (propuesta, sin aplicar, en
 * `entrenos-online/supabase/migrations/PROPUESTA_NO_APLICADA_avisos.sql`),
 * este archivo es lo único que cambia: `leerAvisos` pasa a ser una lectura de
 * `avisos_mios()` y devuelve la misma forma (`Aviso[]`). La pantalla, la
 * campana y lo leído (`leidos.ts`, que entonces sale de `leido_en`) no se
 * enteran.
 */

type Supa = SupabaseClient<Database>;

export type LecturaDeAvisos =
  | {
      estado: "ok";
      avisos: Aviso[];
      /** Alguna fuente no contestó: la lista puede estar incompleta. */
      incompleto: boolean;
    }
  /** No contestó ninguna. */
  | { estado: "fallo" };

/** Quién lee: lo justo de su ficha. */
export interface AtletaDeAvisos {
  id: string;
  coach_id: string | null;
}

interface Opciones {
  ahora?: Date;
  /** Las carreras, si quien llama ya las tiene (Hoy): se ahorra su lectura. `null`: fallaron. */
  carreras?: Promise<readonly FilaCarrera[] | null>;
}

const TOPE_DE_MENSAJES = 20;
const TOPE_DE_SESIONES_NUEVAS = 40;
/**
 * Hasta cuándo se miran las sesiones nuevas. La tabla no lleva el atleta (lo
 * decide la RLS, fila a fila): acotar los días acota las filas que la RLS
 * tiene que mirar. Cuatro semanas es MENOS de lo que ya lee el mes del
 * Calendario con esa misma regla, y lo nuevo que importa es lo que viene.
 */
const DIAS_DE_PLAN_A_LA_VISTA = 28;
const TOPE_DE_SESIONES_COMENTADAS = 10;
const TOPE_DE_INSIGNIAS = 10;
const UN_DIA_MS = 86_400_000;

type Resultado<T> = { ok: true; datos: T } | { ok: false };

async function intentar<T>(que: string, lectura: () => PromiseLike<T | null>): Promise<Resultado<T>> {
  try {
    const datos = await lectura();
    return datos == null ? { ok: false } : { ok: true, datos };
  } catch (e) {
    console.error(`[avisos] ${que}`, e);
    return { ok: false };
  }
}

async function leerMensajes(supabase: Supa, atleta: AtletaDeAvisos, desde: string, conTexto: boolean) {
  const { data, error } = await supabase
    .from("coach_athlete_messages")
    .select(conTexto ? "id, body, created_at, read_at, assignment_id" : "id, created_at, read_at, assignment_id")
    .eq("athlete_id", atleta.id)
    .eq("sender_role", "coach")
    // Solo lo anclado a una sesión: un mensaje suelto es del globo del chat.
    .not("assignment_id", "is", null)
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(TOPE_DE_MENSAJES);
  if (error) {
    console.error("[avisos] mensajes", error.message);
    return null;
  }
  return ((data ?? []) as unknown as Partial<FilaMensaje>[]).map<FilaMensaje>((m) => ({
    id: String(m.id),
    body: m.body ?? null,
    created_at: String(m.created_at),
    read_at: m.read_at ?? null,
    assignment_id: m.assignment_id ?? null,
  }));
}

/** Las sesiones creadas en la ventana, de hoy a cuatro semanas. La RLS deja ver solo las suyas. */
async function leerSesionesNuevas(supabase: Supa, desde: string, hoy: string): Promise<FilaSesionNueva[] | null> {
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("id, scheduled_date, created_at")
    .gte("scheduled_date", hoy)
    .lte("scheduled_date", sumarDias(hoy, DIAS_DE_PLAN_A_LA_VISTA))
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(TOPE_DE_SESIONES_NUEVAS);
  if (error) {
    console.error("[avisos] sesiones nuevas", error.message);
    return null;
  }
  return data ?? [];
}

/**
 * Sus insignias ganadas desde `desde`. Lee la tabla (la RLS deja ver las
 * propias) por su índice `(athlete_id, ganada_en desc)`: la vitrina
 * (`grupo_insignias_de`) las trae TODAS, y aquí solo hacen falta las últimas.
 */
async function leerInsignias(supabase: Supa, atleta: AtletaDeAvisos, desde: string): Promise<FilaInsigniaGanada[] | null> {
  const { data, error } = await supabase
    .from("grupo_insignias")
    .select("id, athlete_id, clave, periodo, ganada_en")
    // Solo las suyas: nunca un aviso con lo de otro.
    .eq("athlete_id", atleta.id)
    .gte("ganada_en", desde)
    .order("ganada_en", { ascending: false })
    .limit(TOPE_DE_INSIGNIAS);
  if (error) {
    console.error("[avisos] insignias", error.message);
    return null;
  }
  const out: FilaInsigniaGanada[] = [];
  for (const f of data ?? []) {
    if (f.athlete_id !== atleta.id || !esClaveInsignia(f.clave) || typeof f.ganada_en !== "string") continue;
    out.push({ id: String(f.id), titulo: tituloDeInsignia(f.clave, String(f.periodo ?? "")), ganada_en: f.ganada_en });
  }
  return out;
}

async function leerCarreras(supabase: Supa, atleta: AtletaDeAvisos, hoy: string): Promise<FilaCarrera[] | null> {
  const eventos = await fetchMyGoalEvents(supabase, atleta.id, { futureOnly: true, todayIso: hoy });
  return eventos ? eventos.map((e) => ({ id: e.id, name: e.name, event_date: e.event_date })) : null;
}

async function leerEntrenador(supabase: Supa, atleta: AtletaDeAvisos): Promise<string> {
  if (!atleta.coach_id) return SIN_FUENTES.entrenador;
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", atleta.coach_id).maybeSingle();
  if (error) console.error("[avisos] entrenador", error.message);
  return nombreEnFrase(nombreDelEntrenador(data?.display_name));
}

async function leerSesionesComentadas(supabase: Supa, ids: readonly string[]): Promise<FilaSesionComentada[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("id, scheduled_date, workout_sessions!workout_assignments_session_id_fkey ( disciplines ( code ) )")
    .in("id", ids.slice(0, TOPE_DE_SESIONES_COMENTADAS))
    .limit(TOPE_DE_SESIONES_COMENTADAS);
  if (error) {
    console.error("[avisos] sesiones comentadas", error.message);
    return [];
  }
  type Fila = { id: string; scheduled_date: string; workout_sessions: { disciplines: { code: string | null } | null } | null };
  return ((data ?? []) as unknown as Fila[]).map((s) => ({
    id: s.id,
    scheduled_date: s.scheduled_date,
    disciplina: s.workout_sessions?.disciplines?.code ?? null,
  }));
}

async function leerFuentes(
  supabase: Supa,
  atleta: AtletaDeAvisos,
  ahora: Date,
  {
    adorno,
    carreras,
    desdeMs,
    conComentarios,
  }: {
    adorno: boolean;
    carreras?: Opciones["carreras"];
    /** El suelo de las lecturas, si es más reciente que la ventana (la campana). */
    desdeMs?: number;
    /** `false`: no hay comentario sin leer que buscar, y no se pregunta. */
    conComentarios?: Promise<boolean>;
  },
): Promise<{ fuentes: Fuentes; fallos: number; total: number }> {
  const ventana = ahora.getTime() - VENTANA_DIAS * UN_DIA_MS;
  const desde = new Date(Math.max(ventana, desdeMs ?? 0)).toISOString();
  const hoy = diaEnMadrid(ahora);

  const [mensajes, nuevas, insignias, lasCarreras, entrenador] = await Promise.all([
    intentar("mensajes", async () => ((await (conComentarios ?? true)) ? leerMensajes(supabase, atleta, desde, adorno) : [])),
    intentar("sesiones nuevas", () => leerSesionesNuevas(supabase, desde, hoy)),
    intentar("insignias", () => leerInsignias(supabase, atleta, desde)),
    intentar("carreras", () => carreras ?? leerCarreras(supabase, atleta, hoy)),
    adorno ? leerEntrenador(supabase, atleta).catch(() => SIN_FUENTES.entrenador) : SIN_FUENTES.entrenador,
  ]);

  const comentadas = mensajes.ok ? [...new Set(mensajes.datos.flatMap((m) => (m.assignment_id ? [m.assignment_id] : [])))] : [];
  const sesiones = adorno ? await leerSesionesComentadas(supabase, comentadas).catch(() => []) : [];

  const resultados = [mensajes, nuevas, insignias, lasCarreras];
  return {
    fuentes: {
      entrenador,
      mensajes: mensajes.ok ? mensajes.datos : [],
      sesiones,
      nuevas: nuevas.ok ? nuevas.datos : [],
      insignias: insignias.ok ? insignias.datos : [],
      carreras: lasCarreras.ok ? lasCarreras.datos : [],
    },
    fallos: resultados.filter((r) => !r.ok).length,
    total: resultados.length,
  };
}

/**
 * Los avisos del atleta, lo último primero. NUNCA lanza: si no contesta
 * ninguna fuente, `fallo`; si falta alguna, lo que haya e `incompleto`.
 */
export async function leerAvisos(atleta: AtletaDeAvisos, { ahora = new Date(), carreras }: Opciones = {}): Promise<LecturaDeAvisos> {
  try {
    const supabase = await createClient();
    const { fuentes, fallos, total } = await leerFuentes(supabase, atleta, ahora, { adorno: true, carreras });
    if (fallos === total) return { estado: "fallo" };
    return { estado: "ok", avisos: componerAvisos(fuentes, ahora), incompleto: fallos > 0 };
  } catch (e) {
    console.error("[avisos] leerAvisos", e);
    return { estado: "fallo" };
  }
}

interface OpcionesDeLaCampana extends Opciones {
  /** Lo leído en este dispositivo (la cookie que llegó al servidor). */
  leidos?: Promise<Leidos> | Leidos;
  /** Los mensajes de tu entrenador sin leer en el chat, si quien llama ya lo sabe (Hoy). */
  sinLeerEnElChat?: Promise<number>;
}

/**
 * Lo que la campana de «Hoy» necesita para su punto: los avisos que este
 * dispositivo AÚN PUEDE tener sin leer, con los mismos ids y las mismas horas
 * que pinta «Avisos», sin textos ni adorno.
 *
 * No recompone la pantalla: lo anterior a `leidos.hasta` está leído por
 * definición, así que las lecturas empiezan en `sueloDeLaCampana`
 * (`campana.ts` cuenta por qué un día antes). Y los comentarios solo se miran
 * si el chat tiene algo sin leer: sin eso, todos están leídos donde viven.
 *
 * Si algo falla, lo que haya: sin punto es mejor que una cabecera rota. NUNCA lanza.
 */
export async function leerNovedades(
  atleta: AtletaDeAvisos,
  { ahora = new Date(), carreras, leidos, sinLeerEnElChat }: OpcionesDeLaCampana = {},
): Promise<Novedad[]> {
  try {
    const [supabase, l] = await Promise.all([createClient(), Promise.resolve(leidos ?? NADA_LEIDO).catch(() => NADA_LEIDO)]);
    const { fuentes } = await leerFuentes(supabase, atleta, ahora, {
      adorno: false,
      carreras,
      desdeMs: sueloDeLaCampana(l, ahora),
      conComentarios: sinLeerEnElChat?.then((n) => n > 0, () => true),
    });
    return novedadesDeLaCampana(fuentes, ahora, l);
  } catch (e) {
    console.error("[avisos] leerNovedades", e);
    return [];
  }
}
