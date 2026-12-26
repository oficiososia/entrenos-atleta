/**
 * dias-horas-del-grupo.ts — ¿QUIÉN DECIDE los días y las horas de este atleta?
 *
 * La regla del entrenador es «MANDA EL GRUPO»: si el atleta pertenece a un
 * grupo (`athlete_group_members`), sus días y sus horas los marca el plan del
 * grupo, salvo que su entrenador le haya puesto la excepción de días y horas
 * propios (`dias_horas_propios`). Es la misma regla que aplica la app del
 * entrenador (`lib/grupos/` de entrenos-online, `excepciones.diasHoras`).
 *
 * Por qué (25-oct): a Gonzalo, del grupo Adarraga, «Hoy» le pedía «Tu plan no
 * sabe de cuánto dispones · Dinos tus horas y tus días» y /perfil le marcaba
 * «Faltan tus horas y tus días», cuando ese dato no es suyo: es del grupo.
 *
 * Lo usan «Hoy» (el aviso «disponibilidad», `components/hoy/avisos.ts`), /perfil (la tarjeta «Mi semana») y
 * /mi-semana (que esconde los días y las horas y dice quién los marca).
 *
 * `mandaElGrupo` es PURO (lo prueba `dias-horas-del-grupo.test.ts`); la
 * lectura es FAIL-SOFT hacia NO PEDIR: si no se puede leer su grupo, no se
 * le pide nada (un aviso de más a quien no le toca es justo lo que se arregla).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export interface PertenenciaAGrupo {
  /** El nombre de su grupo; `null` = no está en ninguno. */
  grupo: string | null;
  /** Su entrenador le dejó días y horas propios dentro del grupo. */
  diasHorasPropios: boolean;
  /** No se pudo leer: no se sabe. */
  desconocida?: boolean;
}

/** ¿Sus días y horas los marca el grupo (y no él)? */
export function mandaElGrupo(p: PertenenciaAGrupo | null): boolean {
  if (!p) return false;
  return p.grupo !== null && !p.diasHorasPropios;
}

/** ¿Hay que PEDIRLE sus días y horas? Solo si son suyos y faltan las horas. */
export function hayQuePedirleDiasYHoras(
  p: PertenenciaAGrupo | null,
  horasObjetivo: number | null | undefined,
): boolean {
  if (p?.desconocida) return false;
  if (mandaElGrupo(p)) return false;
  return typeof horasObjetivo !== "number" || horasObjetivo <= 0;
}

/** La fila de `athlete_group_members` del atleta, con su grupo. */
interface FilaDePertenencia {
  dias_horas_propios: boolean | null;
  athlete_groups: { id: string; name: string | null } | null;
}

/**
 * La lectura ÚNICA de su pertenencia, con lo que necesitan los dos que la
 * miran en «Hoy»: este fichero (días y horas) y `leerSuGrupo`
 * (`goal-events.ts`, las carreras del grupo). Piden EXACTAMENTE lo mismo, así
 * que dentro de una petición Next funde las dos en una sola consulta (las GET
 * idénticas de un render se memoizan); con dos `select` distintos eran dos.
 */
export async function leerFilaDePertenencia(
  supabase: Pick<SupabaseClient, "from">,
  athleteId: string,
): Promise<{ data: FilaDePertenencia | null; error: unknown }> {
  const { data, error } = await supabase
    .from("athlete_group_members")
    .select("dias_horas_propios, athlete_groups ( id, name )")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  return { data: data as unknown as FilaDePertenencia | null, error };
}

/** Su grupo y si tiene días y horas propios. Nunca lanza. */
export async function leerPertenenciaAGrupo(
  supabase: Pick<SupabaseClient, "from">,
  athleteId: string,
): Promise<PertenenciaAGrupo> {
  try {
    const { data: fila, error } = await leerFilaDePertenencia(supabase, athleteId);
    if (error) return { grupo: null, diasHorasPropios: false, desconocida: true };
    if (!fila) return { grupo: null, diasHorasPropios: false };
    return {
      grupo: String(fila.athlete_groups?.name ?? "tu grupo"),
      diasHorasPropios: fila.dias_horas_propios === true,
    };
  } catch {
    return { grupo: null, diasHorasPropios: false, desconocida: true };
  }
}
