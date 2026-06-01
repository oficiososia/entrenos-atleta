import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";

const STRAVA_API = "https://www.strava.com/api/v3";

interface Subscription {
  id: number;
  callback_url: string;
  created_at?: string;
}

function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    "http://localhost:3000"
  );
}

function creds(): { id: string; secret: string; verify: string } {
  const id = process.env.STRAVA_CLIENT_ID;
  const secret = process.env.STRAVA_CLIENT_SECRET;
  const verify = process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;
  if (!id || !secret) throw new Error("STRAVA_CLIENT_ID/SECRET no configurados");
  if (!verify) throw new Error("STRAVA_WEBHOOK_VERIFY_TOKEN no configurado");
  return { id, secret, verify };
}

async function listSubscriptions(): Promise<Subscription[]> {
  const { id, secret } = creds();
  const res = await fetch(
    `${STRAVA_API}/push_subscriptions?client_id=${id}&client_secret=${secret}`,
    { cache: "no-store" },
  );
  if (!res.ok) return [];
  return (await res.json()) as Subscription[];
}

/**
 * POST /api/strava/webhook/admin
 *   action=subscribe (default): crea suscripción si no existe.
 *   action=delete: elimina la suscripción existente.
 * Protegido por sesión de atleta (cualquier atleta logueado puede gestionarlo).
 */
export async function POST(request: NextRequest) {
  await requireUser();

  let action = "subscribe";
  try {
    const fd = await request.formData();
    const a = fd.get("action");
    if (typeof a === "string") action = a;
  } catch {
    // sin formData (ej. fetch sin body)
  }

  try {
    if (action === "delete") {
      const subs = await listSubscriptions();
      if (subs.length === 0) {
        return NextResponse.redirect(
          new URL("/strava/webhook?info=ya-borrado", request.url),
        );
      }
      const { id, secret } = creds();
      const params = new URLSearchParams({ client_id: id, client_secret: secret });
      const res = await fetch(
        `${STRAVA_API}/push_subscriptions/${subs[0].id}?${params}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const err = await res.text();
        return NextResponse.redirect(
          new URL(
            `/strava/webhook?error=${encodeURIComponent(err)}`,
            request.url,
          ),
        );
      }
      return NextResponse.redirect(
        new URL("/strava/webhook?ok=desactivado", request.url),
      );
    }

    // subscribe
    const existing = await listSubscriptions();
    if (existing.length > 0) {
      return NextResponse.redirect(
        new URL("/strava/webhook?info=ya-existe", request.url),
      );
    }
    const { id, secret, verify } = creds();
    const body = new URLSearchParams({
      client_id: id,
      client_secret: secret,
      callback_url: `${appUrl()}/api/strava/webhook`,
      verify_token: verify,
    });
    const res = await fetch(`${STRAVA_API}/push_subscriptions`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail =
        (json as { errors?: unknown; message?: string }).errors ??
        (json as { message?: string }).message ??
        (await res.text().catch(() => "")) ??
        "error desconocido";
      return NextResponse.redirect(
        new URL(
          `/strava/webhook?error=${encodeURIComponent(JSON.stringify(detail))}`,
          request.url,
        ),
      );
    }
    return NextResponse.redirect(
      new URL("/strava/webhook?ok=activado", request.url),
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.redirect(
      new URL(`/strava/webhook?error=${encodeURIComponent(msg)}`, request.url),
    );
  }
}

/**
 * GET /api/strava/webhook/admin
 * Devuelve la suscripción actual (JSON) — útil para debug rápido.
 */
export async function GET() {
  await requireUser();
  try {
    const subs = await listSubscriptions();
    return NextResponse.json({ ok: true, subscriptions: subs });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
