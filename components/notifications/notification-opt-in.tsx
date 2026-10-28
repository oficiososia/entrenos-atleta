"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <CardHeader>
        <CardTitle>Avisos de entrenos</CardTitle>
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
  // Botón + una línea, sin caja tintada alrededor: el estado lo dice el botón
  // (activo, deshabilitado) y la línea de debajo, en gris o en el color del
  // estado cuando es un estado de verdad.
  const desactivar = (
    <Button variant="outline" size="md" onClick={onDeactivate}>
      Desactivar
    </Button>
  );
  const activar = (deshabilitado: boolean) => (
    <Button variant="brand" size="md" onClick={onActivate} disabled={deshabilitado}>
      <Icon name="avisos" className="size-4" aria-hidden />
      Activar avisos
    </Button>
  );

  switch (status) {
    case "checking":
      return (
        <Bloque linea="Comprobando…" tono="muted">
          {activar(true)}
        </Bloque>
      );
    case "unsupported":
      return (
        <Bloque linea="Este navegador no los admite. Instala la app." tono="muted">
          {activar(true)}
        </Bloque>
      );
    case "unconfigured":
      return (
        <Bloque linea="Aún no están disponibles." tono="muted">
          {activar(true)}
        </Bloque>
      );
    case "denied":
      return (
        <Bloque linea="Bloqueados en los permisos del navegador." tono="warning">
          {activar(true)}
        </Bloque>
      );
    case "idle":
      return <Bloque>{activar(false)}</Bloque>;
    case "busy":
      return (
        <Bloque>
          <Button variant="brand" size="md" loading disabled>
            Un momento…
          </Button>
        </Bloque>
      );
    case "active":
      return (
        <Bloque linea="Activados en este dispositivo." tono="success">
          {desactivar}
        </Bloque>
      );
    case "pending-server":
      return (
        <Bloque linea={detail ?? "Se activarán en cuanto el servidor esté listo."} tono="warning">
          {desactivar}
        </Bloque>
      );
    case "error":
      return (
        <Bloque linea={detail ?? "No se pudieron activar."} tono="danger">
          <Button variant="outline" size="md" onClick={onActivate}>
            Reintentar
          </Button>
        </Bloque>
      );
    default:
      return null;
  }
}

const TONO_LINEA = {
  muted: "text-[color:var(--color-fg-subtle)]",
  success: "text-[color:var(--color-success-text)]",
  warning: "text-[color:var(--color-warning-text)]",
  danger: "text-[color:var(--color-danger-text)]",
} as const;

function Bloque({
  children,
  linea,
  tono = "muted",
}: {
  children: ReactNode;
  linea?: string;
  tono?: keyof typeof TONO_LINEA;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      {children}
      {linea ? <p className={`text-[length:var(--fs-3)] ${TONO_LINEA[tono]}`}>{linea}</p> : null}
    </div>
  );
}
