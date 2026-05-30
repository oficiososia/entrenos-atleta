import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stravaFetch } from "@/lib/strava/client";
import {
  fetchAndStoreActivityDetail,
  fetchAndStoreAthleteMeta,
} from "@/lib/strava/detail";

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
}

/**
 * POST /api/strava/sync
 * 1) Trae las últimas 50 actividades (summary).
 * 2) Upsertea cada una.
 * 3) Refresca meta del atleta (zones + stats).
 * 4) Pide detalle+streams+zones para las 8 más recientes (3 calls c/u).
 *
 * Cuesta hasta ~50 + 2 + 8*3 = ~76 calls. Margen de sobra en 200/15min.
 */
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
    });
    if (error) {
      console.error("[strava.sync] upsert", a.id, error);
      failed++;
    } else {
      inserted++;
    }
  }

  // Meta del atleta (zonas personales + totales)
  const metaResult = await fetchAndStoreAthleteMeta();
  if (!metaResult.ok) console.warn("[strava.sync] meta:", metaResult.error);

  // Detalle pesado SOLO para las 8 más recientes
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

  const wantsJson = request.headers.get("accept")?.includes("application/json");
  if (wantsJson) {
    return NextResponse.json({
      ok: true,
      inserted,
      failed,
      details_ok: detailOk,
      details_failed: detailFail,
    });
  }
  return NextResponse.redirect(
    new URL(`/strava?synced=${inserted}`, request.url),
  );
}
