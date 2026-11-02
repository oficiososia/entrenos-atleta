"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ExternalLink, Pencil, Trash2, Users } from "lucide-react";

import { AlertDialog } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { ETIQUETA_DEPORTE, etiquetaDistancia } from "@/lib/athlete/goal-distances";
import { cn } from "@/lib/utils";

import { deleteGoalEvent } from "./actions";
import { EventForm } from "./event-form";
import s from "./objetivos.module.css";

interface EventRowProps {
  event: GoalEvent;
  /** Distancia relativa precomputada (ej. "En 3 semanas", "Mañana"). */
  relative: string;
  /** Fecha legible formateada server-side. */
  dateLabel: string;
  /**
   * La carrera del hero (Amanecer): su nombre en display y la cuenta atrás en
   * grande. `objetivo` dice si es la A (si no, es solo la que viene) y `dias`,
   * los que faltan (`lib/athlete/carrera-objetivo.ts`).
   */
  hero?: { objetivo: boolean; dias: number };
  /** Ya corrida: un paso por detrás y sin la cuenta relativa. */
  pasada?: boolean;
}

/**
 * Una carrera de `/objetivos`: el hero de vidrio (la carrera objetivo) o una
 * fila de la lista de vidrio (las demás). Las dos se editan en el sitio y se
 * borran con confirmación; las de su grupo no, las gestiona su entrenador.
 * La monta `page.tsx`.
 */
export function EventRow({ event, relative, dateLabel, hero, pasada = false }: EventRowProps) {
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

  // «Editar» y «Eliminar» en el ⋯ (Eliminar ya vivía ahí desde el 31-oct):
  // un solo botón por carrera deja el nombre a todo lo ancho.
  const menu =
    event.origen === "propia" ? (
      <MenuDeAcciones
        etiqueta={`Acciones de ${event.name}`}
        disabled={isPending}
        className={hero ? undefined : s.filaMenu}
        acciones={[
          {
            etiqueta: "Editar",
            icono: <Pencil className="size-4" aria-hidden />,
            alElegir: () => setEditing(true),
          },
          {
            etiqueta: "Eliminar",
            icono: <Trash2 className="size-4" aria-hidden />,
            peligro: true,
            alElegir: () => setConfirmingDelete(true),
          },
        ]}
      />
    ) : null;

  const confirmacion = (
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
  );

  if (editing) {
    const editor = (
      <>
        <div className="flex items-center justify-between">
          <h3 className="text-[length:var(--fs-5)] font-extrabold text-[color:var(--color-fg)]">
            Editar carrera
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setEditing(false)}
            aria-label="Cerrar edición"
          >
            <Icon name="cerrar" className="size-4" aria-hidden />
          </Button>
        </div>
        <EventForm initial={event} onDone={() => setEditing(false)} />
      </>
    );
    return hero ? (
      <section aria-label="Editar carrera" className={cn("vidrio", s.hero)}>
        {/* A lo ancho del hero, el formulario a medida de lectura. */}
        <div className="flex w-full max-w-[var(--layout-measure-desc)] flex-col gap-3">{editor}</div>
      </section>
    ) : (
      <li className={cn(s.fila, s.editando)}>{editor}</li>
    );
  }

  if (hero) {
    const { dias, objetivo } = hero;
    return (
      <section aria-labelledby={`carrera-${event.id}`} className={cn("vidrio", s.hero)}>
        <div className={s.heroCabeza}>
          <p className="rotulo mb-1">{objetivo ? "Tu carrera objetivo" : "Tu próxima carrera"}</p>
          {menu}
        </div>
        <div className={s.cuerpo}>
          <h2 id={`carrera-${event.id}`} className={s.heroNombre}>
            {/* La prioridad, solo si no es la A: «objetivo» ya lo dice. */}
            {!objetivo && <Badge className={s.prioridad}>{event.priority}</Badge>}
            {event.name}
          </h2>
          <p className={s.cuenta}>
            {dias === 0 ? (
              <span className={s.cifra}>Hoy</span>
            ) : (
              <>
                <span className={s.cifra}>{dias}</span>
                <span className={s.unidad}>{dias === 1 ? "día" : "días"}</span>
              </>
            )}
          </p>
        </div>
        <Datos event={event} fecha={dateLabel} error={error} destacada />
        {confirmacion}
      </section>
    );
  }

  return (
    <li className={cn(s.fila, pasada && s.pasada)}>
      <h3 className={s.filaNombre}>
        {/* La prioridad es una etiqueta, no un estado: sin rojo ni ámbar. */}
        <Badge className={s.prioridad}>{event.priority}</Badge>
        {event.name}
      </h3>
      {menu ?? <span />}
      <div className="col-span-2 min-w-0">
        <Datos event={event} fecha={pasada ? dateLabel : `${dateLabel} · ${relative}`} error={error} />
      </div>
      {confirmacion}
    </li>
  );
}

/** Fecha, deporte, distancia, carrera compartida y notas: lo mismo en las dos formas. */
function Datos({
  event,
  fecha,
  error,
  destacada = false,
}: {
  event: GoalEvent;
  fecha: string;
  error: string | null;
  destacada?: boolean;
}) {
  const lugar = event.carrera?.lugar ?? null;
  const extra = [
    // En el hero el lugar va con la fecha; en la fila, con los datos de la carrera.
    destacada ? null : lugar,
    event.carrera?.distancia_oficial,
    event.carrera?.por_equipos ? "por equipos" : null,
  ].filter(Boolean);

  const datos: ReactNode[] = [
    destacada ? null : fecha,
    event.sport ? ETIQUETA_DEPORTE[event.sport] : null,
    event.distance ? (
      etiquetaDistancia(event.distance)
    ) : (
      // Sin distancia, el plan se siembra con la plantilla de zonas genérica.
      // Se dice AQUÍ porque es el único sitio donde el atleta puede arreglarlo.
      <span className="text-[color:var(--color-warning-text)]">Falta la distancia</span>
    ),
    ...extra,
  ].filter(Boolean);

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {destacada && <p className={s.fecha}>{[fecha, lugar].filter(Boolean).join(" · ")}</p>}
      <p className={s.meta}>
        {datos.map((d, i) => (
          // El punto va DETRÁS de cada dato: si la línea se parte, no empieza por «·».
          <span key={i}>
            {d}
            {i < datos.length - 1 && <span aria-hidden> ·</span>}
          </span>
        ))}
      </p>
      {event.origen === "grupo" ? (
        // La carrera es de su GRUPO: cuenta para su plan y no la edita aquí.
        <p className={cn(s.meta, "items-center gap-1.5")}>
          <Users className="size-3.5" aria-hidden />
          De tu grupo{event.grupo ? ` ${event.grupo}` : ""} · la gestiona tu entrenador
        </p>
      ) : null}
      {event.carrera?.enlace ? (
        <a
          href={event.carrera.enlace}
          target="_blank"
          rel="noopener noreferrer"
          className="-my-2 inline-flex min-h-11 items-center gap-1.5 self-start text-[length:var(--fs-4)] font-semibold text-[color:var(--color-brand-text)] underline-offset-2 pulsable"
        >
          <ExternalLink className="size-3.5" aria-hidden />
          Web de la carrera
        </a>
      ) : null}
      {event.notes && <p className={s.nota}>{event.notes}</p>}
      {error && (
        <p role="alert" className="text-[length:var(--fs-3)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
