import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchActividadesConPulso } from "@/lib/athlete/max-hr-queries";
import {
  estimarMaxHr,
  estimacionPrincipal,
  PARAMETROS_MAX_HR_POR_DEFECTO,
} from "@/lib/athlete/max-hr";
import { estimarUmbralHr, normalizarSexo } from "@/lib/athlete/threshold-hr";

import { MaxHrBanner, UmbralHrBanner } from "./max-hr-banner";
import { queSugerir } from "./sugerencia-de-pulso";

/**
 * Ofrece el pulso máximo calculado del histórico —y con él el de umbral.
 *
 * Mismo molde que `FtpDriftSuggestion`: server component envuelto en
 * <Suspense fallback={null}> porque el caso NORMAL es devolver `null`, y
 * reservarle hueco a algo que casi nunca llega es una promesa falsa.
 *
 * CUÁNDO CALLA, que es casi siempre:
 *   - el atleta ya tiene los dos valores y lo visto no SUPERA al máximo
 *     guardado (`sugerencia-de-pulso.ts`: un máximo visto es un suelo, y
 *     nunca se propone bajarlo)
 *   - no hay histórico suficiente (lo dice `/perfil`, no hace falta repetirlo)
 *   - la consulta falla (se calla; NUNCA finge «no tienes datos»)
 *
 * LO QUE NUNCA HACE: pisar un `threshold_hr` ya guardado. Ese valor puede
 * haberlo puesto el entrenador tras ver entrenar al atleta, y una media de
 * población no tiene ningún derecho a machacarlo.
 */

/** `athletes.gender`, tal cual: texto libre, lo interpreta quien lo usa. */
function extraerSexo(athlete: Athlete): unknown {
  return athlete.gender;
}

export async function MaxHrSuggestion() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const { data: fisiologia, error: fisiologiaError } = await supabase
    .from("athlete_physiology")
    .select("max_hr, threshold_hr")
    .eq("athlete_id", athlete.id)
    .maybeSingle();

  // Sin leer los valores guardados no se puede saber si hay algo que sugerir:
  // con `null` se propondría un umbral encima de uno que quizá ya existe.
  if (fisiologiaError) {
    console.warn("[zonas.maxHr] no se pudo leer la fisiología:", fisiologiaError);
    return null;
  }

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

  const sugerencia = queSugerir(estimacion.lpm, maxHrActual, umbralActual);
  // Si no hay nada que ofrecer, no se ocupa sitio.
  if (sugerencia.que === "nada") return null;

  const sexo = normalizarSexo(extraerSexo(athlete));

  // El máximo guardado se queda (lo visto no lo supera) y solo falta el
  // umbral: sale del máximo guardado, y el aviso no habla de bajar nada.
  if (sugerencia.que === "solo-umbral") {
    const umbral = estimarUmbralHr(sugerencia.maximoGuardado, sexo);
    if (!umbral) return null;
    return <UmbralHrBanner maxHrGuardado={sugerencia.maximoGuardado} umbral={umbral} />;
  }

  // El umbral solo se propone si NO hay uno guardado (ver cabecera).
  const umbral = sugerencia.conUmbral ? estimarUmbralHr(sugerencia.maximo, sexo) : null;

  return (
    <MaxHrBanner
      estimacion={estimacion}
      maxHrActual={maxHrActual}
      umbral={umbral}
    />
  );
}
