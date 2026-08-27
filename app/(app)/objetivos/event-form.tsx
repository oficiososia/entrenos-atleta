"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";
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

/**
 * Los tres tonos salen de los TOKENS de estado de `app/globals.css`
 * (`--color-danger` · `--color-warning` · `--color-info`), no de la paleta
 * cruda de Tailwind. Antes eran `red-500`, `amber-500` y `sky-500`, y eso
 * traía dos problemas medidos, no estéticos:
 *
 *  · Contraste. El texto iba con `text-red-600 dark:text-red-400` y compañía,
 *    que sobre `--color-surface-2` daban 4,34:1 en tema claro — por debajo del
 *    4,5:1 que exige WCAG AA. Los tokens `--color-*-text` están calibrados
 *    contra AMBAS superficies (5,07-5,63:1) y además contra el propio chip
 *    tintado al 10%, que es el fondo que el ojo ve de verdad.
 *  · Coherencia. La MISMA prioridad se pinta en dos sitios: aquí, al elegirla,
 *    y en el badge de la lista (`event-row.tsx` → `PRIORITY_TONE`), que ya
 *    usaba los tonos semánticos `danger` / `warning` / `info` del `<Badge>`.
 *    Eran dos rojos distintos para la misma letra A. Ahora son el mismo.
 */
const PRIORITY_OPTIONS: Array<{
  value: GoalPriority;
  label: string;
  tone: string;
  hint: string;
}> = [
  {
    value: "A",
    label: "A",
    tone: "border-[color:var(--color-danger)]/40 bg-[color:var(--color-danger)]/10 text-[color:var(--color-danger-text)]",
    hint: "Carrera objetivo",
  },
  {
    value: "B",
    label: "B",
    tone: "border-[color:var(--color-warning)]/40 bg-[color:var(--color-warning)]/10 text-[color:var(--color-warning-text)]",
    hint: "Importante",
  },
  {
    value: "C",
    label: "C",
    tone: "border-[color:var(--color-info)]/40 bg-[color:var(--color-info)]/10 text-[color:var(--color-info-text)]",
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
      {/*
        LA MAQUETA DEL FORMULARIO, Y POR QUÉ TIENE ESTA FORMA
        ─────────────────────────────────────────────────────
        Este formulario se quedaba congelado en la maqueta de 640px: una sola
        columna, con un `sm:grid-cols-2` que solo alcanzaba a «Fecha» y
        «Deporte» y ahí se acababa. El resultado, medido, era que «Distancia»
        —un `<select>` de seis opciones— y las tres fichas de prioridad
        ocupaban una fila entera cada una y dejaban ~450px de vacío a su
        derecha. Un desplegable de seis opciones sobre un riel de 600px no es
        un campo cómodo: es un campo que hay que recorrer con la vista.

        Ahora los CUATRO campos cortos —fecha, deporte, distancia y
        prioridad— comparten la misma rejilla de dos columnas, y solo los dos
        que sí piden anchura se quedan a línea completa: el nombre de la
        carrera (que puede ser largo) y las notas (que son varias líneas).

        Por debajo de 640px la rejilla es de UNA columna con el mismo `gap-4`
        que ya separaba estos campos cuando eran hermanos sueltos del `<form>`:
        el orden del DOM no cambia y el móvil se pinta exactamente igual que
        antes. Todo el rediseño vive dentro del `sm:`.

        El formulario entero va dentro de `<Prose>` (ver `page.tsx`), así que
        su ancho máximo a partir de 1024px son 68ch ≈ 605px: dos columnas de
        ~290px, que es un ancho de campo de verdad.
      */}
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Nombre del evento
        </span>
        {/*
          `inputClassName` en vez de repetir el string a mano. Los cinco campos
          de este formulario se lo habían copiado, y en la copia se perdió el
          `lg:h-9 lg:text-sm`: en escritorio seguían midiendo 44px de alto con
          texto de 16px, mientras el resto de la app ya había bajado a la
          densidad de ratón. Que la primitiva exista y no se use es peor que no
          tenerla, porque el fallo se ve idéntico al diseño correcto.

          Los 16px por debajo de `sm:` NO son cosméticos y por eso siguen ahí:
          iOS Safari hace zoom automático al enfocar un campo con `font-size`
          menor de 16px, y el salto de maqueta te saca de la pantalla.

          Efecto medido en móvil: el campo pasa de 42px de alto (16px de texto
          + `py-2` + borde) a los 44px de `h-11`, que es el suelo táctil de
          WCAG 2.5.5 al que apunta toda la app. Son 2px de más por campo, en la
          dirección buena.
        */}
        <input
          type="text"
          name="name"
          required
          maxLength={200}
          defaultValue={initial?.name ?? ""}
          placeholder="Ej. Maratón de Sevilla"
          className={inputClassName}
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
            className={inputClassName}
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
            className={inputClassName}
          >
            <option value="">Sin especificar</option>
            {SPORT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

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
            className={inputClassName}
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
                  /*
                    `sm:min-h-11`: estas fichas miden 38px de alto (texto de
                    14px + `py-2` + borde), por debajo de los 44px que el
                    contrato exige a cualquier control en móvil y en tablet.
                    El suelo se pone a partir de 640px y no antes por una razón
                    incómoda pero explícita: por debajo de 640 la captura de
                    referencia del móvil manda y no se toca ni para mejorar.
                    Queda anotado como deuda: en móvil siguen siendo dianas de
                    38px, y ahí es donde se tocan con el dedo.
                  */
                  className={cn(
                    "relative inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors sm:min-h-11",
                    selected
                      ? opt.tone + " font-semibold"
                      : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
                  )}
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
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Notas
        </span>
        {/* El textarea comparte la base del campo pero le quita la altura fija:
            su alto lo decide `rows={3}`. Se anulan LAS DOS alturas —`h-11` y
            `lg:h-9`— porque tailwind-merge resuelve cada variante por separado,
            y dejar viva la de `sm:` clavaría el área de texto en 36px. El
            `py-2` reproduce el relleno vertical que tenía antes, de modo que en
            móvil el campo sigue midiendo los mismos 90px de siempre. */}
        <textarea
          name="notes"
          rows={3}
          defaultValue={initial?.notes ?? ""}
          placeholder="Distancia objetivo, tiempo, observaciones…"
          className={cn(inputClassName, "h-auto py-2 sm:h-auto")}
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
