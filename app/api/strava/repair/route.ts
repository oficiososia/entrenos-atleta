import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";

/**
 * POST /api/strava/repair
 *
 * Re-runs the persistent pairing (auto_match_activity_to_assignment) over the
 * current athlete's strava_activities. Useful when the trigger ran before the
 * matching workout_assignment existed, or when assignments were moved.
 *
 * The SQL function is SECURITY DEFINER and never overwrites a pairing where
 * manual_pair=true, so this is safe to invoke broadly.
 *
 * Body (optional): { activity_ids?: number[] }
 *   - If omitted: repair every non-manual activity of the current athlete.
 *   - If provided: repair only those (still subject to RLS + manual_pair guard).
 *
 * Response: { repaired, failed, sample: [{ id, matched_assignment_id }] }
 */
export async function POST(request: NextRequest) {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  let activityIds: number[] | null = null;
  try {
    const body = (await request.json().catch(() => null)) as
      | { activity_ids?: unknown }
      | null;
    if (body && Array.isArray(body.activity_ids)) {
      activityIds = body.activity_ids
        .map((v) => (typeof v === "number" ? v : Number(v)))
        .filter((n) => Number.isFinite(n));
    }
  } catch {
    // ignore body parse errors – fall through to "repair all"
  }

  let query = supabase
    .from("strava_activities")
    .select("id")
    .eq("athlete_id", athlete.id)
    .eq("manual_pair", false);
  if (activityIds && activityIds.length > 0) {
    query = query.in("id", activityIds);
  }
  const { data: rows, error: listErr } = await query;
  if (listErr) {
    console.error("[strava.repair] list", listErr);
    return NextResponse.json(
      { ok: false, error: listErr.message },
      { status: 500 },
    );
  }

  const targets = (rows ?? []).map((r) => r.id as number);
  let repaired = 0;
  let failed = 0;
  const sample: Array<{ id: number; matched_assignment_id: string | null }> = [];

  for (const id of targets) {
    const { error: rpcErr } = await supabase.rpc(
      "auto_match_activity_to_assignment",
      { p_activity_id: id },
    );
    if (rpcErr) {
      failed++;
      console.warn("[strava.repair] rpc", id, rpcErr.message);
      continue;
    }
    repaired++;
    if (sample.length < 5) {
      // Solo alimenta la muestra de diagnóstico de la respuesta: si falla, se
      // registra y la reparación sigue contando como hecha.
      const { data: row, error: sampleErr } = await supabase
        .from("strava_activities")
        .select("id, matched_assignment_id")
        .eq("id", id)
        .maybeSingle();
      if (sampleErr) console.warn("[strava.repair] muestra", id, sampleErr.message);
      if (row) {
        sample.push({
          id: row.id as number,
          matched_assignment_id:
            (row.matched_assignment_id as string | null) ?? null,
        });
      }
    }
  }

  if (repaired > 0) {
    revalidateTag(stravaAthleteTag(athlete.id), "max");
  }
  return NextResponse.json({ ok: true, repaired, failed, sample });
}
