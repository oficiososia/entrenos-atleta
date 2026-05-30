import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stravaFetch } from "@/lib/strava/client";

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
}

/**
 * POST /api/strava/sync
 * Trae la ultima pagina de actividades del atleta autenticado desde Strava
 * y las upsertea en strava_activities via RPC.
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
    });
    if (error) {
      console.error("[strava.sync] upsert", a.id, error);
      failed++;
    } else {
      inserted++;
    }
  }

  // Si la llamada viene de un form HTML, redirige; si es fetch JSON, responde JSON.
  const wantsJson = request.headers.get("accept")?.includes("application/json");
  if (wantsJson) {
    return NextResponse.json({ ok: true, inserted, failed });
  }
  return NextResponse.redirect(
    new URL(`/strava?synced=${inserted}`, request.url),
  );
}
