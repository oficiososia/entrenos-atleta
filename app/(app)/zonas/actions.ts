"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";
import {
  buildThresholdProposals,
  type PhysiologyChangeInput,
} from "@/lib/athlete/threshold-proposal";
import type { Database } from "@/lib/database.types";

export type SaveResult =
  | { ok: true; tssUpdated: number; unscored: number; blocked: number }
  | { ok: false; error: string };

/**
 * Las tres acciones LEEN la fila actual antes de escribirla: o para conservar
 * los umbrales que no tocan (`applyEstimatedMaxHr`, `applyModeledFtp`) o para
 * saber qué ha cambiado (`saveAthletePhysiology`). Si esa lectura falla, `data`
 * llega a `null` —igual que si el atleta no tuviera fila— y el upsert de
 * después escribía `null` sobre el FTP, el ritmo y la CSS que sí tenía. Por eso
 * un fallo de lectura PARA el guardado: mejor no guardar que borrar.
 */
const LECTURA_PREVIA_FALLIDA =
  "No hemos podido leer tus umbrales actuales, así que no se ha guardado nada. Inténtalo de nuevo.";

function parseMmSs(value: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!m) {
    // permit also plain seconds
    const n = Number(trimmed);
    if (Number.isFinite(n) && n > 0) return n;
    return null;
  }
  const mins = Number(m[1]);
  const secs = Number(m[2]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  if (secs < 0 || secs >= 60) return null;
  return mins * 60 + secs;
}

function parsePositiveInt(value: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

/**
 * `athletes.body_weight_kg` (migración `20260701090000_athlete_profile_v2.sql`,
 * repo coach). Si el atleta no tiene peso informado esto es `null` y la
 * propuesta de ciclismo se omite sin romper nada — ver
 * `buildThresholdProposals` en `lib/athlete/threshold-proposal.ts`.
 */
function extractBodyWeightKg(athlete: Athlete): number | null {
  const raw = athlete.body_weight_kg;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? raw
    : null;
}

/** Devuelve `next` solo si es un valor real y distinto del anterior (undefined = no espejar esta disciplina). */
function changedOrUndefined(
  next: number | null,
  prev: number | null | undefined,
): number | undefined {
  if (next == null) return undefined;
  if (next === (prev ?? null)) return undefined;
  return next;
}

/**
 * Registra la PROPUESTA de umbral del atleta para que el coach la vea
 * (Hallazgo "Riesgo #1", `docs/specs/app-atleta/mapa-y-divergencias.md` en
 * el repo coach — ver `lib/athlete/threshold-proposal.ts` para el porqué
 * completo).
 *
 * OJO — esto NO escribe `athlete_thresholds`. Manda el ENTRENADOR: el valor
 * del atleta se queda en `athlete_threshold_proposals` (vía RPC SECURITY
 * DEFINER, única superficie de escritura del atleta) y el coach decide si
 * lo adopta desde su panel de umbrales. Un espejo directo pisaría al coach
 * en silencio, que es peor que el problema que resuelve.
 *
 * NUNCA debe romper el guardado principal del atleta: cualquier fallo (RPC
 * todavía no aplicada, permisos, red...) se loguea con `console.warn` y se
 * ignora en silencio para el usuario — la fisiología/TSS ya se guardó bien
 * antes de llamar aquí.
 */
async function proposeThresholdsToCoach(
  supabase: SupabaseClient<Database>,
  athlete: Athlete,
  input: Omit<PhysiologyChangeInput, "bodyWeightKg">,
  source: "athlete_zones" | "athlete_modeled_ftp",
): Promise<void> {
  try {
    const proposals = buildThresholdProposals({
      ...input,
      bodyWeightKg: extractBodyWeightKg(athlete),
    });
    if (proposals.length === 0) return;

    for (const proposal of proposals) {
      // Los argumentos opcionales de la RPC tienen `default null` en SQL: el
      // tipo generado los da como `number | undefined`, así que el «no aplica»
      // viaja como ausente y Postgres pone el null.
      const { error } = await supabase.rpc("athlete_propose_threshold", {
        p_athlete_id: athlete.id,
        p_discipline_id: proposal.disciplineId,
        p_pace_seconds: proposal.proposedPaceSeconds ?? undefined,
        p_cycling_decimal: proposal.proposedCyclingDecimal ?? undefined,
        p_source: source,
      });
      if (error) {
        console.warn(
          `[zonas.propose] no se pudo registrar la propuesta de ${proposal.disciplineCode} (guardado principal OK; el coach no verá este cambio):`,
          error.message,
        );
      }
    }
  } catch (e) {
    console.warn(
      "[zonas.propose] excepción inesperada registrando la propuesta de umbral (guardado principal OK):",
      e,
    );
  }
}

export async function saveAthletePhysiology(
  _prev: SaveResult | null,
  formData: FormData,
): Promise<SaveResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const ftpWatts = parsePositiveInt(formData.get("ftp_watts") as string | null);
  const thresholdHr = parsePositiveInt(
    formData.get("threshold_hr") as string | null,
  );
  const maxHr = parsePositiveInt(formData.get("max_hr") as string | null);
  const thresholdPace = parseMmSs(
    formData.get("threshold_pace") as string | null,
  );
  const cssSwim = parseMmSs(formData.get("css_swim") as string | null);

  // Estado previo — para proponer al coach solo lo que de verdad cambia en
  // este guardado (ver proposeThresholdsToCoach).
  const { data: before, error: readError } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_pace_s_per_km, css_swim_s_per_100m")
    .eq("athlete_id", athlete.id)
    .maybeSingle();
  if (readError) {
    console.error("[zonas.save] lectura previa", readError);
    return { ok: false, error: LECTURA_PREVIA_FALLIDA };
  }

  const { error } = await supabase
    .from("athlete_physiology")
    .upsert(
      {
        athlete_id: athlete.id,
        ftp_watts: ftpWatts,
        threshold_hr: thresholdHr,
        max_hr: maxHr,
        threshold_pace_s_per_km: thresholdPace,
        css_swim_s_per_100m: cssSwim,
        updated_by: athlete.user_id,
      },
      { onConflict: "athlete_id" },
    );

  if (error) {
    console.error("[zonas.save] upsert", error);
    return { ok: false, error: error.message };
  }

  // Propuesta best-effort al coach (él decide si la adopta en sus zonas
  // Z1-Z8) — nunca puede tumbar este guardado, ver proposeThresholdsToCoach.
  await proposeThresholdsToCoach(
    supabase,
    athlete,
    {
      cssSwimSPer100m: changedOrUndefined(cssSwim, before?.css_swim_s_per_100m),
      thresholdPaceSPerKm: changedOrUndefined(
        thresholdPace,
        before?.threshold_pace_s_per_km,
      ),
      ftpWatts: changedOrUndefined(ftpWatts, before?.ftp_watts),
    },
    "athlete_zones",
  );

  // Recompute TSS for all activities — thresholds may have changed.
  let tssUpdated = 0;
  let unscored = 0;
  let blocked = 0;
  try {
    const r = await backfillTssForAthlete(supabase, athlete.id, {
      forceAll: true,
    });
    tssUpdated = r.updated;
    unscored = r.unscored;
    blocked = r.blocked;
  } catch (e) {
    console.warn("[zonas.save] backfill", e);
  }

  revalidatePath("/zonas");
  revalidatePath("/strava");
  revalidatePath("/");

  return { ok: true, tssUpdated, unscored, blocked };
}

