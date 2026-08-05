import "server-only";

import { getCurrentAthlete, type Athlete } from "@/lib/auth";

/**
 * Estado de la conexión del atleta con intervals.icu — el puente por el que
 * el entrenador publica la semana y esta acaba en su reloj (Garmin, COROS,
 * Wahoo, Suunto). El entrenador escribe con SU clave de API; el atleta no
 * conecta nada en esta app, solo sigue unos pasos dentro de intervals.icu y le
 * pasa su ID a su entrenador.
 *
 * `athletes.intervals_icu_athlete_id` la rellena el entrenador desde su ficha
 * en la app del entrenador (`entrenos-online`), una vez el atleta le da su
 * ID. Vacío = todavía no está configurado.
 */
export interface IntervalsIcuStatus {
  /** true = el entrenador ya enlazó la cuenta; puede publicarle semanas. */
  configured: boolean;
}

/**
 * Deriva el estado a partir del valor crudo de la columna. Función pura,
 * separada de la lectura a Supabase para poder testear los bordes (vacío,
 * solo espacios, valor real) sin levantar un cliente — mismo reparto que
 * `buildAthleteZones` en `lib/athlete/zones-queries.ts`.
 */
export function deriveIntervalsIcuStatus(
  intervalsIcuAthleteId: string | null | undefined,
): IntervalsIcuStatus {
  return { configured: (intervalsIcuAthleteId ?? "").trim().length > 0 };
}

/**
 * `intervals_icu_athlete_id` todavía no está en `lib/database.types.ts`: es
 * una columna añadida directamente en Supabase y los tipos generados no se
 * han vuelto a regenerar desde entonces. Mismo problema y mismo remedio que
 * `PushRpcClient` en `lib/push/actions.ts` — cast puntual con TODO.
 *
 * TODO(intervals-icu): al regenerar `lib/database.types.ts`, borrar este cast
 * y leer `athlete.intervals_icu_athlete_id` ya tipado.
 */
type AthleteWithIntervalsIcu = Athlete & {
  intervals_icu_athlete_id: string | null;
};

/**
 * Estado de conexión del atleta autenticado. `configured: false` si no hay
 * sesión o atleta vinculado (mismo "falla honesto" que el resto de `lib/auth`).
 */
export async function getIntervalsIcuStatus(): Promise<IntervalsIcuStatus> {
  const athlete = await getCurrentAthlete();
  const raw = (athlete as AthleteWithIntervalsIcu | null)
    ?.intervals_icu_athlete_id;
  return deriveIntervalsIcuStatus(raw);
}
