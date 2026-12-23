import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { nombreDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import type { Database } from "@/lib/database.types";
import { RPC_GRUPO } from "@/lib/grupo-social/contrato";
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
import { aNovedad, VENTANA_DIAS, type Aviso, type Novedad } from "./modelo";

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
 *   3. `grupo_insignias_de(tú)`: tus insignias;
 *   4. `athlete_goal_events`: tus carreras de hoy en adelante (y las de tu grupo).
 *
 * Y dos de adorno, que la campana no hace: el nombre de tu entrenador y las
 * sesiones de sus comentarios (para decir «tu sesión de bici del martes»).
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

async function leerInsignias(supabase: Supa, atleta: AtletaDeAvisos): Promise<FilaInsigniaGanada[] | null> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.insigniasDe, { p_athlete_id: atleta.id });
  if (error) {
    // Sin grupo o sin permiso no hay insignias: no es un fallo de la pantalla.
    console.error("[avisos] insignias", error.message);
    return null;
  }
  const out: FilaInsigniaGanada[] = [];
  for (const f of Array.isArray(data) ? data : []) {
    // Solo las suyas: nunca un aviso con lo de otro.
    if (!f || f.athlete_id !== atleta.id || !esClaveInsignia(f.clave) || typeof f.ganada_en !== "string") continue;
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
  { adorno, carreras }: { adorno: boolean; carreras?: Opciones["carreras"] },
): Promise<{ fuentes: Fuentes; fallos: number; total: number }> {
  const desde = new Date(ahora.getTime() - VENTANA_DIAS * 86_400_000).toISOString();
  const hoy = diaEnMadrid(ahora);

  const [mensajes, nuevas, insignias, lasCarreras, entrenador] = await Promise.all([
    intentar("mensajes", () => leerMensajes(supabase, atleta, desde, adorno)),
    intentar("sesiones nuevas", () => leerSesionesNuevas(supabase, desde, hoy)),
    intentar("insignias", () => leerInsignias(supabase, atleta)),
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

/**
 * Lo que la campana de «Hoy» necesita para su punto: los mismos avisos (mismos
 * ids, mismas horas), sin textos ni adorno. Si algo falla, lo que haya: un
 * punto de menos es mejor que una cabecera rota. NUNCA lanza.
 */
export async function leerNovedades(atleta: AtletaDeAvisos, { ahora = new Date(), carreras }: Opciones = {}): Promise<Novedad[]> {
  try {
    const supabase = await createClient();
    const { fuentes } = await leerFuentes(supabase, atleta, ahora, { adorno: false, carreras });
    return componerAvisos(fuentes, ahora).map(aNovedad);
  } catch (e) {
    console.error("[avisos] leerNovedades", e);
    return [];
  }
}