/**
 * Aplica el pulso máximo estimado del histórico, y con él el pulso de umbral.
 *
 * NO pasa por `proposeThresholdsToCoach`: ni `max_hr` ni `threshold_hr` tienen
 * contraparte en `athlete_thresholds` (esa tabla no guarda campos de FC — ver
 * la cabecera de `lib/athlete/threshold-proposal.ts`). No hay nada que
 * proponerle al entrenador por ese canal.
 *
 * SÍ recalcula TSS, y no por costumbre: `threshold_hr` es el denominador del
 * hrTSS (`IF = avgHr / thresholdHr`, ver `lib/strava/metrics.ts`). Para un
 * atleta sin potenciómetro y sin umbral de ritmo, este número es lo ÚNICO que
 * hace que su carga de entrenamiento exista.
 *
 * `thresholdHr` es opcional a propósito: el atleta puede querer guardar solo su
 * máximo (que es un dato medido) sin adoptar el umbral (que es una estimación
 * por ancla de población).
 */
export async function applyEstimatedMaxHr(
  maxHr: number,
  thresholdHr: number | null,
): Promise<SaveResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  if (!Number.isFinite(maxHr) || maxHr <= 0) {
    return { ok: false, error: "Pulso máximo estimado inválido." };
  }
  if (
    thresholdHr != null &&
    (!Number.isFinite(thresholdHr) || thresholdHr <= 0 || thresholdHr >= maxHr)
  ) {
    // Un umbral por encima del máximo es imposible por definición: si llega
    // aquí, algo se ha roto aguas arriba y es mejor parar que persistirlo.
    return { ok: false, error: "Pulso de umbral estimado inválido." };
  }

  const { data: current, error: readError } = await supabase
    .from("athlete_physiology")
    .select(
      "ftp_watts, threshold_hr, threshold_pace_s_per_km, css_swim_s_per_100m",
    )
    .eq("athlete_id", athlete.id)
    .maybeSingle();
  if (readError) {
    console.error("[zonas.applyEstimatedMaxHr] lectura previa", readError);
    return { ok: false, error: LECTURA_PREVIA_FALLIDA };
  }

  const { error } = await supabase.from("athlete_physiology").upsert(
    {
      athlete_id: athlete.id,
      ftp_watts: current?.ftp_watts ?? null,
      // Si el atleta solo adopta el máximo, se respeta el umbral que ya tenía.
      threshold_hr: thresholdHr ?? current?.threshold_hr ?? null,
      max_hr: Math.round(maxHr),
      threshold_pace_s_per_km: current?.threshold_pace_s_per_km ?? null,
      css_swim_s_per_100m: current?.css_swim_s_per_100m ?? null,
      updated_by: athlete.user_id,
    },
    { onConflict: "athlete_id" },
  );

  if (error) {
    console.error("[zonas.applyEstimatedMaxHr] upsert", error);
    return { ok: false, error: error.message };
  }

  let tssUpdated = 0;
  let unscored = 0;
  let blocked = 0;
  try {
    const r = await backfillTssForAthlete(supabase, athlete.id, {
      forceAll: true,
    });
    tssUpdated = r.updated;
    unscored = r.unscored;
    blocked = r.blocked;
  } catch (e) {
    console.warn("[zonas.applyEstimatedMaxHr] backfill", e);
  }

  revalidatePath("/zonas");
  revalidatePath("/perfil");
  revalidatePath("/analitica");
  revalidatePath("/strava");
  revalidatePath("/");

  return { ok: true, tssUpdated, unscored, blocked };
}

