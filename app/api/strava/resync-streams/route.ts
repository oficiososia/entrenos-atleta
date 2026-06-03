import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAndStoreActivityDetail } from "@/lib/strava/detail";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";

/**
 * POST /api/strava/resync-streams
 *
 * Re-fetches Strava streams for existing cycling activities and re-processes
 * them with the current BUCKET_SECONDS (5s). Useful for backfilling activities
 * that were stored with the old 30s bucket resolution.
 *
 * Body (optional): { limit?: number; activity_ids?: number[] }
 *   - limit: max activities to process (default 50, max 200)
 *   - activity_ids: specific IDs to re-sync (overrides limit)
 *
 * Response: { ok, synced, failed, skipped, errors: string[] }
 */
export async function POST(request: NextRequest) {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Parse optional body
  let limit = 50;
  let specificIds: number[] | null = null;
  try {
    const body = (await request.json().catch(() => null)) as
      | { limit?: unknown; activity_ids?: unknown }
      | null;
    if (body) {
      if (typeof body.limit === "number" && body.limit > 0) {
        limit = Math.min(body.limit, 200);
      }
      if (Array.isArray(body.activity_ids)) {
        specificIds = body.activity_ids
          .map((v) => (typeof v === "number" ? v : Number(v)))
          .filter((n) => Number.isFinite(n));
      }
    }
  } catch {
    // ignore parse errors
  }

  // Fetch activity IDs to process — cycling activities with power data
  let query = supabase
    .from("strava_activities")
    .select("id")
    .eq("athlete_id", athlete.id)
    .in("sport_type", ["Ride", "VirtualRide", "GravelRide", "EBikeRide", "MountainBikeRide"])
    .not("average_watts", "is", null)
    .order("start_date_local", { ascending: false });

  if (specificIds && specificIds.length > 0) {
    query = query.in("id", specificIds);
  } else {
    query = query.limit(limit);
  }

  const { data: rows, error: listErr } = await query;
  if (listErr) {
    console.error("[strava.resync-streams] list", listErr);
    return NextResponse.json(
      { ok: false, error: listErr.message },
      { status: 500 },
    );
  }

  const targets = (rows ?? []).map((r) => r.id as number);

  let synced = 0;
  let failed = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const id of targets) {
    try {
      const result = await fetchAndStoreActivityDetail(id);
      if (result.ok) {
        synced++;
      } else {
        failed++;
        errors.push(`${id}: ${result.error ?? "unknown error"}`);
      }
    } catch (e) {
      failed++;
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`${id}: ${msg}`);
      // If Strava rate-limits us (429), stop early to avoid hammering the API
      if (msg.includes("429") || msg.toLowerCase().includes("rate limit")) {
        skipped = targets.length - synced - failed;
        break;
      }
    }
  }

  if (synced > 0) {
    revalidateTag(stravaAthleteTag(athlete.id), "max");
  }

  return NextResponse.json({
    ok: true,
    synced,
    failed,
    skipped,
    total: targets.length,
    errors: errors.slice(0, 20), // cap error list
  });
}
