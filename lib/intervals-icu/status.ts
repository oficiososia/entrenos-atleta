import "server-only";

import { getCurrentAthlete, type Athlete } from "@/lib/auth";
import { getIcuStatusRow } from "@/lib/intervals-icu/rpc";
import {
  flagsFromStored,
  resumirCadena,
  type EstadoCadena,
} from "@/lib/intervals-icu/platforms";

/**
 * Estado de la conexión del atleta con intervals.icu — el puente por el que su
 * entrenador le publica la semana y esta acaba en su reloj (Garmin, COROS,
 * Wahoo, Suunto, Hammerhead).
 *
 * TRES COSAS DISTINTAS, y antes se confundían en una:
 *
 *  1. **`configured`** — su id está en la ficha. Es lo único que sabía la
 *     versión anterior de este fichero, y significa nada más que "el entrenador
 *     puede intentar publicarle".
 *  2. **`hasToken`** — nos ha dado permiso por OAuth. Entonces no hace falta ni
 *     pasarle el id a nadie ni aceptar a nadie como «coach» dentro de
 *     intervals.icu, que era el paso que más fallaba.
 *  3. **`estado`** — qué plataformas tiene enlazadas ALLÍ de verdad. Es la
 *     mitad que decide si el entreno baja al reloj o se queda en un calendario.
 *     Sale de `GET /athlete/{id}/connections` y se guarda cacheada.
 *
 * Sin (3), la app le decía "conectado" a un atleta cuyo reloj no iba a recibir
 * nada. Ahora se dice lo que hay.
 */
export interface IntervalsIcuStatus {
  /** true = el entrenador ya puede publicarle semanas. */
  configured: boolean;
  /** Id en intervals.icu, si lo hay. */
  icuAthleteId: string | null;
  /** true = nos ha dado permiso por OAuth (no hace falta el paso manual). */
  hasToken: boolean;
  /** Última foto de sus plataformas. `null` = nunca se ha comprobado. */
  estado: EstadoCadena | null;
  platformsCheckedAt: string | null;
}

/**
 * Deriva el estado a partir del valor crudo de la columna. Función pura,
 * separada de la lectura a Supabase para poder testear los bordes (vacío,
 * solo espacios, valor real) sin levantar un cliente — mismo reparto que
 * `buildAthleteZones` en `lib/athlete/zones-queries.ts`.
 */
export function deriveIntervalsIcuStatus(
  intervalsIcuAthleteId: string | null | undefined,
): { configured: boolean } {
  return { configured: (intervalsIcuAthleteId ?? "").trim().length > 0 };
}

/**
 * `intervals_icu_athlete_id` todavía no está en `lib/database.types.ts`: es
 * una columna añadida desde el repo del entrenador y los tipos generados de
 * aquí no se han regenerado desde entonces. Mismo remedio que en
 * `lib/intervals-icu/rpc.ts` — cast puntual con TODO.
 *
 * TODO(intervals-icu): al regenerar `lib/database.types.ts`, borrar este cast
 * y leer `athlete.intervals_icu_athlete_id` ya tipado.
 */
type AthleteWithIntervalsIcu = Athlete & {
  intervals_icu_athlete_id: string | null;
};

/**
 * Estado del atleta autenticado. Falla honesto, como el resto de `lib/auth`:
 * sin sesión o sin atleta vinculado, todo apagado.
 */
export async function getIntervalsIcuStatus(): Promise<IntervalsIcuStatus> {
  const athlete = await getCurrentAthlete();
  const raw = (athlete as AthleteWithIntervalsIcu | null)?.intervals_icu_athlete_id;
  const { configured } = deriveIntervalsIcuStatus(raw);

  const base: IntervalsIcuStatus = {
    configured,
    icuAthleteId: (raw ?? "").trim() || null,
    hasToken: false,
    estado: null,
    platformsCheckedAt: null,
  };

  if (!athlete) return base;

  // La foto de plataformas se lee de NUESTRA base de datos, no de su API:
  // pintar ajustes no puede depender de que intervals.icu conteste, ni gastar
  // su cuota (100 peticiones por usuario y día) en cada visita a una pantalla.
  const row = await getIcuStatusRow(athlete.id);
  if (!row) return base;

  const flags = row.platforms ? flagsFromStored(row.platforms) : null;

  return {
    ...base,
    hasToken: row.has_token === true,
    estado: flags ? resumirCadena(flags) : null,
    platformsCheckedAt: row.platforms_checked_at,
  };
}
