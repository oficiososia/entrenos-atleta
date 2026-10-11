"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Info,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  detectPushSupport,
  getExistingPushSubscription,
  getNotificationPermission,
  PushError,
  requestNotificationPermission,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push/browser";
import {
  isVapidConfigured,
  serializePushSubscription,
} from "@/lib/push/subscription";
import {
  deletePushSubscription,
  savePushSubscription,
} from "@/lib/push/actions";

/**
 * Opt-in de avisos push ("Activar avisos de entrenos").
 *
 * Máquina de estados que degrada con honestidad — NUNCA revienta:
 *   - `checking`        comprobando soporte/permiso (SSR / primer render)
 *   - `unsupported`     el navegador no admite Web Push
 *   - `unconfigured`    falta NEXT_PUBLIC_VAPID_PUBLIC_KEY → "no disponible todavía"
 *   - `denied`          el usuario bloqueó las notificaciones
 *   - `idle`            se puede activar
 *   - `busy`            alta/baja en curso
 *   - `active`          suscrito y persistido en el servidor
 *   - `pending-server`  suscrito en el navegador, backend aún no aplicado
 *   - `error`           fallo recuperable (con botón de reintento)
 *
 * El componente es autónomo (renderiza su propia Card): se puede soltar en
 * cualquier página. La maquinaria de envío real es el paso diferido — ver
 * `docs/specs/app-atleta/m5-push/README.md`.
 */

type Status =
  | "checking"
  | "unsupported"
  | "unconfigured"
  | "denied"
  | "idle"
  | "busy"
  | "active"
  | "pending-server"
  | "error";

