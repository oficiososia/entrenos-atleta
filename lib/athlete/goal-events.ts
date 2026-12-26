import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { todayIso } from "@/lib/athlete/agenda";
import { carrerasEfectivas } from "@/lib/carreras/carreras-efectivas";
import {
  esDeporteValido,
  esDistanciaValida,
  type GoalDistance,
  type GoalSport,
} from "./goal-distances";

/**
 * Eventos objetivo del atleta (carreras A/B/C): las de SU GRUPO ∪ las SUYAS,
 * con la misma regla que el motor del entrenador
 * (`lib/carreras/carreras-efectivas.ts`, ESPEJO). Las del grupo se ven y no
 * se editan aquí (las gestiona su entrenador); las suyas, sí.
 *
 * Lectura RLS-scoped: el atleta ve sus participaciones, su pertenencia y las
 * carreras de su grupo. Las inserciones/updates pasan por server actions que
 * hacen `requireAthlete()` antes y delegan el resto en las policies.
 *
 * Cada fila es una PARTICIPACIÓN: trae su carrera (lugar, enlace…) y la baja
 * (`participa`). Sin grupo (o sin poder leerlo), solo las suyas: nunca se
 * inventa un grupo.
 */

export type GoalPriority = "A" | "B" | "C";

export type { GoalSport } from "./goal-distances";

/** Lo que la pantalla enseña de la carrera compartida. */
export interface InfoDeCarrera {
  lugar: string | null;
  fecha_fin: string | null;
  enlace: string | null;
  distancia_oficial: string | null;
  por_equipos: boolean;
}

export interface GoalEvent {
  id: string;
  athlete_id: string;
  event_date: string; // ISO YYYY-MM-DD
  name: string;
  priority: GoalPriority;
  sport: GoalSport | null;
  /**
   * De aqui sale la BANDA de distancia que elige la plantilla de zonas de
   * cada fase. Sin ella el plan se siembra con la banda generica y el pico de
   * un olimpico pierde el Z5 — y no avisa.
   */
  distance: GoalDistance | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /** «propia» = la suya (la edita); «grupo» = la de su grupo (solo se ve). */
  origen: "propia" | "grupo";
  /** Nombre de su grupo cuando la carrera viene de él. */
  grupo: string | null;
  /** Lugar, enlace… de la carrera (null si no se pudo leer). */
  carrera: InfoDeCarrera | null;
  /** La carrera del calendario del entrenador (para su ficha del catálogo en «Preparar carrera»). */
  carrera_id?: string | null;
}

function coercePriority(p: string): GoalPriority {
  return p === "A" || p === "B" || p === "C" ? p : "C";
}

function coerceSport(s: string | null): GoalSport | null {
  return esDeporteValido(s) ? s : null;
}

export interface FetchGoalEventsOpts {
  /** Si true, sólo devuelve eventos cuyo `event_date >= todayIso`. */
  futureOnly?: boolean;
  /** ISO de hoy (YYYY-MM-DD). Si se omite, el de la app (`todayIso()`, Madrid). */
  todayIso?: string;
}

const COLUMNAS =
  "id, athlete_id, group_id, event_date, name, priority, sport, distance, notes, created_by, created_at, updated_at, carrera_id, participa, carreras ( lugar, fecha_fin, enlace, distancia_oficial, por_equipos )";

type Cliente = SupabaseClient<Database>;

/**
 * Las participaciones, por fecha: las SUYAS, o las de grupos (`"grupos"`).
 *
 * Las de grupos se piden sin saber aún cuál es el suyo, para que salgan a la
 * vez que su pertenencia y no detrás (26-dic-2026): la RLS deja ver las de su
 * grupo, y `fetchMyGoalEvents` se queda SOLO con las de ese grupo. Ese filtro
 * hace falta: quien además entrena ve también las de los grupos que lleva.
 * Son pocas filas (las carreras puestas a grupos, con índice propio); si algún
 * día fueran miles, vuelve a compensar pedirlas por `group_id`.
 */
async function leerFilas(supabase: Cliente, de: { athleteId: string } | "grupos", opts: FetchGoalEventsOpts) {
  const todas = supabase.from("athlete_goal_events").select(COLUMNAS);
  let q = (de === "grupos" ? todas.not("group_id", "is", null) : todas.eq("athlete_id", de.athleteId)).order("event_date", {
    ascending: true,
  });
  if (opts.futureOnly) q = q.gte("event_date", opts.todayIso ?? todayIso());
  return q;
}

type Fila = NonNullable<Awaited<ReturnType<typeof leerFilas>>["data"]>[number];

