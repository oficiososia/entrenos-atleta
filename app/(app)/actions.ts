"use server";

import { LIMITE_NOTA } from "@/lib/athlete/limites";
import { revalidatePath } from "next/cache";

import {
  estadoDeLaAsignacion,
  logAssignment,
  type AssignmentStatus,
  type AthleteFeeling,
  type LogAssignmentResult,
} from "@/lib/athlete/queries";
import { todayIso } from "@/lib/athlete/agenda";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { leerComoSiempre, leerDolor, leerLesionElegida } from "@/lib/lesiones/dolor-del-atleta";
import { guardarDolorDeSesion, guardarMananaSiguiente, marcarMeHeRecuperado } from "@/lib/lesiones/mi-lesion-escritura";
import { createClient } from "@/lib/supabase/server";
import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";
import { hayNuevas } from "@/lib/intervals-icu/traer-al-momento";

/**
 * Resultado de las escrituras del atleta sobre una asignación.
 *
 * Misma forma que `SaveResult` (zonas) y `GoalEventActionResult` (objetivos):
 * unión discriminada por `ok`, con el mensaje ya listo para pintar. Antes estas
 * dos actions devolvían `void` y un fallo de la RPC solo dejaba rastro en un
 * `console.error` del servidor: el atleta marcaba "hecho", no se guardaba nada
 * y la pantalla se quedaba muda.
 */
export type AssignmentActionResult =
  | { ok: true }
  | { ok: false; error: string };

const VALID_STATUS: AssignmentStatus[] = ["planned", "completed", "skipped"];

const VALID_FEELING: AthleteFeeling[] = [
  "very_bad",
  "bad",
  "normal",
  "good",
  "very_good",
];

/**
 * Resultado de parsear un campo OPCIONAL del formulario.
 *
 * Hay que distinguir tres casos, no dos: el campo puede venir ausente (el
 * atleta no tocó el selector), venir con un valor bueno, o venir con basura.
 * Antes los tres colapsaban en `null` y la basura se descartaba en silencio.
 */
type Parsed<T> = { ok: true; value: T | null } | { ok: false };

function parseFeeling(value: FormDataEntryValue | null): Parsed<AthleteFeeling> {
  if (value == null || value === "") return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  return VALID_FEELING.includes(value as AthleteFeeling)
    ? { ok: true, value: value as AthleteFeeling }
    : { ok: false };
}

function parseRpe(value: FormDataEntryValue | null): Parsed<number> {
  if (value == null || value === "") return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10) return { ok: false };
  return { ok: true, value: Math.round(n) };
}

/**
 * Traduce el fallo de la RPC a algo que el atleta pueda leer y accionar.
 *
 * El mensaje crudo de Postgres ("asignacion no encontrada o sin permiso") ya va
 * al log del servidor desde `logAssignment`; aquí solo se elige el copy.
 */
function explainFailure(res: Extract<LogAssignmentResult, { ok: false }>): string {
  const raw = res.error.toLowerCase();

  // `raise exception` de la propia RPC cuando el UPDATE afecta a 0 filas:
  // la asignación no existe, o existe pero es de otro atleta.
  if (raw.includes("no encontrada") || raw.includes("sin permiso")) {
    return "No se ha podido guardar: este entreno ya no existe o no es tuyo. Recarga la página.";
  }
  // La RPC no está publicada en este entorno (PostgREST no la encuentra).
  if (res.code === "PGRST202") {
    return "No se ha podido guardar: el servidor no acepta cambios ahora mismo. Inténtalo más tarde.";
  }
  // Sesión caducada / sin permiso de ejecución.
  if (res.code === "42501" || raw.includes("jwt") || raw.includes("permission")) {
    return "Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo.";
  }
  return "No se ha podido guardar el entreno. Inténtalo de nuevo.";
}

function revalidateAgenda(): void {
  revalidatePath("/");
  revalidatePath("/calendario");
}

/**
 * «Marcar hecho»: ANTES de marcarlo a mano se trae lo que ha entrenado
 * (`traerMisActividades`). Si su actividad llega y la base la casa con esta
 * sesión (el trigger del emparejado), la sesión ya queda hecha CON sus datos y
 * no se marca a mano —que la dejaría «sin datos del reloj»—. Cualquier fallo
 * de la traída deja seguir con la marca de siempre.
 */
async function hechaPorSuActividad(assignmentId: string): Promise<boolean> {
  try {
    const r = await traerMisActividades(true);
    if (!hayNuevas(r)) return false;
    return (await estadoDeLaAsignacion(assignmentId)) === "completed";
  } catch (e) {
    console.error("[hechaPorSuActividad]", e instanceof Error ? e.message : "error");
    return false;
  }
}

/**
 * Marca una asignación como hecha / omitida / pendiente.
 */
export async function updateAssignmentStatus(
  formData: FormData,
): Promise<AssignmentActionResult> {
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!id) {
    return { ok: false, error: "No se ha podido identificar el entreno." };
  }
  if (!VALID_STATUS.includes(status as AssignmentStatus)) {
    return { ok: false, error: "Estado de entreno no válido." };
  }

  if (status === "completed" && (await hechaPorSuActividad(id))) {
    revalidateAgenda();
    return { ok: true };
  }

  const res = await logAssignment(id, { status: status as AssignmentStatus });
  if (!res.ok) return { ok: false, error: explainFailure(res) };

  revalidateAgenda();
  return { ok: true };
}

/**
 * Guarda el feedback subjetivo (nota + RPE + sensación) de una asignación.
 */
