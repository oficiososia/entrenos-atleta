import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { destinoVueltaStrava } from "@/lib/integraciones/pasos";

export async function POST(request: NextRequest) {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("strava_disconnect");
  if (error) {
    console.error("[strava.disconnect]", error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  // 303: tras un POST, el navegador vuelve con GET. `?volver=integraciones`
  // lo usa la fila de Strava del asistente.
  const destino = destinoVueltaStrava(request.nextUrl.searchParams.get("volver"));
  return NextResponse.redirect(new URL(destino, request.url), 303);
}