/**
 * Su grupo (nombre). FAIL-SOFT: cualquier fallo ⇒ sin grupo. Hereda SIEMPRE
 * las carreras del grupo salvo las que su entrenador le quitó una a una (la
 * baja, `participa = false`): el «no heredar ninguna» (`objetivos_propios`)
 * se retiró el 14-oct-2026.
 */
async function leerSuGrupo(supabase: Cliente, athleteId: string): Promise<{ id: string; nombre: string } | null> {
  try {
    const { data, error } = await supabase
      .from("athlete_group_members")
      .select("group_id, athlete_groups ( id, name )")
      .eq("athlete_id", athleteId)
      .maybeSingle();
    if (error || !data) return null;
    const g = data.athlete_groups;
    if (!g) return null;
    return { id: g.id, nombre: String(g.name ?? "tu grupo") };
  } catch {
    return null;
  }
}

/**
 * Lee los eventos objetivo del atleta (los de su grupo ∪ los suyos)
 * ordenados por fecha ascendente.
 *
 * `null` = la consulta de SUS carreras FALLÓ. Antes volvía `[]` y /objetivos
 * decía «sin eventos planificados» y /perfil «ninguna carrera apuntada» a
 * quien sí las tenía. Cada pantalla decide qué pinta ante el fallo. (Las del
 * grupo son fail-soft: si no se pueden leer, se enseñan las suyas.)
 */
export async function fetchMyGoalEvents(
  supabase: Cliente,
  athleteId: string,
  opts: FetchGoalEventsOpts = {},
): Promise<GoalEvent[] | null> {
  const [propiasRes, grupo, deGruposRes] = await Promise.all([
    leerFilas(supabase, { athleteId }, opts),
    leerSuGrupo(supabase, athleteId),
    leerFilas(supabase, "grupos", opts),
  ]);
  if (propiasRes.error) {
    console.error("[fetchMyGoalEvents]", propiasRes.error);
    return null;
  }
  let delGrupo: Fila[] = [];
  if (grupo) {
    if (deGruposRes.error) console.error("[fetchMyGoalEvents] carreras del grupo", deGruposRes.error);
    else delGrupo = (deGruposRes.data ?? []).filter((f) => f.group_id === grupo.id);
  }

  const r = carrerasEfectivas({
    grupo: grupo ? { id: grupo.id, nombre: grupo.nombre, color: "" } : null,
    propias: propiasRes.data ?? [],
    delGrupo,
  });
  const heredadas = new Set(r.heredadas);

  return [...r.eventos]
    .sort((a, b) => a.event_date.localeCompare(b.event_date))
    .map<GoalEvent>((row) => {
      const c = row.carreras;
      return {
        id: row.id,
        // Las del grupo traen athlete_id null: cuentan para ESTE atleta.
        athlete_id: row.athlete_id ?? athleteId,
        event_date: row.event_date,
        name: row.name,
        priority: coercePriority(row.priority ?? ""),
        sport: coerceSport(row.sport),
        // Lo que no reconoce el motor se trata como «sin distancia»: es lo mismo
        // que hará `distanceToBand`, y así la pantalla no enseña un código raro.
        distance:
          typeof row.distance === "string" && esDistanciaValida(row.distance)
            ? row.distance
            : null,
        notes: row.notes,
        created_by: row.created_by,
        created_at: row.created_at,
        updated_at: row.updated_at,
        origen: heredadas.has(row) ? "grupo" : "propia",
        grupo: heredadas.has(row) ? (grupo?.nombre ?? null) : null,
        carrera_id: row.carrera_id ?? null,
        carrera: c
          ? {
              lugar: c.lugar ?? null,
              fecha_fin: c.fecha_fin ?? null,
              enlace: c.enlace ?? null,
              distancia_oficial: c.distancia_oficial ?? null,
              por_equipos: c.por_equipos === true,
            }
          : null,
      };
    });
}

/**
 * Devuelve el próximo evento de prioridad A (>= hoy) o `null` si no hay.
 *
 * Asume que `events` viene ordenado asc por `event_date` (como lo devuelve
 * `fetchMyGoalEvents`). Si no, sigue siendo correcto pero menos eficiente.
 */
export function nextAEvent(
  events: GoalEvent[],
  todayIso: string,
): GoalEvent | null {
  for (const e of events) {
    if (e.priority === "A" && e.event_date >= todayIso) return e;
  }
  return null;
}

/**
 * Indexa los eventos por fecha. Cada fecha puede tener varios.
 */
export function eventsByDateSet(
  events: GoalEvent[],
): Map<string, GoalEvent[]> {
  const out = new Map<string, GoalEvent[]>();
  for (const e of events) {
    const list = out.get(e.event_date) ?? [];
    list.push(e);
    out.set(e.event_date, list);
  }
  return out;
}