export async function saveAssignmentFeedback(
  formData: FormData,
): Promise<AssignmentActionResult> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { ok: false, error: "No se ha podido identificar el entreno." };
  }

  const feedbackRaw = formData.get("feedback");
  const feedback = typeof feedbackRaw === "string" ? feedbackRaw.trim() : null;
  if (feedback && feedback.length > LIMITE_NOTA) {
    return { ok: false, error: `La nota es demasiado larga (máximo ${LIMITE_NOTA} caracteres).` };
  }

  const rpe = parseRpe(formData.get("rpe"));
  if (!rpe.ok) return { ok: false, error: "El RPE debe ser un número del 0 al 10." };

  const feeling = parseFeeling(formData.get("feeling"));
  if (!feeling.ok) return { ok: false, error: "Sensación no válida." };

  // «Dolor 0-10»: el campo solo se pinta si tiene una lesión abierta.
  const dolor = leerDolor(formData.get("dolor"));
  if (!dolor.ok) return { ok: false, error: "El dolor debe ser un número del 0 al 10." };

  // Lo que el atleta ha QUITADO (N-05): la nota vacía borra la que había; el RPE
  // y la sensación, con su propia RPC (la de guardar usa coalesce).
  const quitaNota = formData.get("quitar_nota") === "1" && !feedback;
  const quitaRpe = formData.get("quitar_rpe") === "1" && rpe.value == null;
  const quitaFeeling = formData.get("quitar_feeling") === "1" && feeling.value == null;
  const quita = quitaNota || quitaRpe || quitaFeeling;

  // Un submit sin nada dentro no es un guardado correcto: no escribe, así que
  // decirle "guardado" al atleta sería mentirle igual que el silencio de antes.
  const conFeedback = !!feedback || rpe.value != null || feeling.value != null;
  if (!conFeedback && dolor.value == null && !quita) {
    return {
      ok: false,
      error: "Añade RPE, sensación o una nota antes de guardar.",
    };
  }

  if (conFeedback || quitaNota) {
    const res = await logAssignment(id, {
      feedback: quitaNota ? "" : feedback,
      rpe: rpe.value,
      feeling: feeling.value,
    });
    if (!res.ok) return { ok: false, error: explainFailure(res) };
  }

  if (quitaRpe || quitaFeeling) {
    const { error } = await (await createClient()).rpc("athlete_clear_assignment_feedback" as never, {
      p_assignment_id: id,
      p_clear_rpe: quitaRpe,
      p_clear_feeling: quitaFeeling,
    } as never);
    if (error) {
      console.error("[saveAssignmentFeedback] quitar", error);
      return { ok: false, error: "No se ha podido quitar el RPE o la sensación. Inténtalo de nuevo en un rato." };
    }
  }

  if (dolor.value != null) {
    const athleteId = await currentAthleteIdOrNull();
    if (!athleteId) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo." };
    const r = await guardarDolorDeSesion(await createClient(), {
      athleteId,
      assignmentId: id,
      dolor: dolor.value,
      hoy: todayIso(),
      injuryId: leerLesionElegida(formData.get("dolor_lesion")),
    });
    if (r.ok === false) {
      if (conFeedback) revalidateAgenda();
      return {
        ok: false,
        error: conFeedback
          ? "Se ha guardado cómo fue, pero no el dolor. Inténtalo otra vez."
          : "No se ha podido guardar el dolor. Inténtalo otra vez.",
      };
    }
  }

  revalidateAgenda();
  return { ok: true };
}

/**
 * «¿Esta mañana, como siempre?» — la pregunta del día siguiente a una sesión
 * en la que apuntó dolor (decisión 9b). Campos: `id` (la sesión) y
 * `como_siempre` (`si` / `no`).
 */
export async function saveMananaSiguiente(
  formData: FormData,
): Promise<AssignmentActionResult> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "No se ha podido identificar el entreno." };
  const comoSiempre = leerComoSiempre(formData.get("como_siempre"));
  if (!comoSiempre.ok) return { ok: false, error: "Responde sí o no." };

  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo." };

  const r = await guardarMananaSiguiente(await createClient(), {
    athleteId,
    assignmentId: id,
    comoSiempre: comoSiempre.value,
    hoy: todayIso(),
  });
  if (r.ok === false) return { ok: false, error: "No se ha podido guardar. Inténtalo otra vez." };

  revalidatePath("/");
  return { ok: true };
}

/**
 * «Me he recuperado» / «Deshacer» de la tarjeta «Tu lesión» (decisión del
 * 12-nov). Campos: `injury` (su lesión) y `si` (`1` / `0`). La lesión sigue
 * abierta hasta que su entrenador lo confirme.
 */
export async function saveMeHeRecuperado(formData: FormData): Promise<AssignmentActionResult> {
  const injuryId = String(formData.get("injury") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(injuryId)) return { ok: false, error: "No se ha podido identificar la lesión." };
  const si = formData.get("si");
  if (si !== "1" && si !== "0") return { ok: false, error: "Respuesta no válida." };
  if (!(await currentAthleteIdOrNull())) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo." };

  const r = await marcarMeHeRecuperado(await createClient(), { injuryId, si: si === "1" });
  if (r.ok === "sin-migracion") return { ok: false, error: "Esto aún no está activado. Díselo a tu entrenador por el chat." };
  if (r.ok === false) return { ok: false, error: r.error === "Esa lesión ya no está abierta." ? r.error : "No se ha podido guardar. Inténtalo otra vez." };

  revalidatePath("/");
  revalidatePath("/calendario");
  return { ok: true };
}
