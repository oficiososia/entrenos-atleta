"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";
import {
  buildThresholdMirrorRows,
  type PhysiologyChangeInput,
} from "@/lib/athlete/threshold-mirror";
import type { Database } from "@/lib/database.types";

export type SaveResult =
  | { ok: true; tssUpdated: number; unscored: number }
  | { ok: false; error: string };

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
 * `athletes.body_weight_kg` — añadida por
 * `entrenos-online/supabase/migrations/20260701090000_athlete_profile_v2.sql`
 * (repo coach). CONFIRMADO aplicada a la BD real compartida: el commit que
 * la introduce dice "migracion aplicada" y `database.types.ts` DEL REPO
 * COACH (regenerado 2026-07-18) ya la declara en `athletes`. El
 * `database.types.ts` DE ESTE repo no se ha regenerado desde 2026-06-02
 * (anterior a esa migración), así que el tipo `Athlete` de aquí todavía no
 * la conoce — pero `requireAthlete()` hace `select("*")`, así que la fila
 * real SÍ trae la columna en runtime. Se lee con un cast defensivo en vez
 * de esperar a la regeneración de tipos (fuera de alcance de esta tarea:
 * no se llama a la BD ni se aplican migraciones aquí).
 *
 * Si el atleta no tiene peso informado (columna null) esto es simplemente
 * `null` y el espejo de ciclismo se omite sin romper nada — ver
 * `buildThresholdMirrorRows` en `lib/athlete/threshold-mirror.ts`.
 */
function extractBodyWeightKg(athlete: Athlete): number | null {
  const raw = (athlete as unknown as { body_weight_kg?: unknown })
    .body_weight_kg;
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
 * Espejo best-effort `athlete_physiology → athlete_thresholds` (Hallazgo
 * "Riesgo #1", `docs/specs/app-atleta/mapa-y-divergencias.md` en el repo
 * coach — ver `lib/athlete/threshold-mirror.ts` para el porqué completo).
 *
 * NUNCA debe romper el guardado principal del atleta: cualquier fallo
 * (RLS, columna inexistente, red...) se loguea con `console.warn` y se
 * ignora en silencio para el usuario (la fisiología/TSS ya se guardó bien
 * antes de llamar aquí).
 *
 * Estado conocido a día de hoy (2026-07-20): `athlete_thresholds` solo
 * tiene la policy `athlete_thresholds_coach_rw` (`coach_id = auth.uid()`,
 * `entrenos-online/supabase/migrations/20260528000000_athlete_thresholds_and_zones.sql`).
 * El atleta NO tiene policy de escritura (ni lectura) propia todavía sobre
 * esa tabla, así que este upsert fallará por RLS en producción hasta que
 * se añada una policy `athlete_thresholds_athlete_write` análoga a
 * `athlete_physiology_athlete_write` (mismo patrón `user_id = auth.uid()`
 * vía join a `athletes`). Se deja detrás de este try/catch a propósito:
 * cuando esa policy se añada, el espejo empieza a funcionar sin tocar este
 * fichero de nuevo.
 */
async function mirrorPhysiologyToThresholds(
  supabase: SupabaseClient<Database>,
  athlete: Athlete,
  input: Omit<PhysiologyChangeInput, "bodyWeightKg">,
): Promise<void> {
  try {
    const rows = buildThresholdMirrorRows({
      ...input,
      bodyWeightKg: extractBodyWeightKg(athlete),
    });
    if (rows.length === 0) return;

    const nowIso = new Date().toISOString();
    for (const row of rows) {
      const { error } = await supabase.from("athlete_thresholds").upsert(
        {
          athlete_id: athlete.id,
          discipline_id: row.disciplineId,
          threshold_pace_seconds: row.thresholdPaceSeconds,
          threshold_cycling_decimal: row.thresholdCyclingDecimal,
          updated_at: nowIso,
        },
        { onConflict: "athlete_id,discipline_id" },
      );
      if (error) {
        console.warn(
          `[zonas.mirror] no se pudo espejar ${row.disciplineCode} a athlete_thresholds (guardado principal OK; el coach no verá este cambio en sus zonas):`,
          error.message,
        );
      }
    }
  } catch (e) {
    console.warn(
      "[zonas.mirror] excepción inesperada espejando a athlete_thresholds (guardado principal OK):",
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

  // Estado previo — para espejar a athlete_thresholds solo lo que de
  // verdad cambia en este guardado (ver mirrorPhysiologyToThresholds).
  const { data: before } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_pace_s_per_km, css_swim_s_per_100m")
    .eq("athlete_id", athlete.id)
    .maybeSingle();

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

  // Espejo best-effort hacia athlete_thresholds (zonas Z1-Z8 del coach) —
  // nunca puede tumbar este guardado, ver mirrorPhysiologyToThresholds.
  await mirrorPhysiologyToThresholds(supabase, athlete, {
    cssSwimSPer100m: changedOrUndefined(cssSwim, before?.css_swim_s_per_100m),
    thresholdPaceSPerKm: changedOrUndefined(
      thresholdPace,
      before?.threshold_pace_s_per_km,
    ),
    ftpWatts: changedOrUndefined(ftpWatts, before?.ftp_watts),
  });

  // Recompute TSS for all activities — thresholds may have changed.
  let tssUpdated = 0;
  let unscored = 0;
  try {
    const r = await backfillTssForAthlete(supabase, athlete.id, {
      forceAll: true,
    });
    tssUpdated = r.updated;
    unscored = r.unscored;
  } catch (e) {
    console.warn("[zonas.save] backfill", e);
  }

  revalidatePath("/zonas");
  revalidatePath("/strava");
  revalidatePath("/");

  return { ok: true, tssUpdated, unscored };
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
  const { data: current } = await supabase
    .from("athlete_physiology")
    .select(
      "threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m",
    )
    .eq("athlete_id", athlete.id)
    .maybeSingle();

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
  // función) — se espeja directo a ciclismo, sin comparar "antes": aplicar
  // el mFTP sugerido es siempre una acción explícita del atleta.
  await mirrorPhysiologyToThresholds(supabase, athlete, { ftpWatts: ftp });

  let tssUpdated = 0;
  let unscored = 0;
  try {
    const r = await backfillTssForAthlete(supabase, athlete.id, {
      forceAll: true,
    });
    tssUpdated = r.updated;
    unscored = r.unscored;
  } catch (e) {
    console.warn("[zonas.applyModeledFtp] backfill", e);
  }

  revalidatePath("/zonas");
  revalidatePath("/analitica");
  revalidatePath("/strava");
  revalidatePath("/");

  return { ok: true, tssUpdated, unscored };
}
