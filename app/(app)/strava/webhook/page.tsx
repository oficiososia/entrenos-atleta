import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Info,
  TriangleAlert,
  Webhook,
  XCircle,
} from "lucide-react";

import { requireUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
  activado: "Webhook activado. A partir de ahora las actividades se sincronizan solas.",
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
  // El webhook ya no usa service role: escribe con la clave anon a través de
  // las RPCs `strava_webhook_*`, que se autorizan con este secreto.
  const hasDbSecret = !!process.env.STRAVA_WEBHOOK_DB_SECRET;
  const hasVerifyToken = !!process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link
        href="/strava"
        className="mb-4 inline-flex items-center gap-1 text-sm text-[color:var(--color-fg-muted)] transition-colors duration-150 hover:text-[color:var(--color-fg)]"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a Strava
      </Link>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight text-[color:var(--color-fg)]">
        Webhook de Strava
      </h1>
      <p className="mb-6 text-sm text-[color:var(--color-fg-muted)]">
        Activa el webhook para que las actividades nuevas o editadas en Strava
        se sincronicen al instante — sin pulsar &laquo;Sincronizar&raquo;.
      </p>

      {params.ok && MESSAGES[params.ok] && (
        <Alert tone="success">{MESSAGES[params.ok]}</Alert>
      )}
      {params.info && MESSAGES[params.info] && (
        <Alert tone="info">{MESSAGES[params.info]}</Alert>
      )}
      {params.error && <Alert tone="danger">Error: {params.error}</Alert>}
      {error && <Alert tone="warning">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <span
              className={
                current
                  ? "flex size-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-subtle)]"
              }
            >
              <Webhook className="size-5" aria-hidden />
            </span>
            <span>{current ? "Webhook activo" : "Sin webhook activo"}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {current ? (
            <>
              <dl className="space-y-1 text-sm text-[color:var(--color-fg-muted)]">
                <div>
                  <dt className="inline font-medium text-[color:var(--color-fg)]">
                    ID suscripción:
                  </dt>{" "}
                  <dd className="inline tabular-nums">{current.id}</dd>
                </div>
                <div>
                  <dt className="inline font-medium text-[color:var(--color-fg)]">
                    Callback:
                  </dt>{" "}
                  <dd className="inline break-all text-xs">
                    {current.callback_url}
                  </dd>
                </div>
                {current.created_at && (
                  <div>
                    <dt className="inline font-medium text-[color:var(--color-fg)]">
                      Creado:
                    </dt>{" "}
                    <dd className="inline">
                      {new Date(current.created_at).toLocaleString("es-ES")}
                    </dd>
                  </div>
                )}
              </dl>
              <form
                action="/api/strava/webhook/admin"
                method="POST"
                className="mt-4"
              >
                <input type="hidden" name="action" value="delete" />
                <Button type="submit" variant="danger" size="md" formAware>
                  Desactivar webhook
                </Button>
              </form>
            </>
          ) : (
            <>
              <p className="mb-4 text-sm text-[color:var(--color-fg-muted)]">
                Strava nos llamará al callback abajo para verificar que somos
                los dueños. Si todo va bien, a partir de ese momento las
                actividades de todos los atletas conectados llegan solas.
              </p>
              <form action="/api/strava/webhook/admin" method="POST">
                <Button
                  type="submit"
                  variant="brand"
                  size="md"
                  formAware
                  disabled={!hasDbSecret || !hasVerifyToken}
                >
                  Activar webhook
                </Button>
              </form>
              {!hasDbSecret && (
                <EnvWarning>
                  Falta <code>STRAVA_WEBHOOK_DB_SECRET</code> en Vercel — es lo
                  que autoriza al webhook a escribir en la BD sin sesión de
                  usuario. Tiene que coincidir con el secreto sembrado en la BD
                  (<code>private.set_webhook_secret</code>).
                </EnvWarning>
              )}
              {!hasVerifyToken && (
                <EnvWarning>
                  Falta <code>STRAVA_WEBHOOK_VERIFY_TOKEN</code> en Vercel —
                  cadena aleatoria que tú eliges; Strava la usa para verificar
                  que la suscripción es tuya.
                </EnvWarning>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <details className="mt-4 rounded-md border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)] p-3">
        <summary className="cursor-pointer select-none text-xs font-medium text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]">
          Detalle técnico
        </summary>
        <div className="mt-2 space-y-2 text-xs text-[color:var(--color-fg-muted)]">
          <p>
            <strong className="text-[color:var(--color-fg)]">Callback URL:</strong>{" "}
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

type AlertTone = "success" | "info" | "warning" | "danger";

const ALERT_STYLE: Record<
  AlertTone,
  { wrapper: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    wrapper:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  info: {
    wrapper:
      "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)]",
    Icon: Info,
  },
  warning: {
    wrapper:
      "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-400",
    Icon: TriangleAlert,
  },
  danger: {
    wrapper:
      "border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 text-[color:var(--color-danger)]",
    Icon: XCircle,
  },
};

function Alert({
  tone,
  children,
}: {
  tone: AlertTone;
  children: React.ReactNode;
}) {
  const { wrapper, Icon } = ALERT_STYLE[tone];
  return (
    <div
      role="status"
      className={`mb-4 flex items-start gap-2 rounded-md border px-4 py-3 text-sm ${wrapper}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

function EnvWarning({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-400">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  );
}
