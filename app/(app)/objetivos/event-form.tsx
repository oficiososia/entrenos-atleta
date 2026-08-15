"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { GoalEvent, GoalPriority, GoalSport } from "@/lib/athlete/goal-events";
import { distanciasDe, type GoalDistance } from "@/lib/athlete/goal-distances";

import {
  createGoalEvent,
  updateGoalEvent,
  type GoalEventActionResult,
} from "./actions";

interface EventFormProps {
  /** Si presente → modo edición. Si null → modo creación. */
  initial?: GoalEvent | null;
  /** Callback opcional para cerrar un editor inline tras guardar OK. */
  onDone?: () => void;
}

const PRIORITY_OPTIONS: Array<{
  value: GoalPriority;
  label: string;
  tone: string;
  hint: string;
}> = [
  {
    value: "A",
    label: "A",
    tone: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400",
    hint: "Carrera objetivo",
  },
  {
    value: "B",
    label: "B",
    tone: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    hint: "Importante",
  },
  {
    value: "C",
    label: "C",
    tone: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400",
    hint: "Test / preparación",
  },
];

const SPORT_OPTIONS: Array<{ value: GoalSport; label: string }> = [
  { value: "triathlon", label: "Triatlón" },
  { value: "run", label: "Carrera a pie" },
  { value: "bike", label: "Ciclismo" },
  { value: "swim", label: "Natación" },
  { value: "duathlon", label: "Duatlón" },
  { value: "other", label: "Otro" },
];

export function EventForm({ initial, onDone }: EventFormProps) {
  const mode: "create" | "edit" = initial ? "edit" : "create";

  // Controlados porque la lista de distancias depende del deporte elegido.
  const [sport, setSport] = useState<GoalSport | "">(initial?.sport ?? "");
  const [distancia, setDistancia] = useState<GoalDistance | "">(initial?.distance ?? "");

  // useActionState con la action concreta del modo. El parámetro `_prev`
  // es ignorado porque cada submit es independiente (no acumulamos estado).
  const action = async (
    _prev: GoalEventActionResult | null,
    formData: FormData,
  ): Promise<GoalEventActionResult> => {
    const result = initial
      ? await updateGoalEvent(initial.id, formData)
      : await createGoalEvent(formData);
    if (result.ok && onDone) onDone();
    return result;
  };

  const [state, formAction] = useActionState<GoalEventActionResult | null, FormData>(
    action,
    null,
  );

  const [priority, setPriority] = useState<GoalPriority>(
    initial?.priority ?? "A",
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Nombre del evento
        </span>
        <input
          type="text"
          name="name"
          required
          maxLength={200}
          defaultValue={initial?.name ?? ""}
          placeholder="Ej. Maratón de Sevilla"
          className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-base text-[color:var(--color-fg)] outline-none placeholder:text-[color:var(--color-fg-subtle)] focus:border-[color:var(--color-brand)]"
        />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            Fecha
          </span>
          <input
            type="date"
            name="event_date"
            required
            defaultValue={initial?.event_date ?? ""}
            className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-base text-[color:var(--color-fg)] outline-none focus:border-[color:var(--color-brand)]"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            Deporte
          </span>
          <select
            name="sport"
            value={sport}
            onChange={(e) => {
              const nuevo = e.target.value as GoalSport | "";
              setSport(nuevo);
              // Cambiar de deporte puede dejar la distancia sin sentido —un
              // maratón en un triatlón—, así que se limpia en vez de mandar
              // una combinación que el motor no sabe leer.
              if (distancia && !distanciasDe(nuevo).some((d) => d.value === distancia)) {
                setDistancia("");
              }
            }}
            className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-base text-[color:var(--color-fg)] outline-none focus:border-[color:var(--color-brand)]"
          >
            <option value="">Sin especificar</option>
            {SPORT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* La distancia decide la plantilla de zonas de cada fase del plan. Sin
          ella se siembra la genérica y el pico de un olímpico pierde el Z5,
          sin que nadie se entere. Por eso se pide, y se explica. */}
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Distancia
        </span>
        <select
          name="distance"
          value={distancia}
          onChange={(e) => setDistancia(e.target.value as GoalDistance | "")}
          className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-base text-[color:var(--color-fg)] outline-none focus:border-[color:var(--color-brand)]"
        >
          <option value="">Sin especificar</option>
          {distanciasDe(sport).map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
        <span className="text-xs text-[color:var(--color-fg-subtle)]">
          De aquí sale el tipo de trabajo que llevará tu plan según se acerque la fecha.
        </span>
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Prioridad
        </legend>
        <div className="flex flex-wrap gap-2">
          {PRIORITY_OPTIONS.map((opt) => {
            const selected = priority === opt.value;
            return (
              <label
                key={opt.value}
                className={`relative inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${
                  selected
                    ? opt.tone + " font-semibold"
                    : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]"
                }`}
              >
                <input
                  type="radio"
                  name="priority"
                  value={opt.value}
                  checked={selected}
                  onChange={() => setPriority(opt.value)}
                  className="sr-only"
                />
                <span className="font-mono">{opt.label}</span>
                <span className="text-xs opacity-80">{opt.hint}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Notas
        </span>
        <textarea
          name="notes"
          rows={3}
          defaultValue={initial?.notes ?? ""}
          placeholder="Distancia objetivo, tiempo, observaciones…"
          className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-base text-[color:var(--color-fg)] outline-none placeholder:text-[color:var(--color-fg-subtle)] focus:border-[color:var(--color-brand)]"
        />
      </label>

      {state?.ok === false && (
        <div className="flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
          <AlertCircle className="size-4" aria-hidden />
          {state.error}
        </div>
      )}
      {state?.ok === true && mode === "edit" && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4" aria-hidden />
          Cambios guardados.
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        {onDone && (
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onDone}
          >
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="brand" size="md" formAware>
          <Save className="size-4" aria-hidden />
          {mode === "create" ? "Crear evento" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
