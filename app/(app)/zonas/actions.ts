"use server";

import { revalidatePath } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";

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
