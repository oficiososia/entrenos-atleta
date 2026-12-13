"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { esIdIntervals } from "@/lib/actividades/fusion";
import {
  esFaltaDeEsquema,
  leerActividades,
} from "@/lib/actividades/leer";

export type PairResult = { ok: true } | { ok: false; error: string };

/** El texto de un fallo al guardar: fijo, sin el `error.message` de Postgres (auditoría 13-dic). */
const NO_SE_GUARDO = "No se pudo guardar el emparejamiento de esta actividad.";
const idDeSesion = z.string().uuid();

/**
 * Empareja (o desempareja) A MANO una actividad de intervals.icu, por su id
 * canónico (`lib/actividades`), con una `workout_assignments`.
 *
 * - Con `assignmentId`: `matched_assignment_id` y `manual_pair = true`; el
 *   emparejado automático lo respeta. Emparejar da la sesión por HECHA (status
 *   'completed', completed_at = fecha de la actividad, actual_tss = su TSS) —
 *   lo hace la base, trigger `*_sincronizar_hecho` (entrenos-online,
 *   20261013100100); desemparejar retira lo que puso el emparejado.
 * - Con `null`: se DESCASA a mano: `matched_assignment_id = null` y
 *   `manual_pair = true`. Desde el 28-oct la base casa sola cada actividad con
 *   la sesión de su día y su deporte (también los Libres, migración
 *   20261028120000 de entrenos-online); si descasar la dejara automática, la
 *   base (o el casado al leer) la volvería a casar con la misma sesión y
 *   descasar no serviría de nada. Descasada a mano, nadie la casa sola; el
 *   atleta puede emparejarla a mano con otra.
 * - Necesita la migración 20261013100000 (la columna `manual_pair`); sin ella
 *   se avisa y no se toca nada.
 *
 * RLS restringe el UPDATE al dueño de la actividad; aquí se filtra ADEMÁS por
 * `athlete_id` explícitamente. Y el `.select("id")`: una respuesta vacía
 * significa que no se tocó la fila (PostgREST responde 204 sin error cuando
 * RLS deja el UPDATE en cero filas), y eso tiene que llegar al usuario como un
 * fallo, no como un éxito.
 */
export async function manuallyPairActivity(
  activityId: string,
  assignmentId: string | null,
): Promise<PairResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Solo `i…` (intervals.icu). Una sesión de TrainingPeaks (`tp-…`) es
  // anterior al plan y nunca marca «hecho»; la tarjeta ni ofrece el botón, y
  // aquí se rechaza por si llega un id a mano.
  if (typeof activityId !== "string" || !esIdIntervals(activityId)) {
    return { ok: false, error: NO_SE_GUARDO };
  }
  // La sesión llega del cliente: un uuid o nada (auditoría 13-dic). La base ya
  // comprueba que sea del atleta (M3); esto corta la basura antes de la consulta.
  if (assignmentId != null && !idDeSesion.safeParse(assignmentId).success) {
    return { ok: false, error: NO_SE_GUARDO };
  }

  const patch =
    assignmentId == null
      ? { matched_assignment_id: null, manual_pair: true }
      : { matched_assignment_id: assignmentId, manual_pair: true };

  const { data: touched, error } = await supabase
    .from("intervals_activities")
    .update(patch)
    .eq("id", activityId)
    .eq("athlete_id", athlete.id)
    .select("id");

  if (error && esFaltaDeEsquema(error)) {
    console.error("[manuallyPairActivity] intervals_activities sin la migración 20261013100000", error);
    return {
      ok: false,
      error: "Todavía no se puede emparejar a mano una actividad que llega por intervals.icu.",
    };
  }
  if (error) {
    console.error("[manuallyPairActivity]", activityId, assignmentId, error);
    return { ok: false, error: NO_SE_GUARDO };
  }

  if ((touched?.length ?? 0) === 0) {
    console.error(
      `[manuallyPairActivity] el UPDATE no tocó ninguna fila (actividad ${activityId}, atleta ${athlete.id}). ` +
        "Sin error de PostgREST: o la actividad no es de este atleta, o falta el permiso de UPDATE.",
    );
    return { ok: false, error: NO_SE_GUARDO };
  }

  revalidatePath("/actividades");
  revalidatePath("/");
  // Emparejar cambia el «hecho» de la sesión (trigger de la base): el
  // calendario también.
  revalidatePath("/calendario");
  revalidatePath(`/actividades/${activityId}`);
  return { ok: true };
}

