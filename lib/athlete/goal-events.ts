import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { esDistanciaValida, type GoalDistance } from "./goal-distances";

/**
 * Eventos objetivo del atleta (carreras A/B/C).
 *
 * Lectura RLS-scoped: el atleta sólo ve los suyos. Las inserciones/updates
 * pasan por server actions que hacen `requireAthlete()` antes y delegan el
 * resto en las policies de Supabase.
 */

export type GoalPriority = "A" | "B" | "C";

export type GoalSport =
  | "triathlon"
  | "run"
  | "bike"
  | "swim"
  | "duathlon"
  | "other";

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
}

function coercePriority(p: string): GoalPriority {
  return p === "A" || p === "B" || p === "C" ? p : "C";
}

function coerceSport(s: string | null): GoalSport | null {
  if (!s) return null;
  return (
    s === "triathlon" ||
    s === "run" ||
    s === "bike" ||
    s === "swim" ||
    s === "duathlon" ||
    s === "other"
  )
    ? (s as GoalSport)
    : null;
}

export interface FetchGoalEventsOpts {
  /** Si true, sólo devuelve eventos cuyo `event_date >= todayIso`. */
  futureOnly?: boolean;
  /** ISO de hoy (YYYY-MM-DD). Si se omite usa la fecha actual del servidor. */
  todayIso?: string;
}

function todayIsoLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Lee los eventos objetivo del atleta ordenados por fecha ascendente.
 *
 * RLS hace todo el trabajo de aislamiento — basta con pasar el `athleteId`
 * para filtrar también explícitamente y mantener el query plan estable.
 */
export async function fetchMyGoalEvents(
  supabase: SupabaseClient<Database>,
  athleteId: string,
  opts: FetchGoalEventsOpts = {},
): Promise<GoalEvent[]> {
  let q = supabase
    .from("athlete_goal_events")
    .select(
      "id, athlete_id, event_date, name, priority, sport, distance, notes, created_by, created_at, updated_at",
    )
    .eq("athlete_id", athleteId)
    .order("event_date", { ascending: true });

  if (opts.futureOnly) {
    const today = opts.todayIso ?? todayIsoLocal();
    q = q.gte("event_date", today);
  }

  const { data, error } = await q;
  if (error || !data) {
    if (error) console.error("[fetchMyGoalEvents]", error);
    return [];
  }

  /**
   * `distance` EXISTE en la tabla (comprobado en remoto: `text`, nullable) pero
   * el `database.types.ts` de este repo está congelado desde 2026-06-02 y no la
   * declara, así que el tipado de la respuesta se vuelve un `SelectQueryError`.
   *
   * Mismo cast defensivo, y por el mismo motivo, que el de `body_weight_kg` en
   * `/zonas`. Se quita en cuanto se regeneren los tipos.
   */
  const filas = data as unknown as Array<
    Record<string, string | null> & { distance?: string | null }
  >;

  return filas.map<GoalEvent>((row) => ({
    id: row.id!,
    athlete_id: row.athlete_id!,
    event_date: row.event_date!,
    name: row.name!,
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
    created_at: row.created_at!,
    updated_at: row.updated_at!,
  }));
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
 * Semanas redondeadas hacia arriba entre `todayIso` y `eventIso`. Si el
 * evento ya pasó devuelve 0 (no negativos — la card se ocultaría antes).
 */
export function weeksUntil(eventIso: string, todayIso: string): number {
  const t = Date.UTC(
    Number(todayIso.slice(0, 4)),
    Number(todayIso.slice(5, 7)) - 1,
    Number(todayIso.slice(8, 10)),
  );
  const e = Date.UTC(
    Number(eventIso.slice(0, 4)),
    Number(eventIso.slice(5, 7)) - 1,
    Number(eventIso.slice(8, 10)),
  );
  const diffDays = (e - t) / 86_400_000;
  if (diffDays <= 0) return 0;
  return Math.ceil(diffDays / 7);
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
