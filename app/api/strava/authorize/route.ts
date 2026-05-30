import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { requireUser } from "@/lib/auth";
import { buildAuthorizeUrl } from "@/lib/strava/oauth";

const STATE_COOKIE = "strava_oauth_state";

function randomState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET() {
  await requireUser(); // exige sesion del atleta

  const state = randomState();
  const cookieStore = await cookies();
  cookieStore.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 minutos para completar el flujo
  });

  return NextResponse.redirect(buildAuthorizeUrl(state));
}