export function NotificationOptIn() {
  const [status, setStatus] = useState<Status>("checking");
  const [detail, setDetail] = useState<string | null>(null);

  // Estado inicial: soporte → configuración → permiso → suscripción existente.
  useEffect(() => {
    let cancelled = false;

    const resolveInitial = async () => {
      const support = detectPushSupport();
      if (!support.ok) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      if (!isVapidConfigured()) {
        if (!cancelled) setStatus("unconfigured");
        return;
      }
      if (getNotificationPermission() === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }
      try {
        const existing = await getExistingPushSubscription();
        if (!cancelled) setStatus(existing ? "active" : "idle");
      } catch {
        if (!cancelled) setStatus("idle");
      }
    };

    void resolveInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleActivate = useCallback(async () => {
    setStatus("busy");
    setDetail(null);
    try {
      const permission = await requestNotificationPermission();
      if (permission === "denied") {
        setStatus("denied");
        return;
      }
      if (permission !== "granted") {
        // "default" = el usuario cerró el diálogo sin decidir.
        setStatus("idle");
        return;
      }

      const subscription = await subscribeToPush();
      const payload = serializePushSubscription(subscription);
      if (!payload) {
        setStatus("error");
        setDetail("El navegador devolvió una suscripción incompleta.");
        return;
      }

      const result = await savePushSubscription(payload);
      if (result.ok) {
        setStatus("active");
        toast.success("Avisos de entrenos activados.");
        return;
      }

      if (result.reason === "not_configured") {
        // Alta hecha en el navegador, pero el backend aún no persiste. Es
        // honesto marcarlo como pendiente, no como éxito.
        setStatus("pending-server");
        setDetail(result.message);
        return;
      }

      // Otros fallos del servidor: deshaz el alta del navegador para no dejar
      // una suscripción huérfana que nadie podrá usar.
      // Limpieza best-effort: el atleta ya va a ver el error de arriba; si
      // además falla deshacer el alta, solo queda dejar rastro.
      await unsubscribeFromPush().catch((e) => {
        console.warn("[push] no se pudo deshacer el alta del navegador", e);
      });
      setStatus("error");
      setDetail(result.message);
    } catch (err) {
      if (err instanceof PushError) {
        setStatus(err.code === "not-configured" ? "unconfigured" : "error");
        setDetail(err.message);
        return;
      }
      setStatus("error");
      setDetail("No se pudieron activar los avisos.");
    }
  }, []);

  const handleDeactivate = useCallback(async () => {
    setStatus("busy");
    setDetail(null);
    try {
      const endpoint = await unsubscribeFromPush();
      if (endpoint) {
        // La baja que importa es la del navegador (ya hecha): sin ella no
        // llega ningún aviso. Si el servidor no borra la fila, se queda un
        // endpoint muerto en la tabla — se registra, no se le
        // cuenta al atleta como fallo.
        const r = await deletePushSubscription(endpoint).catch((e: unknown) => ({
          ok: false as const,
          message: e instanceof Error ? e.message : String(e),
        }));
        if (!r.ok) console.warn("[push] baja en el servidor", r.message);
      }
      setStatus("idle");
      toast.success("Avisos desactivados.");
    } catch {
      setStatus("error");
      setDetail("No se pudieron desactivar los avisos.");
    }
  }, []);

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Bell className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <CardTitle>Avisos de entrenos</CardTitle>
          {/* Rediseño por ancho: 87 caracteres en una sola línea a 834px de
              tablet, rozando la regla de los 90 sin llegar a romperla. Se
              acota igual que las otras dos tarjetas de `/ajustes` —60ch de
              `--layout-measure-desc`, en `sm:`— para que las tres descripciones
              de la pantalla se corten por el mismo sitio y ninguna dependa de
              cuántas palabras tenga hoy. */}
          <CardDescription className="sm:max-w-[var(--layout-measure-desc)]">
            Recibe un aviso en este dispositivo cuando tu entrenador te asigne o
            cambie un entreno.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        <div aria-live="polite" aria-busy={status === "busy" || status === "checking"}>
          <ActionArea
            status={status}
            detail={detail}
            onActivate={handleActivate}
            onDeactivate={handleDeactivate}
          />
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Área de acción — cambia según el estado                                    */
/* -------------------------------------------------------------------------- */

function ActionArea({
  status,
  detail,
  onActivate,
  onDeactivate,
}: {
  status: Status;
  detail: string | null;
  onActivate: () => void;
  onDeactivate: () => void;
}) {
  switch (status) {
    case "checking":
      return (
        <p className="flex items-center gap-2 text-sm text-[color:var(--color-fg-subtle)]">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Comprobando disponibilidad…
        </p>
      );

    case "unsupported":
      return (
        <Tone tone="muted" icon={<Info className="size-4" aria-hidden />}>
          Tu navegador no admite avisos push. Prueba a instalar la app en la
          pantalla de inicio o a abrirla en un navegador compatible.
        </Tone>
      );

    case "unconfigured":
      // Copy exigido por la tarea para el caso "no configurado".
      return (
        <div className="flex flex-col gap-3">
          <Tone tone="muted" icon={<Info className="size-4" aria-hidden />}>
            Avisos no disponibles todavía.
          </Tone>
          <div>
            <Button variant="brand" size="md" disabled>
              <Bell className="size-4" aria-hidden />
              Activar avisos de entrenos
            </Button>
          </div>
        </div>
      );

    case "denied":
      return (
        <Tone tone="warning" icon={<ShieldAlert className="size-4" aria-hidden />}>
          Has bloqueado los avisos para este sitio. Actívalos desde los permisos
          del navegador (o de la app) para volver a recibirlos.
        </Tone>
      );

    case "idle":
      return (
        <div>
          <Button variant="brand" size="md" onClick={onActivate}>
            <Bell className="size-4" aria-hidden />
            Activar avisos de entrenos
          </Button>
        </div>
      );

    case "busy":
      return (
        <div>
          <Button variant="brand" size="md" loading disabled>
            Un momento…
          </Button>
        </div>
      );

    case "active":
      return (
        <div className="flex flex-col gap-3">
          <Tone tone="success" icon={<BellRing className="size-4" aria-hidden />}>
            Avisos activados en este dispositivo.
          </Tone>
          <div>
            <Button variant="outline" size="md" onClick={onDeactivate}>
              <BellOff className="size-4" aria-hidden />
              Desactivar
            </Button>
          </div>
        </div>
      );

    case "pending-server":
      return (
        <div className="flex flex-col gap-3">
          <Tone tone="warning" icon={<CheckCircle2 className="size-4" aria-hidden />}>
            {detail ??
              "Permiso concedido. Los avisos se activarán en cuanto el servidor esté listo."}
          </Tone>
          <div>
            <Button variant="outline" size="md" onClick={onDeactivate}>
              <BellOff className="size-4" aria-hidden />
              Desactivar
            </Button>
          </div>
        </div>
      );

    case "error":
      return (
        <div className="flex flex-col gap-3">
          <Tone tone="danger" icon={<ShieldAlert className="size-4" aria-hidden />}>
            {detail ?? "No se pudieron activar los avisos."}
          </Tone>
          <div>
            <Button variant="outline" size="md" onClick={onActivate}>
              Reintentar
            </Button>
          </div>
        </div>
      );

    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Fila de mensaje con color de estado (mismo patrón que physiology-form)      */
/* -------------------------------------------------------------------------- */

const toneClasses = {
  muted:
    "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]",
  success:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warning:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  danger: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
} as const;

function Tone({
  tone,
  icon,
  children,
}: {
  tone: keyof typeof toneClasses;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${toneClasses[tone]}`}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span>{children}</span>
    </div>
  );
}
