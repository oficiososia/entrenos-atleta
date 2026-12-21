"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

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
 * La MÁQUINA DE ESTADOS de los avisos push del dispositivo: la única que hay.
 * La usan los dos sitios donde se pueden activar —la tarjeta de `/ajustes`
 * (`notification-opt-in.tsx`) y la franja de la pestaña Coach
 * (`components/coach-chat/avisos-del-chat.tsx`)— y lo único que cambia entre
 * ellos es cómo se pinta. Degrada con honestidad, NUNCA revienta:
 *
 *   - `checking`        comprobando soporte/permiso (SSR / primer render)
 *   - `unsupported`     el navegador no admite Web Push (en iPhone, hasta que
 *                       la app se instala en la pantalla de inicio)
 *   - `unconfigured`    falta NEXT_PUBLIC_VAPID_PUBLIC_KEY → «no disponible»
 *   - `denied`          el usuario bloqueó las notificaciones
 *   - `idle`            se puede activar
 *   - `busy`            alta/baja en curso
 *   - `active`          suscrito y persistido en el servidor
 *   - `pending-server`  suscrito en el navegador, backend aún no aplicado
 *   - `error`           fallo recuperable (con botón de reintento)
 *
 * La maquinaria de envío está en el repo del entrenador — ver
 * `docs/specs/app-atleta/m5-push/README.md`.
 */

export type PushOptInStatus =
  | "checking"
  | "unsupported"
  | "unconfigured"
  | "denied"
  | "idle"
  | "busy"
  | "active"
  | "pending-server"
  | "error";

export function usePushOptIn() {
  const [status, setStatus] = useState<PushOptInStatus>("checking");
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

  const activar = useCallback(async () => {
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
        toast.success("Avisos activados", { description: "Te llegarán a este dispositivo." });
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

  const desactivar = useCallback(async () => {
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
      toast.success("Avisos desactivados", { description: "Ya no te llegarán a este dispositivo." });
    } catch {
      setStatus("error");
      setDetail("No se pudieron desactivar los avisos.");
    }
  }, []);

  return { status, detail, activar, desactivar };
}
