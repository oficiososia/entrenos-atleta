"use client";

import { cn } from "@/lib/utils";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

import { Button } from "@/components/ui/button";
import {
  usePushOptIn,
  type PushOptInStatus as Status,
} from "@/components/notifications/use-push-opt-in";

/**
 * Opt-in de avisos push de `/ajustes` ("Activar avisos"): los de entrenos y los
 * mensajes de tu entrenador.
 *
 * Solo PINTA: la máquina de estados (soporte, permiso, alta, baja) es
 * `use-push-opt-in.ts`, la misma que usa la franja de la pestaña Coach.
 *
 * El componente es autónomo (renderiza su propia tarjeta, de vidrio desde
 * Amanecer, 2-nov-2026): se puede soltar en cualquier página.
 */

export function NotificationOptIn({ className }: { className?: string } = {}) {
  const { status, detail, activar, desactivar } = usePushOptIn();

  // Sin servidor de avisos configurado (sin la clave VAPID) no hay nada que el
  // atleta pueda hacer: un botón apagado con «Aún no están disponibles» solo
  // confundía (QA 9-nov, M-01; plan de intuitividad, P7). La tarjeta no sale.
  if (status === "unconfigured") return null;

  return (
    <section aria-labelledby="avisos-push" className={cn("vidrio flex flex-col gap-3 p-4 sm:p-5", className)}>
      {/* Con su campana de 20, como las filas de Ajustes (pulido 9-nov,
          C-08): sin ella el título iba suelto y rompía la columna de iconos. */}
      <h3 id="avisos-push" className="flex items-center gap-3 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">
        <Icon name="avisos" className="size-5 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
        Avisos de entrenos y mensajes
      </h3>
      <div aria-live="polite" aria-busy={status === "busy" || status === "checking"}>
        <ActionArea
          status={status}
          detail={detail}
          onActivate={activar}
          onDeactivate={desactivar}
        />
      </div>
    </section>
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