/**
 * Aplica el FTP sugerido por el modelo PDC (mFTP).
 *
 * Solo actualiza `ftp_watts` — el resto de umbrales se mantienen.
 * Recalcula TSS al terminar.
 */
export async function applyModeledFtp(mFtp: number): Promise<SaveResult> {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  if (!Number.isFinite(mFtp) || mFtp <= 0) {
    return { ok: false, error: "FTP modelado inválido." };
  }

  const ftp = Math.round(mFtp);

  // Upsert manteniendo el resto de umbrales — leemos primero la fila actual.
  const { data: current, error: readError } = await supabase
    .from("athlete_physiology")
    .select(
      "threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m",
    )
    .eq("athlete_id", athlete.id)
    .maybeSingle();
  if (readError) {
    console.error("[zonas.applyModeledFtp] lectura previa", readError);
    return { ok: false, error: LECTURA_PREVIA_FALLIDA };
  }

  const { error } = await supabase
    .from("athlete_physiology")
    .upsert(
      {
        athlete_id: athlete.id,
        ftp_watts: ftp,
        threshold_hr: current?.threshold_hr ?? null,
        max_hr: current?.max_hr ?? null,
        threshold_pace_s_per_km: current?.threshold_pace_s_per_km ?? null,
        css_swim_s_per_100m: current?.css_swim_s_per_100m ?? null,
        updated_by: athlete.user_id,
      },
      { onConflict: "athlete_id" },
    );

  if (error) {
    console.error("[zonas.applyModeledFtp] upsert", error);
    return { ok: false, error: error.message };
  }

  // Este flujo SOLO cambia ftp_watts (por diseño, ver comentario de esta
  // función) — se propone directo en ciclismo, sin comparar "antes": aplicar
  // el mFTP sugerido es siempre una acción explícita del atleta.
  await proposeThresholdsToCoach(
    supabase,
    athlete,
    { ftpWatts: ftp },
    "athlete_modeled_ftp",
  );

  let tssUpdated = 0;
  let unscored = 0;
  let blocked = 0;
  try {
    const r = await backfillTssForAthlete(supabase, athlete.id, {
      forceAll: true,
    });
    tssUpdated = r.updated;
    unscored = r.unscored;
    blocked = r.blocked;
  } catch (e) {
    console.warn("[zonas.applyModeledFtp] backfill", e);
  }

  revalidatePath("/zonas");
  revalidatePath("/analitica");
  revalidatePath("/strava");
  revalidatePath("/");

  return { ok: true, tssUpdated, unscored, blocked };
}