export interface CandidateAssignment {
  id: string;
  scheduled_date: string;
  scheduled_time: string | null;
  title: string;
  discipline_code: string | null;
  /** True si ya tiene otra actividad emparejada (de cualquier fuente). */
  is_taken: boolean;
}

export type PairingCandidatesResult =
  | { ok: true; candidates: CandidateAssignment[] }
  | { ok: false; error: string };

const CANDIDATOS_NO_LEIDOS =
  "No hemos podido cargar tus entrenos cercanos. Inténtalo de nuevo.";

/**
 * Returns assignments within ±days around `aroundDate` for the current athlete.
 * Used to populate the manual pairing modal.
 *
 * `ok: false` si alguna de las dos lecturas falla. Un `[]` ahí se pintaba como
 * «no hay entrenos cerca»; y si fallaba solo la segunda (qué entrenos ya están
 * emparejados), todos salían como libres y el atleta podía emparejar con uno
 * que ya tenía actividad.
 */
export async function fetchPairingCandidates(
  aroundDateIso: string,
  days = 3,
): Promise<PairingCandidatesResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const around = new Date(`${aroundDateIso}T00:00:00Z`);
  if (Number.isNaN(around.getTime())) return { ok: true, candidates: [] };
  const from = new Date(around);
  from.setUTCDate(from.getUTCDate() - days);
  const to = new Date(around);
  to.setUTCDate(to.getUTCDate() + days);
  const fromIso = from.toISOString().slice(0, 10);
  const toIso = to.toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("workout_assignments")
    .select(
      `
        id, scheduled_date, scheduled_time,
        workouts (
          workout_blocks ( disciplines ( code ) )
        ),
        workout_sessions!workout_assignments_session_id_fkey (
          name,
          disciplines ( code )
        ),
        microcycles!inner (
          mesocycles!inner ( periodizations!inner ( athlete_id ) )
        )
      `,
    )
    // `workout_assignments` NO tiene `athlete_id`: el atleta cuelga del plan
    // (microciclo → mesociclo → periodización). Filtrar por una columna que no
    // existe daba 42703 en CADA apertura del modal, y el atleta leía «no hemos
    // podido cargar tus entrenos»: emparejar a mano no funcionaba nunca. RLS
    // (`wa_athlete_read`) ya limita a lo suyo; esto es el cinturón.
    .eq("microcycles.mesocycles.periodizations.athlete_id", athlete.id)
    .gte("scheduled_date", fromIso)
    .lte("scheduled_date", toIso)
    .order("scheduled_date", { ascending: true });

  if (error) {
    console.error("[fetchPairingCandidates]", error);
    return { ok: false, error: CANDIDATOS_NO_LEIDOS };
  }
  if (!data) return { ok: true, candidates: [] };

  // Qué asignaciones tienen ya una actividad emparejada (de cualquier fuente).
  const ids = (data as { id: string }[]).map((a) => a.id);
  const takenIds = new Set<string>();
  if (ids.length > 0) {
    const emparejadas = await leerActividades(supabase, {
      athleteIds: [athlete.id],
      asignaciones: ids,
    });
    if (!emparejadas.ok) {
      console.error("[fetchPairingCandidates] emparejados", emparejadas.error);
      return { ok: false, error: CANDIDATOS_NO_LEIDOS };
    }
    for (const a of emparejadas.actividades) {
      if (a.matched_assignment_id) takenIds.add(a.matched_assignment_id);
    }
  }

  interface Raw {
    id: string;
    scheduled_date: string;
    scheduled_time: string | null;
    workouts: {
      workout_blocks: { disciplines: { code: string } | null } | null;
    } | null;
    workout_sessions: {
      name: string;
      disciplines: { code: string } | null;
    } | null;
  }

  const candidates = (data as unknown as Raw[]).map((a) => {
    const discipline =
      a.workouts?.workout_blocks?.disciplines?.code ??
      a.workout_sessions?.disciplines?.code ??
      null;
    const title =
      a.workout_sessions?.name ??
      (discipline
        ? discipline.charAt(0).toUpperCase() + discipline.slice(1)
        : "Entreno");
    return {
      id: a.id,
      scheduled_date: a.scheduled_date,
      scheduled_time: a.scheduled_time,
      title,
      discipline_code: discipline,
      is_taken: takenIds.has(a.id),
    };
  });
  return { ok: true, candidates };
}
