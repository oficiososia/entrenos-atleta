/**
 * mi-lesion-escritura.ts — La ESCRITURA de lo que el atleta apunta de su
 * lesión en `injury_reports` (decisión 9b):
 *   · `guardarDolorDeSesion`: «Dolor 0-10» de una sesión (tipo `sesion`),
 *     con fecha = la de la sesión y la lesión abierta más reciente.
 *   · `guardarMananaSiguiente`: «¿Esta mañana, como siempre?» (tipo
 *     `manana_siguiente`), con fecha = hoy y la lesión del dolor de esa sesión.
 * Lo que apunta otra vez CORRIGE lo anterior: una fila por (sesión, tipo). El
 * índice único es PARCIAL (`where assignment_id is not null`) y PostgREST no
 * sabe hacer `upsert … onConflict` contra uno parcial, así que se busca y luego
 * se actualiza o inserta (y si otra pestaña insertó entre medias, 23505, se
 * actualiza).
 *
 * Fail-soft: sin la migración 20261024130000 devuelve `sin-migracion` y quien
 * llama sigue como si nada (el campo ni se habría pintado).
 *
 * Lo llaman las actions `saveAssignmentFeedback` y `saveMananaSiguiente`
 * (`app/(app)/actions.ts`).
 */
import "server-only";

import { faltaLaMigracionDeLesiones, lesionDelDolor } from "@/lib/lesiones/dolor-del-atleta";
import { leerMiLesion, type ClienteLesiones } from "@/lib/lesiones/mi-lesion-queries";

export type ResultadoReporte = { ok: true } | { ok: "sin-migracion" } | { ok: false; error: string };

type Fila = {
  athlete_id: string;
  injury_id: string | null;
  assignment_id: string;
  fecha: string;
  tipo: "sesion" | "manana_siguiente";
  dolor: number | null;
  como_siempre: boolean | null;
};

function fallo(donde: string, e: { message: string; code?: string | null }): ResultadoReporte {
  if (faltaLaMigracionDeLesiones(e)) return { ok: "sin-migracion" };
  console.error(`[mi-lesion-escritura] ${donde}`, e);
  return { ok: false, error: e.message };
}

/** Busca la fila (sesión, tipo); si está la actualiza y si no la inserta. */
async function escribir(supabase: ClienteLesiones, fila: Fila): Promise<ResultadoReporte> {
  const actualizar = async (id: string) => {
    const u = await supabase
      .from("injury_reports")
      .update({ fecha: fila.fecha, injury_id: fila.injury_id, dolor: fila.dolor, como_siempre: fila.como_siempre })
      .eq("id", id);
    return u.error ? fallo("update", u.error) : ({ ok: true } as const);
  };
  const buscar = () =>
    supabase.from("injury_reports").select("id").eq("assignment_id", fila.assignment_id).eq("tipo", fila.tipo).maybeSingle();

  const ya = await buscar();
  if (ya.error) return fallo("select", ya.error);
  if (ya.data) return actualizar(ya.data.id);

  const i = await supabase.from("injury_reports").insert(fila);
  if (!i.error) return { ok: true };
  if (i.error.code !== "23505") return fallo("insert", i.error);
  // Otra pestaña la insertó entre medias: ahora sí está.
  const otra = await buscar();
  if (otra.error || !otra.data) return fallo("select tras 23505", otra.error ?? i.error);
  return actualizar(otra.data.id);
}

/** La fecha de la sesión. Solo si es suya: la RLS de `workout_assignments` no deja leer las ajenas. */
async function fechaDeLaSesion(supabase: ClienteLesiones, assignmentId: string) {
  return supabase.from("workout_assignments").select("scheduled_date").eq("id", assignmentId).maybeSingle();
}

/** «Dolor 0-10» de una sesión. Sin lesión abierta que lo pida no se escribe nada. */
export async function guardarDolorDeSesion(
  supabase: ClienteLesiones,
  args: { athleteId: string; assignmentId: string; dolor: number; hoy: string; injuryId?: string | null },
): Promise<ResultadoReporte> {
  const [sesion, mia] = await Promise.all([
    fechaDeLaSesion(supabase, args.assignmentId),
    leerMiLesion(supabase, args.athleteId, args.hoy),
  ]);
  if (mia.estado === "sin-migracion") return { ok: "sin-migracion" };
  if (mia.estado === "error") return { ok: false, error: mia.error };
  if (sesion.error) return fallo("workout_assignments", sesion.error);
  if (!sesion.data) return { ok: false, error: "sesión no encontrada" };

  const injuryId = lesionDelDolor(mia.tarjetas, args.injuryId ?? null);
  if (!injuryId) return { ok: true };

  return escribir(supabase, {
    athlete_id: args.athleteId,
    injury_id: injuryId,
    assignment_id: args.assignmentId,
    fecha: sesion.data.scheduled_date,
    tipo: "sesion",
    dolor: args.dolor,
    como_siempre: null,
  });
}

/**
 * «¿Esta mañana, como siempre?» de una sesión en la que apuntó dolor. Sin ese
 * dolor apuntado no hay nada que responder: se rechaza.
 */
export async function guardarMananaSiguiente(
  supabase: ClienteLesiones,
  args: { athleteId: string; assignmentId: string; comoSiempre: boolean; hoy: string },
): Promise<ResultadoReporte> {
  const dolor = await supabase
    .from("injury_reports")
    .select("injury_id")
    .eq("assignment_id", args.assignmentId)
    .eq("athlete_id", args.athleteId)
    .eq("tipo", "sesion")
    .maybeSingle();
  if (dolor.error) return fallo("select sesion", dolor.error);
  if (!dolor.data) return { ok: false, error: "sin dolor apuntado en esa sesión" };

  return escribir(supabase, {
    athlete_id: args.athleteId,
    injury_id: dolor.data.injury_id,
    assignment_id: args.assignmentId,
    fecha: args.hoy,
    tipo: "manana_siguiente",
    dolor: null,
    como_siempre: args.comoSiempre,
  });
}

/**
 * «Me he recuperado» (`si = true`) o «Deshacer» (`false`) sobre SU lesión
 * abierta, por `fn_me_he_recuperado` (migración 20261112100000; decisión del
 * dueño del 12-nov). No cierra nada: la lesión y sus adaptaciones siguen hasta
 * que su entrenador lo confirme. Sin la migración, `sin-migracion`.
 */
export async function marcarMeHeRecuperado(
  supabase: ClienteLesiones,
  args: { injuryId: string; si: boolean },
): Promise<ResultadoReporte> {
  const r = await supabase.rpc("fn_me_he_recuperado", { p_injury_id: args.injuryId, p_si: args.si });
  if (!r.error) return { ok: true };
  if (r.error.code === "P0002") return { ok: false, error: "Esa lesión ya no está abierta." };
  return fallo("fn_me_he_recuperado", r.error);
}
