import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";

import { getCurrentAthlete, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stravaFetch } from "@/lib/strava/client";
import {
  fetchAndStoreActivityDetail,
  fetchAndStoreAthleteMeta,
} from "@/lib/strava/detail";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";

interface StravaSummaryActivity {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date: string;
  start_date_local: string;
  distance: number | null;
  moving_time: number | null;
  elapsed_time: number | null;
  total_elevation_gain: number | null;
  average_speed: number | null;
  max_speed?: number | null;
  average_cadence?: number | null;
  average_heartrate?: number | null;
  max_heartrate?: number | null;
  average_watts?: number | null;
  weighted_average_watts?: number | null;
  max_watts?: number | null;
  kilojoules?: number | null;
  calories?: number | null;
  has_heartrate?: boolean | null;
  trainer?: boolean | null;
  commute?: boolean | null;
  device_watts?: boolean | null;
  pool_length?: number | null;
  average_swim_cadence?: number | null;
}

export async function POST(request: NextRequest) {
  await requireUser();

  let activities: StravaSummaryActivity[];
  try {
    activities = await stravaFetch<StravaSummaryActivity[]>(
      "/athlete/activities?per_page=50",
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[strava.sync] fetch:", msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }

  const supabase = await createClient();
  let inserted = 0;
  let failed = 0;

  // Pairing: the AFTER INSERT/UPDATE trigger `strava_activities_auto_match`
  // fires on every upsert below and populates `matched_assignment_id` via
  // `auto_match_activity_to_assignment(activity_id)` — no explicit pairing
  // pass is needed here. Activities flagged `manual_pair=true` are preserved.
  for (const a of activities) {
    const { error } = await supabase.rpc("strava_upsert_activity", {
      p_id: a.id,
      p_start_date: a.start_date,
      p_start_date_local: a.start_date_local,
      p_name: a.name,
      p_sport_type: a.sport_type,
      p_distance_m: a.distance,
      p_moving_time_s: a.moving_time,
      p_elapsed_time_s: a.elapsed_time,
      p_total_elevation_gain: a.total_elevation_gain,
      p_average_speed_ms: a.average_speed,
      p_average_heartrate: a.average_heartrate ?? null,
      p_max_heartrate: a.max_heartrate ?? null,
      p_average_watts: a.average_watts ?? null,
      p_weighted_average_watts: a.weighted_average_watts ?? null,
      p_max_watts: a.max_watts ?? null,
      p_kilojoules: a.kilojoules ?? null,
      p_calories: a.calories ?? null,
      p_has_heartrate: a.has_heartrate ?? false,
      p_trainer: a.trainer ?? false,
      p_commute: a.commute ?? false,
      p_max_speed: a.max_speed ?? null,
      p_average_cadence: a.average_cadence ?? null,
      p_pool_length: a.pool_length ?? null,
      p_average_swim_cadence: a.average_swim_cadence ?? null,
      p_device_watts: a.device_watts ?? null,
    });
    if (error) {
      console.error("[strava.sync] upsert", a.id, error);
      failed++;
    } else {
      inserted++;
    }
  }

  const metaResult = await fetchAndStoreAthleteMeta();
  if (!metaResult.ok) console.warn("[strava.sync] meta:", metaResult.error);

  const top = activities.slice(0, 8);
  let detailOk = 0;
  let detailFail = 0;
  for (const a of top) {
    const r = await fetchAndStoreActivityDetail(a.id);
    if (r.ok) detailOk++;
    else {
      detailFail++;
      console.warn("[strava.sync] detail", a.id, r.error);
    }
  }

  // Recalcula TSS/IF para las actividades del atleta actual que no lo tengan.
  // No es bloqueante: si falla no rompe el sync.
  let tssUpdated = 0;
  let tssUnscored = 0;
  try {
    const athlete = await getCurrentAthlete();
    if (athlete) {
      const r = await backfillTssForAthlete(supabase, athlete.id);
      tssUpdated = r.updated;
      tssUnscored = r.unscored;
      // Invalida el cache del feed Strava de este atleta: tras el upsert
      // masivo + backfill, las cached queries (`getActivitiesForAthlete`,
      // `getAthleteStatsForAthlete`, `getPmcForAthlete`) deben revalidar.
      revalidateTag(stravaAthleteTag(athlete.id), "max");
    }
  } catch (e) {
    console.warn("[strava.sync] tss backfill:", e);
  }

  const wantsJson = request.headers.get("accept")?.includes("application/json");
  if (wantsJson) {
    return NextResponse.json({
      ok: true,
      inserted,
      failed,
      details_ok: detailOk,
      details_failed: detailFail,
      tss_updated: tssUpdated,
      tss_unscored: tssUnscored,
    });
  }
  return NextResponse.redirect(
    new URL(`/strava?synced=${inserted}`, request.url),
  );
}
