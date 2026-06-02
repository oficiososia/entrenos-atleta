import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";

/**
 * Recalcula TSS/IF de todas las actividades del atleta actual.
 * Útil cuando se acaban de actualizar los umbrales fisiológicos.
 */
export async function POST(request: NextRequest) {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const result = await backfillTssForAthlete(supabase, athlete.id, {
    forceAll: true,
  });

  revalidateTag(stravaAthleteTag(athlete.id), "max");

  const wantsJson = request.headers.get("accept")?.includes("application/json");
  if (wantsJson) {
    return NextResponse.json({ ok: true, ...result });
  }
  return NextResponse.redirect(
    new URL(`/strava?tss=${result.updated}`, request.url),
  );
}
