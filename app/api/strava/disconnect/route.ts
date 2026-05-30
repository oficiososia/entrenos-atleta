import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("strava_disconnect");
  if (error) {
    console.error("[strava.disconnect]", error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.redirect(new URL("/strava", request.url));
}
