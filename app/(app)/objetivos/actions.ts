"use server";

import { revalidatePath } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { esDeporteValido, esDistanciaValida } from "@/lib/athlete/goal-distances";

/**
 * Server actions para CRUD de eventos objetivo del atleta.
 *
 * `requireAthlete()` valida sesión + vínculo a una fila en `athletes`. Después
 * de eso confiamos en RLS para que el atleta sólo pueda mutar filas con
 * `athlete_id = sus athletes.id`. Las actions devuelven `{ ok, error }`
 * para que el componente cliente pinte mensajes.
 */

const PRIORITIES = new Set(["A", "B", "C"]);

/**
 * Lo que ve el atleta si la base rechaza: texto fijo, nunca el `error.message`
 * de Postgres (nombres de tablas, políticas y restricciones; auditoría 13-dic).
 */
const NO_SE_GUARDO = "No se ha podido guardar el evento. Inténtalo de nuevo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GoalEventActionResult =
  | { ok: true }
  | { ok: false; error: string };

function readForm(formData: FormData): {
  name: string;
  event_date: string;
  priority: string;
  sport: string | null;
  distance: string | null;
  notes: string | null;
} {
  const trim = (v: FormDataEntryValue | null): string | null => {
    if (v == null) return null;
    const s = String(v).trim();
    return s.length === 0 ? null : s;
  };

  return {
    name: String(formData.get("name") ?? "").trim(),
    event_date: String(formData.get("event_date") ?? "").trim(),
    priority: String(formData.get("priority") ?? "").trim(),
    sport: trim(formData.get("sport")),
    distance: trim(formData.get("distance")),
    notes: trim(formData.get("notes")),
  };
}

function validate(input: {
  name: string;
  event_date: string;
  priority: string;
  sport: string | null;
  distance: string | null;
}): string | null {
  if (input.name.length === 0) return "El nombre del evento es obligatorio.";
  if (input.name.length > 200) return "Nombre demasiado largo (máx. 200).";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.event_date)) {
    return "La fecha del evento es obligatoria.";
  }
  if (!PRIORITIES.has(input.priority)) {
    return "Prioridad inválida (debe ser A, B o C).";
  }
  if (input.sport != null && !esDeporteValido(input.sport)) {
    return "Deporte inválido.";
  }
  // Un codigo que el motor no reconozca cae a la banda generica SIN avisar, asi
  // que aqui se corta: mejor un error visible que un plan peor en silencio.
  if (input.distance != null && !esDistanciaValida(input.distance)) {
    return "Distancia inválida.";
  }
  return null;
}

export async function createGoalEvent(
  formData: FormData,
): Promise<GoalEventActionResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const input = readForm(formData);
  const err = validate(input);
  if (err) return { ok: false, error: err };

  const { error } = await supabase.from("athlete_goal_events").insert({
    athlete_id: athlete.id,
    name: input.name,
    event_date: input.event_date,
    priority: input.priority,
    sport: input.sport,
    distance: input.distance,
    notes: input.notes,
    created_by: athlete.user_id,
  });

  if (error) {
    console.error("[createGoalEvent]", error);
    return { ok: false, error: NO_SE_GUARDO };
  }

  revalidatePath("/objetivos");
  revalidatePath("/");
  return { ok: true };
}

export async function updateGoalEvent(
  id: string,
  formData: FormData,
): Promise<GoalEventActionResult> {
  await requireAthlete();
  const supabase = await createClient();

  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Falta id del evento." };

  const input = readForm(formData);
  const err = validate(input);
  if (err) return { ok: false, error: err };

  // RLS se encarga de comprobar que el atleta puede tocar esta fila.
  const { error } = await supabase
    .from("athlete_goal_events")
    .update({
      name: input.name,
      event_date: input.event_date,
      priority: input.priority,
      sport: input.sport,
      distance: input.distance,
      notes: input.notes,
    })
    .eq("id", id);

  if (error) {
    console.error("[updateGoalEvent]", error);
    return { ok: false, error: NO_SE_GUARDO };
  }

  revalidatePath("/objetivos");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteGoalEvent(
  id: string,
): Promise<GoalEventActionResult> {
  await requireAthlete();
  const supabase = await createClient();

  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Falta id del evento." };

  const { error } = await supabase
    .from("athlete_goal_events")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[deleteGoalEvent]", error);
    return { ok: false, error: "No se ha podido borrar el evento. Inténtalo de nuevo." };
  }

  revalidatePath("/objetivos");
  revalidatePath("/");
  return { ok: true };
}
