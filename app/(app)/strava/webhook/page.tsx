import Link from "next/link";

import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const STRAVA_API = "https://www.strava.com/api/v3";

interface Subscription {
  id: number;
  callback_url: string;
  created_at?: string;
}

async function getCurrent(): Promise<{
  ok: boolean;
  subs: Subscription[];
  error?: string;
}> {
  const id = process.env.STRAVA_CLIENT_ID;
  const secret = process.env.STRAVA_CLIENT_SECRET;
  if (!id || !secret) {
    return {
      ok: false,
      subs: [],
      error: "Faltan STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET",
    };
  }
  try {
    const res = await fetch(
      `${STRAVA_API}/push_subscriptions?client_id=${id}&client_secret=${secret}`,
      { cache: "no-store" },
    );
    if (!res.ok) {
      return { ok: false, subs: [], error: `Strava ${res.status}` };
    }
    const subs = (await res.json()) as Subscription[];
    return { ok: true, subs };
  } catch (e) {
    return {
      ok: false,
      subs: [],
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

const MESSAGES: Record<string, string> = {
  activado: "✓ Webhook activado. A partir de ahora las actividades se sincronizan solas.",
  desactivado: "Webhook desactivado.",
  "ya-existe": "Ya había una suscripción activa.",
  "ya-borrado": "No había ninguna suscripción que borrar.",
};

export default async function WebhookAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; info?: string; error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const { subs, error } = await getCurrent();
  const current = subs[0] ?? null;
  const callbackUrl =
    (process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
      "http://localhost:3000") + "/api/strava/webhook";
  const hasServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hasVerifyToken = !!process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link
        href="/strava"
        className="mb-4 inline-block text-sm text-neutral-500 hover:underline"
      >
        ← Volver a Strava
      </Link>
      <h1 className="mb-2 text-2xl font-semibold">Webhook de Strava</h1>
      <p className="mb-6 text-sm text-neutral-700">
        Activa el webhook para que las actividades nuevas o editadas en Strava
        se sincronicen al instante — sin pulsar &laquo;Sincronizar&raquo;.
      </p>

      {params.ok && MESSAGES[params.ok] && (
        <div className="mb-4 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {MESSAGES[params.ok]}
        </div>
      )}
      {params.info && MESSAGES[params.info] && (
        <div className="mb-4 rounded-md bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          {MESSAGES[params.info]}
        </div>
      )}
      {params.error && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          Error: {params.error}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
        {current ? (
          <>
            <div className="mb-3 flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-emerald-500" />
              <strong className="text-neutral-900">Activo</strong>
            </div>
            <dl className="space-y-1 text-sm text-neutral-700">
              <div>
                <dt className="inline font-medium">ID suscripción:</dt>{" "}
                <dd className="inline tabular-nums">{current.id}</dd>
              </div>
              <div>
                <dt className="inline font-medium">Callback:</dt>{" "}
                <dd className="inline break-all text-xs">
                  {current.callback_url}
                </dd>
              </div>
              {current.created_at && (
                <div>
                  <dt className="inline font-medium">Creado:</dt>{" "}
                  <dd className="inline">
                    {new Date(current.created_at).toLocaleString("es-ES")}
                  </dd>
                </div>
              )}
            </dl>
            <form action="/api/strava/webhook/admin" method="POST" className="mt-4">
              <input type="hidden" name="action" value="delete" />
              <button
                type="submit"
                className="rounded-md border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
              >
                Desactivar webhook
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-neutral-300" />
              <strong className="text-neutral-900">Sin webhook activo</strong>
            </div>
            <p className="mb-3 text-sm text-neutral-600">
              Strava nos llamará al callback abajo para verificar que somos los
              dueños. Si todo va bien, a partir de ese momento las actividades
              de todos los atletas conectados llegan solas.
            </p>
            <form action="/api/strava/webhook/admin" method="POST">
              <button
                type="submit"
                disabled={!hasServiceRole || !hasVerifyToken}
                className="rounded-md bg-[#FC4C02] px-4 py-2 text-sm font-medium text-white hover:bg-[#e34602] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Activar webhook
              </button>
            </form>
            {!hasServiceRole && (
              <p className="mt-3 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
                ⚠️ Falta <code>SUPABASE_SERVICE_ROLE_KEY</code> en Vercel —
                el webhook necesita escribir en la BD sin sesión de usuario.
              </p>
            )}
            {!hasVerifyToken && (
              <p className="mt-3 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
                ⚠️ Falta <code>STRAVA_WEBHOOK_VERIFY_TOKEN</code> en Vercel —
                cadena aleatoria que tú eliges; Strava la usa para verificar
                que la suscripción es tuya.
              </p>
            )}
          </>
        )}
      </section>

      <details className="mt-4 rounded-md bg-neutral-50 p-3">
        <summary className="cursor-pointer select-none text-xs font-medium text-neutral-600 hover:underline">
          Detalle técnico
        </summary>
        <div className="mt-2 space-y-2 text-xs text-neutral-700">
          <p>
            <strong>Callback URL:</strong>{" "}
            <code className="break-all">{callbackUrl}</code>
          </p>
          <p>
            Una sola suscripción a nivel de app cubre a todos los atletas que
            conecten Strava (no hay que crear una por atleta).
          </p>
          <p>
            Eventos manejados: <code>activity.create</code>,{" "}
            <code>activity.update</code>, <code>activity.delete</code>, y{" "}
            <code>athlete.update</code> con{" "}
            <code>authorized=false</code> (desconexión).
          </p>
          <p>
            Cuando llega una actividad nueva, el handler trae el detalle
            completo + zones + streams + laps automáticamente.
          </p>
        </div>
      </details>
    </div>
  );
}
