import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchActividadesConPulso } from "@/lib/athlete/max-hr-queries";
import {
  estimarMaxHr,
  estimacionPrincipal,
  PARAMETROS_MAX_HR_POR_DEFECTO,
} from "@/lib/athlete/max-hr";
import { estimarUmbralHr, normalizarSexo } from "@/lib/athlete/threshold-hr";

import { MaxHrBanner } from "./max-hr-banner";

/**
 * Ofrece el pulso máximo calculado del histórico —y con él el de umbral.
 *
 * Mismo molde que `FtpDriftSuggestion`: server component envuelto en
 * <Suspense fallback={null}> porque el caso NORMAL es devolver `null`, y
 * reservarle hueco a algo que casi nunca llega es una promesa falsa.
 *
 * CUÁNDO CALLA, que es casi siempre:
 *   - el atleta ya tiene los dos valores y el máximo no se ha movido
 *   - no hay histórico suficiente (lo dice `/perfil`, no hace falta repetirlo)
 *   - la consulta falla (se calla; NUNCA finge «no tienes datos»)
 *
 * LO QUE NUNCA HACE: pisar un `threshold_hr` ya guardado. Ese valor puede
 * haberlo puesto el entrenador tras ver entrenar al atleta, y una media de
 * población no tiene ningún derecho a machacarlo.
 */

/** Sube el umbral de «se ha movido» para no dar la lata por 1-2 latidos. */
const DIFERENCIA_MINIMA_LPM = 5;

/** `athletes.gender` — cast defensivo, mismo motivo que `body_weight_kg`: los tipos de este repo están congelados en 2026-06-02 y `requireAthlete()` hace `select("*")`, así que en runtime la columna viene. */
function extraerSexo(athlete: Athlete): unknown {
  return (athlete as unknown as { gender?: unknown }).gender;
}

export async function MaxHrSuggestion() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const { data: fisiologia } = await supabase
    .from("athlete_physiology")
    .select("max_hr, threshold_hr")
    .eq("athlete_id", athlete.id)
    .maybeSingle();

  const maxHrActual = fisiologia?.max_hr ?? null;
  const umbralActual = fisiologia?.threshold_hr ?? null;

  const desde = new Date();
  desde.setMonth(desde.getMonth() - PARAMETROS_MAX_HR_POR_DEFECTO.ventanaMeses);

  const res = await fetchActividadesConPulso(
    supabase,
    athlete.id,
    desde.toISOString(),
  );

  // Un fallo de consulta NO es «no tienes histórico». Se registra y se calla.
  if (!res.ok) {
    console.warn("[zonas.maxHr] no se pudo leer el histórico:", res.error);
    return null;
  }

  const estimacion = estimacionPrincipal(
    estimarMaxHr(res.actividades, new Date()),
  );
  if (!estimacion) return null;

  // El umbral solo se propone si NO hay uno guardado — ver cabecera.
  const proponerUmbral = umbralActual == null || umbralActual <= 0;
  const umbral = proponerUmbral
    ? estimarUmbralHr(estimacion.lpm, normalizarSexo(extraerSexo(athlete)))
    : null;

  const maxSeMueve =
    maxHrActual == null ||
    maxHrActual <= 0 ||
    Math.abs(estimacion.lpm - maxHrActual) >= DIFERENCIA_MINIMA_LPM;

  // Si no hay nada que ofrecer, no se ocupa sitio.
  if (!maxSeMueve && !proponerUmbral) return null;

  return (
    <MaxHrBanner
      estimacion={estimacion}
      maxHrActual={maxHrActual}
      umbral={umbral}
    />
  );
}
