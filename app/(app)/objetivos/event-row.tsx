"use client";

import { useState, useTransition } from "react";
import { ExternalLink, Pencil, Trash2, Users } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { AlertDialog } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { ETIQUETA_DEPORTE, etiquetaDistancia } from "@/lib/athlete/goal-distances";

import { deleteGoalEvent } from "./actions";
import { EventForm } from "./event-form";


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
      // `sm:col-span-2`: el editor en línea ocupa DOS casillas de la baraja.
      // Dentro de una sola columna (363px a 1440px de ventana) el formulario
      // tendría que meter «Fecha» y «Deporte» en ~160px cada uno, y un campo
      // de fecha ahí dentro se lee a duras penas. Con dos columnas dispone de
      // 750px a 1440, 720px a 1024 y 592px en tablet — el mismo ancho que
      // tenía la pantalla entera antes del rediseño. Va en `sm:` y no suelto
      // porque a menos de 640px la rejilla tiene UNA columna explícita y un
      // «span 2» le inventaría una segunda columna implícita, desbordando la
      // pantalla. Es colocación de una casilla, no una rejilla propia.
      <li className="min-w-0 rounded-lg border border-[color:var(--color-brand)]/40 bg-[color:var(--color-surface)] p-4 sm:col-span-2 sm:p-5">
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
            <Icon name="cerrar" className="size-4" aria-hidden />
          </Button>
        </div>
        <EventForm initial={event} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    /* Antes esta ficha se reordenaba a FILA en `sm:` (`sm:flex-row
       sm:items-center sm:justify-between`), y era una buena idea mientras la
       pantalla era una sola columna de 672px. Dentro de la baraja deja de
       serlo: la columna más ancha que llega a dar `<Deck>` son 480px, y una
       fila ahí dentro reparte ~176px a los dos botones y deja el nombre de la
       carrera en 130px, truncado. Apilada —que es exactamente como se ve HOY
       en el móvil, sin mover un píxel por debajo de 640— cabe entera en
       cualquiera de los tres escalones. `min-w-0` porque la ficha es ahora
       casilla de rejilla: sin él, `min-width: auto` deja que el nombre de una
       carrera sin espacios reviente su columna hacia fuera, y el recorte
       del <h3> no llega a activarse nunca. */
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 sm:p-5">
      <div className="flex min-w-0 flex-col gap-1">
        {/* El nombre, en DOS líneas junto a la prioridad (31-oct): en una,
            «Liga · Cto. España Duatlón SuperS…» se cortaba justo en lo que
            distingue una carrera de otra. `wrap-anywhere`, para los nombres
            sin espacios. La prioridad se queda arriba, a la altura de la
            primera línea (`mt-0.5`: 21 px de chip en 24 de línea). */}
        <div className="flex items-start gap-2">
          {/* La prioridad es una etiqueta, no un estado: sin rojo ni ámbar. */}
          <Badge tone="neutral" className="mt-0.5 shrink-0">{event.priority}</Badge>
          <h3 className="line-clamp-2 min-w-0 text-base font-semibold wrap-anywhere text-[color:var(--color-fg)]">
            {event.name}
          </h3>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-[color:var(--color-fg-muted)]">
          <span>{dateLabel}</span>
          <span className="text-xs text-[color:var(--color-fg-subtle)]">
            · {relative}
          </span>
          {event.sport && (
            <span className="text-xs text-[color:var(--color-fg-subtle)]">
              · {ETIQUETA_DEPORTE[event.sport]}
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
        {event.origen === "grupo" ? (
          // La carrera es de su GRUPO: la ve (cuenta para su plan) y no la
          // edita aquí, la gestiona su entrenador.
          <p className="flex items-center gap-1.5 text-xs text-[color:var(--color-fg-subtle)]">
            <Users className="size-3.5" aria-hidden />
            De tu grupo{event.grupo ? ` ${event.grupo}` : ""} · la gestiona tu entrenador
          </p>
        ) : null}
        {event.carrera &&
        (event.carrera.lugar || event.carrera.enlace || event.carrera.distancia_oficial || event.carrera.por_equipos) ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[color:var(--color-fg-subtle)]">
            {[
              event.carrera.lugar,
              event.carrera.distancia_oficial,
              event.carrera.por_equipos ? "por equipos" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            {event.carrera.enlace ? (
              <a
                href={event.carrera.enlace}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1 underline underline-offset-2"
              >
                <ExternalLink className="size-3" aria-hidden />
                Web de la carrera
              </a>
            ) : null}
          </p>
        ) : null}
        {event.notes && (
          <p className="whitespace-pre-wrap text-sm text-[color:var(--color-fg-muted)]">
            {event.notes}
          </p>
        )}
        {error && (
          // `--color-danger-text` y no `text-red-600 dark:text-red-400`: es la
          // tinta de peligro calibrada contra AMBAS superficies de la app
          // (5,54:1 sobre `--color-surface`, 5,07:1 sobre `--color-surface-2`),
          // mientras que el rojo crudo de Tailwind medía 4,34:1 sobre
          // surface-2 y fallaba AA en tema claro. El detalle está junto a la
          // definición del token, en `app/globals.css`.
          <p className="text-xs text-[color:var(--color-danger-text)]">{error}</p>
        )}
      </div>

      {event.origen === "propia" ? (
      // «Eliminar» ya no es un botón a la vista junto a «Editar» (fase 6,
      // 31-oct): va en el menú «⋯», a un toque más, y la confirmación de
      // después no cambia.
      <div className="flex shrink-0 items-center gap-2 self-end">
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
        <MenuDeAcciones
          disabled={isPending}
          acciones={[
            {
              etiqueta: "Eliminar",
              icono: <Trash2 className="size-4" aria-hidden />,
              peligro: true,
              alElegir: () => setConfirmingDelete(true),
            },
          ]}
        />
      </div>
      ) : null}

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
