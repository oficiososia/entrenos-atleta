import "server-only";

import type { Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hayQuePedirleDiasYHoras, leerPertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { sinNingunaConexion } from "@/lib/integraciones/pasos";
import type { AvisoId } from "@/components/hoy/avisos";

/**
 * pendientes.ts — LO QUE TE FALTA POR HACER («Para hacer» en Avisos, y la
 * ventana que sale sola en Hoy). No son avisos con hora: son huecos que
 * siguen ahí hasta que los rellenas. Vivían en `app/(app)/page.tsx`; ahora
 * los leen igual «Hoy» y «Avisos».
 */

export type Integraciones = Awaited<ReturnType<typeof leerIntegraciones>> | null;

export interface Pendientes {
  ids: AvisoId[];
  /** ¿Hay alta de OAuth con intervals.icu? Cambia lo que dice el aviso del reloj. */
  conectable: boolean;
}

export function avisosPendientes(faltanHoras: boolean, sinReloj: boolean): AvisoId[] {
  const out: AvisoId[] = [];
  if (faltanHoras) out.push("disponibilidad");
  if (sinReloj) out.push("reloj");
  return out;
}

export function mostrarAvisoIntegraciones(r: Integraciones): boolean {
  if (!r) return false;
  // Sin alta de OAuth nadie recibe nada solo, tampoco quien se enlazó a mano
  // antes del 20-dic: a todos se les dice cómo hacerlo mientras (descargar y
  // subir). Con alta, como siempre: a quien no tiene ninguna conexión.
  return r.reloj.conectable ? sinNingunaConexion(r.entrada) : true;
}

/**
 * `weekly_hours_target` es el input número uno del reparto de horas: sin él, el
 * sembrador asume 7 h/semana de principiante y TODO el plan cuelga de una cifra
 * inventada. Por eso es lo único que dispara el aviso. Pero si está en un
 * GRUPO, sus días y horas los marca el grupo y no se le piden
 * (`lib/athlete/dias-horas-del-grupo.ts`).
 */
export async function faltanHorasObjetivo(athlete: Athlete): Promise<boolean> {
  const pertenencia = await leerPertenenciaAGrupo(await createClient(), athlete.id);
  return hayQuePedirleDiasYHoras(pertenencia, athlete.weekly_hours_target);
}

/** De lo ya leído (o fallado: entonces, nada que pedir) a la lista de pendientes. */
export function pendientesDe(faltanHoras: boolean, integraciones: Integraciones): Pendientes {
  return {
    ids: avisosPendientes(faltanHoras, mostrarAvisoIntegraciones(integraciones)),
    conectable: integraciones?.reloj.conectable ?? false,
  };
}

/** Los pendientes del atleta: dos lecturas pequeñas, a la vez. Nunca lanza. */
export async function leerPendientes(athlete: Athlete): Promise<Pendientes> {
  const [horas, integraciones] = await Promise.all([
    faltanHorasObjetivo(athlete).catch(() => false),
    leerIntegraciones().catch((e: unknown) => {
      console.error("[avisos] integraciones", e);
      return null;
    }),
  ]);
  return pendientesDe(horas, integraciones);
}
