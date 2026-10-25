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

/**
 * Las claves de material que ya usa el motor. Se enumeran en vez de aceptar un
 * jsonb libre: así un campo nuevo del formulario no puede colarse en la ficha
 * sin pasar por aquí.
 *
 * Los booleanos de gimnasio los lee `assign-strength-sessions.ts` para filtrar
 * los ejercicios por lo que el atleta tiene de verdad.
 */
const MATERIAL = [
  "barra",
  "mancuernas",
  "maquina",
  "polea",
  "gomas",
  "cajon",
  "comba",
  "barra_fija",
  "rueda",
  "rodillo",
  "bici_exterior",
  "potenciometro",
  "pulsometro",
  "cinta",
  "entorno_cuestas",
] as const;

const dias = z.array(z.number().int().min(1).max(7)).max(7);

const Entrada = z.object({
  // 1 = lunes … 7 = domingo, como en la base.
  diasDisponibles: dias.min(1),
  horasObjetivo: z.number().min(0).max(40),
  horasMinimo: z.number().min(0).max(40).nullable(),
  horasMaximo: z.number().min(0).max(40).nullable(),
  haceGimnasio: z.boolean(),
  diasGimnasio: dias,
  diasPiscina: dias,
  /** 25, 33 o 50 m. `null` = no consta. */
  largoVaso: z.union([z.literal(25), z.literal(33), z.literal(50)]).nullable(),
  pesoKg: z.number().min(25).max(250).nullable(),
  /**
   * Se valida como diccionario libre y la lista blanca se aplica DESPUÉS, en
   * `soloMaterialConocido`. Con `z.record(z.enum(MATERIAL), …)` zod exige que
   * estén TODAS las claves, y el formulario solo manda las que el atleta ha
   * tocado: rechazaba un guardado perfectamente válido con «dato fuera de
   * rango».
   */
  material: z.record(z.string(), z.boolean()),
});

/** Descarta cualquier clave que no sea material conocido. */
function soloMaterialConocido(entrada: Record<string, boolean>): Record<string, boolean> {
  const permitidas = new Set<string>(MATERIAL);
  return Object.fromEntries(
    Object.entries(entrada).filter(([clave]) => permitidas.has(clave)),
  );
}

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

  const equipo: Record<string, unknown> = {
    ...((actual?.equipment_profile as Record<string, unknown>) ?? {}),
    ...soloMaterialConocido(d.material),
    pool_days: d.diasPiscina,
    gym_dias: d.diasGimnasio,
  };

  // `null` = el atleta no lo sabe. Se BORRA la clave en vez de guardar null,
  // para que la ficha no acumule campos vacíos que luego hay que interpretar.
  if (d.largoVaso === null) delete equipo.pool_length_m;
  else equipo.pool_length_m = d.largoVaso;

  const { data, error } = await supabase.rpc("athlete_update_own_profile", {
    p_available_days: d.diasDisponibles,
    p_weekly_hours_target: d.horasObjetivo,
    p_min_weekly_hours: d.horasMinimo,
    p_max_weekly_hours: d.horasMaximo,
    p_includes_gym: d.haceGimnasio,
    p_equipment_profile: equipo,
    p_body_weight_kg: d.pesoKg,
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

  revalidatePath("/ajustes/disponibilidad");
  return { ok: true };
}
