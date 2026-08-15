"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2, X } from "lucide-react";

import { AlertDialog } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { etiquetaDistancia } from "@/lib/athlete/goal-distances";

import { deleteGoalEvent } from "./actions";
import { EventForm } from "./event-form";

const PRIORITY_TONE: Record<GoalEvent["priority"], "danger" | "warning" | "info"> = {
  A: "danger",
  B: "warning",
  C: "info",
};

const SPORT_LABEL: Record<NonNullable<GoalEvent["sport"]>, string> = {
  triathlon: "Triatlón",
  run: "Carrera",
  bike: "Ciclismo",
  swim: "Natación",
  duathlon: "Duatlón",
  other: "Otro",
};

interface EventRowProps {
  event: GoalEvent;
  /** Distancia relativa precomputada (ej. "en 3 semanas", "Mañana"). */
  relative: string;
  /** Fecha legible formateada server-side. */
  dateLabel: string;
}

export function EventRow({ event, relative, dateLabel }: EventRowProps) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function confirmDelete() {
    setError(null);
    startTransition(async () => {
      const r = await deleteGoalEvent(event.id);
      if (!r.ok) setError(r.error);
    });
  }

  if (editing) {
    return (
      <li className="rounded-lg border border-[color:var(--color-brand)]/40 bg-[color:var(--color-surface)] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
            Editar evento
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditing(false)}
            aria-label="Cerrar edición"
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        <EventForm initial={event} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={PRIORITY_TONE[event.priority]}>{event.priority}</Badge>
          <h3 className="truncate text-base font-semibold text-[color:var(--color-fg)]">
            {event.name}
          </h3>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-[color:var(--color-fg-muted)]">
          <span className="tabular-nums">{dateLabel}</span>
          <span className="text-xs text-[color:var(--color-fg-subtle)]">
            · {relative}
          </span>
          {event.sport && (
            <span className="text-xs text-[color:var(--color-fg-subtle)]">
              · {SPORT_LABEL[event.sport]}
            </span>
          )}
          {event.distance ? (
            <span className="text-xs text-[color:var(--color-fg-subtle)]">
              · {etiquetaDistancia(event.distance)}
            </span>
          ) : (
            // Sin distancia, el plan se siembra con la plantilla de zonas
            // genérica. Se dice AQUÍ porque es el único sitio donde el atleta
            // puede arreglarlo, y hasta hoy la carencia era invisible.
            <span className="text-xs text-[color:var(--color-warning-text)]">
              · falta la distancia
            </span>
          )}
        </div>
        {event.notes && (
          <p className="whitespace-pre-wrap text-sm text-[color:var(--color-fg-muted)]">
            {event.notes}
          </p>
        )}
        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>

      <div className="flex shrink-0 gap-2 self-end sm:self-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setEditing(true)}
          disabled={isPending}
        >
          <Pencil className="size-3.5" aria-hidden />
          Editar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirmingDelete(true)}
          disabled={isPending}
          className="text-red-600 hover:bg-red-500/10 dark:text-red-400"
        >
          <Trash2 className="size-3.5" aria-hidden />
          Eliminar
        </Button>
      </div>

      <AlertDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={`Eliminar "${event.name}"`}
        description="Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        confirmTone="danger"
        onConfirm={confirmDelete}
      />
    </li>
  );
}
