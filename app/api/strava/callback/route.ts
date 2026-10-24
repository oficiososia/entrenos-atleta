import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import { exchangeCode } from "@/lib/strava/oauth";
import { requireUser } from "@/lib/auth";
import { destinoVueltaStrava } from "@/lib/integraciones/pasos";
import { STRAVA_VUELTA_COOKIE } from "@/app/api/strava/authorize/route";

const STATE_COOKIE = "strava_oauth_state";

export async function GET(request: NextRequest) {
  // El callback exige que el atleta siga logueado para guardar la conexion en su nombre.
  await requireUser();

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const cookieStore = await cookies();
  // `/strava` o `/integraciones`, según desde dónde se pulsó «Conectar».
  const vuelta =
    cookieStore.get(STRAVA_VUELTA_COOKIE)?.value === "/integraciones"
      ? destinoVueltaStrava("integraciones")
      : destinoVueltaStrava(null);
  cookieStore.delete(STRAVA_VUELTA_COOKIE);

  if (error) {
    return NextResponse.redirect(new URL(`${vuelta}?error=${error}`, url.origin));
  }
  if (!code || !state) {
    return NextResponse.redirect(
      new URL(`${vuelta}?error=missing_params`, url.origin),
    );
  }

  const expectedState = cookieStore.get(STATE_COOKIE)?.value;
  cookieStore.delete(STATE_COOKIE);

  if (!expectedState || expectedState !== state) {
    return NextResponse.redirect(
      new URL(`${vuelta}?error=bad_state`, url.origin),
    );
  }

  let token;
  try {
    token = await exchangeCode(code);
  } catch (e) {
    console.error("[strava.callback] exchange:", e);
    return NextResponse.redirect(
      new URL(`${vuelta}?error=exchange_failed`, url.origin),
    );
  }

  const supabase = await createClient();
  const { error: rpcErr } = await supabase.rpc("strava_save_connection", {
    p_strava_athlete_id: token.athlete?.id ?? 0,
    p_access_token: token.access_token,
    p_refresh_token: token.refresh_token,
    p_expires_at: new Date(token.expires_at * 1000).toISOString(),
    p_scope: "read,activity:read_all",
  });

  if (rpcErr) {
    console.error("[strava.callback] save:", rpcErr);
    return NextResponse.redirect(
      new URL(`${vuelta}?error=save_failed`, url.origin),
    );
  }

  return NextResponse.redirect(new URL(`${vuelta}?connected=1`, url.origin));
}
