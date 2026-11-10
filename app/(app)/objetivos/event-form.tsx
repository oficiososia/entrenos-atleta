"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { casillaClassName } from "@/components/ui/casilla";
import { etiquetaClassName, inputClassName } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { GoalEvent, GoalPriority, GoalSport } from "@/lib/athlete/goal-events";
import { OPCIONES_DEPORTE, distanciasDe, type GoalDistance } from "@/lib/athlete/goal-distances";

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
 * Las tres prioridades. Al elegirla, la casilla se marca en Noche/Papel como
 * cualquier otra selección (`components/ui/casilla.tsx`): la letra no es un
 * estado, así que no lleva rojo, ámbar ni azul.
 */
const PRIORITY_OPTIONS: Array<{ value: GoalPriority; label: string; hint: string }> = [
  { value: "A", label: "A", hint: "Carrera objetivo" },
  { value: "B", label: "B", hint: "Importante" },
  { value: "C", label: "C", hint: "Test / preparación" },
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

  const [fecha, setFecha] = useState(initial?.event_date ?? "");
  const [fechaConFoco, setFechaConFoco] = useState(false);
  const pistaFecha = fecha === "" && !fechaConFoco;

  // Una carrera nueva NO viene con la prioridad A puesta: es la «carrera
  // objetivo» y el motor planifica hacia ella; que la elija (QA 8-nov, N-13).
  const [priority, setPriority] = useState<GoalPriority | null>(
    initial?.priority ?? null,
  );
  // Mensajes propios en español (los nativos salían en inglés: «Please fill out this field»).
  const [faltan, setFaltan] = useState<{ nombre?: string; fecha?: string; prioridad?: string }>({});
  const hoyIso = new Date().toISOString().slice(0, 10);
  const fechaPasada = fecha !== "" && fecha < hoyIso;

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const datos = new FormData(e.currentTarget);
        const f: typeof faltan = {};
        if (!String(datos.get("name") ?? "").trim()) f.nombre = "Escribe el nombre de la carrera.";
        if (!String(datos.get("event_date") ?? "")) f.fecha = "Elige la fecha.";
        if (!datos.get("priority")) f.prioridad = "Elige la prioridad.";
        setFaltan(f);
        if (Object.keys(f).length > 0) e.preventDefault();
      }}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-1.5">
        <span className={etiquetaClassName}>
          Nombre
        </span>
        <input
          type="text"
          name="name"
          required
          maxLength={200}
          defaultValue={initial?.name ?? ""}
          placeholder="Ej. Maratón de Sevilla"
          className={inputClassName}
          aria-invalid={faltan.nombre ? true : undefined}
        />
        {faltan.nombre && <span role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{faltan.nombre}</span>}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className={etiquetaClassName}>
          Fecha
        </span>
        {/* Vacío, el campo de fecha del móvil es una caja en blanco: se le
            pone la pista encima mientras no tenga fecha ni foco. */}
        <span className="relative block">
          <input
            type="date"
            name="event_date"
            required
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            onFocus={() => setFechaConFoco(true)}
            onBlur={() => setFechaConFoco(false)}
            className={cn(inputClassName, pistaFecha && "text-transparent")}
          />
          {pistaFecha ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base text-[color:var(--color-fg-subtle)]"
            >
              dd/mm/aaaa
            </span>
          ) : null}
        </span>
        {faltan.fecha && <span role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{faltan.fecha}</span>}
        {fechaPasada && (
          <span className="text-[length:var(--fs-3)] text-[color:var(--color-fg-subtle)]">
            Esa fecha ya ha pasado: la carrera irá a «Pasadas».
          </span>
        )}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className={etiquetaClassName}>
          Deporte
        </span>
        <Select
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
        >
          <option value="">Sin especificar</option>
          {OPCIONES_DEPORTE.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </label>

      {/* La distancia decide la plantilla de zonas de cada fase del plan. Sin
          ella se siembra la genérica y el pico de un olímpico pierde el Z5,
          sin que nadie se entere. Por eso se pide, y se explica. */}
      <label className="flex flex-col gap-1.5">
        <span className={etiquetaClassName}>
          Distancia
        </span>
        <Select
          name="distance"
          value={distancia}
          onChange={(e) => setDistancia(e.target.value as GoalDistance | "")}
        >
          <option value="">Sin especificar</option>
          {distanciasDe(sport).map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </Select>
        <span className="text-[length:var(--fs-3)] text-[color:var(--color-fg-subtle)]">
          Decide el trabajo de cada fase del plan.
        </span>
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className={cn(etiquetaClassName, "mb-1.5")}>
          Prioridad
        </legend>
        <div className="flex flex-wrap gap-2">
          {PRIORITY_OPTIONS.map((opt) => {
            const selected = priority === opt.value;
            return (
              <label
                key={opt.value}
                className={cn(
                  casillaClassName(selected),
                  "relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[color:var(--color-focus)]",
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
                <span className="font-semibold">{opt.label}</span>
                <span className="font-normal">{opt.hint}</span>
              </label>
            );
          })}
        </div>
        {faltan.prioridad && <span role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">{faltan.prioridad}</span>}
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className={etiquetaClassName}>
          Notas
        </span>
        {/* El textarea comparte la base del campo; su alto lo decide `rows`. */}
        <textarea
          name="notes"
          rows={3}
          defaultValue={initial?.notes ?? ""}
          placeholder="Distancia objetivo, tiempo, observaciones…"
          className={cn(inputClassName, "h-auto py-2.5")}
        />
      </label>

      {state?.ok === false && (
        <p role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {state.error}
        </p>
      )}
      {state?.ok === true && mode === "edit" && (
        <p role="status" className="text-[length:var(--fs-4)] text-[color:var(--color-success-text)]">
          Cambios guardados.
        </p>
      )}

      {/* La pareja común (pulido 9-nov): el principal en la píldora `grande`
          y «Cancelar» en su `outline` al lado. En el móvil, una sobre otra con
          el principal arriba; a 320 «Guardar objetivo» partía en dos líneas. */}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        {onDone && (
          <Button
            type="button"
            variant="outline"
            size="grande"
            onClick={onDone}
            className="sm:w-auto"
          >
            Cancelar
          </Button>
        )}
        {/* Guardar es el gesto principal: en oro (Amanecer). */}
        <Button type="submit" variant="oro" size="grande" formAware className="sm:w-auto">
          {mode === "create" ? "Guardar objetivo" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
