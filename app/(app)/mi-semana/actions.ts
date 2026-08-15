"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Guarda la disponibilidad del atleta llamando a
 * `athlete_update_own_profile` (ver la migración 20260815100000).
 *
 * Va por RPC y no por un `update` directo porque los permisos por columna son
 * por ROL, y el atleta y el entrenador comparten `authenticated`: un grant no
 * puede darle siete columnas al uno y treinta al otro. La función acota lo que
 * se escribe y sobre qué fila.
 *
 * Y la función levanta excepción si no toca ninguna fila. Eso importa: cuando
 * un UPDATE afecta a 0 filas, PostgREST responde 204 SIN error y el cliente ve
 * un éxito que no ocurrió. Es lo que dejó 54 actividades sin TSS diciendo que
 * todo había ido bien.
 */

const Entrada = z.object({
  // 1 = lunes … 7 = domingo, como en la base.
  diasDisponibles: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  horasObjetivo: z.number().min(0).max(40),
  horasMinimo: z.number().min(0).max(40).nullable(),
  horasMaximo: z.number().min(0).max(40).nullable(),
  haceGimnasio: z.boolean(),
  diasGimnasio: z.array(z.number().int().min(1).max(7)).max(7),
  diasPiscina: z.array(z.number().int().min(1).max(7)).max(7),
});

export type ResultadoGuardado = { ok: true } | { ok: false; motivo: string };

export async function guardarMiSemana(entrada: unknown): Promise<ResultadoGuardado> {
  const athlete = await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { ok: false, motivo: "Hay algún dato fuera de rango. Revísalo y vuelve a probar." };
  }

  const d = parseada.data;
  if (d.horasMinimo !== null && d.horasMaximo !== null && d.horasMinimo > d.horasMaximo) {
    return { ok: false, motivo: "El mínimo de horas no puede ser mayor que el máximo." };
  }

  const supabase = await createClient();

  /**
   * `equipment_profile` es un jsonb entero y la función lo sustituye completo,
   * así que hay que releerlo y fundir: mandar solo los días de piscina borraría
   * el material de gimnasio que el entrenador tenga puesto.
   */
  const { data: actual, error: eLectura } = await supabase
    .from("athletes")
    .select("equipment_profile")
    .eq("id", athlete.id)
    .maybeSingle();

  if (eLectura) {
    return { ok: false, motivo: "No se ha podido leer tu ficha. Inténtalo en un momento." };
  }

  const equipo = {
    ...((actual?.equipment_profile as Record<string, unknown>) ?? {}),
    pool_days: d.diasPiscina,
    gym_dias: d.diasGimnasio,
  };

  const { data, error } = await supabase.rpc("athlete_update_own_profile", {
    p_available_days: d.diasDisponibles,
    p_weekly_hours_target: d.horasObjetivo,
    p_min_weekly_hours: d.horasMinimo,
    p_max_weekly_hours: d.horasMaximo,
    p_includes_gym: d.haceGimnasio,
    p_equipment_profile: equipo,
    p_body_weight_kg: null,
  });

  if (error) {
    // El 42501 de la función es «no hay ficha vinculada a este usuario»: no es
    // un fallo del formulario, es que la cuenta no está atada a ningún atleta.
    return {
      ok: false,
      motivo:
        error.code === "42501"
          ? "Tu cuenta no está vinculada a ninguna ficha de atleta. Habla con tu entrenador."
          : error.message,
    };
  }

  // Cinturón: la función devuelve la fila actualizada. Si no viene, algo pasó
  // que no llegó como error, y eso NO se cuenta como guardado.
  if (!data) {
    return { ok: false, motivo: "No se ha podido confirmar el guardado. Vuelve a intentarlo." };
  }

  revalidatePath("/mi-semana");
  return { ok: true };
}
