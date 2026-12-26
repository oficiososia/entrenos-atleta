"use client";

import { useCallback, useState, useTransition, type ReactNode } from "react";
import { ExternalLink, Pencil, Trash2, Users } from "lucide-react";

import ajustes from "@/components/cuenta/ajustes.module.css";
import { piezasDeFila as p, piezasDeFormulario as f } from "@/components/cuenta/lista-de-ajustes";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import { Sheet } from "@/components/ui/sheet";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { ETIQUETA_DEPORTE, etiquetaDistancia } from "@/lib/athlete/goal-distances";
import { cn } from "@/lib/utils";

import { deleteGoalEvent } from "./actions";
import { useAnunciar } from "./aviso-de-objetivos";
import { EventForm } from "./event-form";
import o from "./objetivos.module.css";

interface EventRowProps {
  event: GoalEvent;
  /** Distancia relativa precomputada (ej. "En 3 semanas", "Mañana"). */
  relative: string;
  /** Fecha legible formateada server-side. */
  dateLabel: string;
  /**
   * La carrera destacada (la de «Tu carrera objetivo»): su nombre en negrita y
   * la cuenta atrás a la derecha. `objetivo` dice si es la A (si no, es solo
   * la que viene) y `dias`, los que faltan (`lib/athlete/carrera-objetivo.ts`).
   */
  hero?: { objetivo: boolean; dias: number };
  /** Ya corrida: un paso por detrás y sin la cuenta relativa. */
  pasada?: boolean;
}

/**
 * Una carrera de `/objetivos`: una fila de su lista agrupada (base de iPhone,
 * 23-dic-2026). La destacada lleva el nombre en negrita y los días que faltan
 * a la derecha; las demás, el cuadrado de su prioridad. Las suyas se editan en
 * una hoja y se borran con confirmación, las dos cosas desde el «⋯»; las de su
 * grupo no, las gestiona su entrenador. La monta `page.tsx`.
 */
export function EventRow({ event, relative, dateLabel, hero, pasada = false }: EventRowProps) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const anunciar = useAnunciar();
  const cerrarEdicion = useCallback(() => setEditing(false), []);

  function confirmDelete() {
    setError(null);
    startTransition(async () => {
      const r = await deleteGoalEvent(event.id);
      if (!r.ok) setError(r.error);
      else anunciar("Carrera eliminada.");
    });
  }

  // La prioridad, solo si no es la destacada A: «objetivo» ya lo dice su rótulo.
  const conPrioridad = !hero?.objetivo;

  return (
    <li
      className={cn(ajustes.fila, o.carrera, hero && o.destacada, pasada && o.pasada)}
      data-con-prioridad={conPrioridad ? "" : undefined}
      aria-busy={isPending || undefined}
    >
      {conPrioridad ? (
        // La prioridad es una etiqueta, no un estado: sin rojo ni ámbar.
        <span className={o.prioridad}>
          <span className="sr-only">Prioridad </span>
          {event.priority}
        </span>
      ) : null}

      <div className={p.texto}>
        <h3 id={hero ? `carrera-${event.id}` : undefined} className={cn(p.titulo, o.nombre)}>
          {event.name}
        </h3>
        <Datos
          event={event}
          fecha={hero || pasada ? dateLabel : `${dateLabel} · ${relative}`}
          error={error}
          destacada={Boolean(hero)}
        />
      </div>

      {hero ? (
        <p className={o.cuenta}>
          {hero.dias === 0 ? (
            <span className={f.cifra}>Hoy</span>
          ) : (
            <>
              <span className={f.cifra}>{hero.dias}</span>
              <span className={o.cuentaUnidad}>{hero.dias === 1 ? "día" : "días"}</span>
            </>
          )}
        </p>
      ) : null}

      {/* «Editar» y «Eliminar» en el ⋯ (Eliminar ya vivía ahí desde el 31-oct):
          un solo botón por carrera deja el nombre a todo lo ancho. */}
      {event.origen === "propia" ? (
        <>
          <MenuDeAcciones
            etiqueta={`Acciones de ${event.name}`}
            disabled={isPending}
            // La destacada va arriba del todo: hacia arriba taparía el título.
            abre={hero ? "abajo" : "arriba"}
            className={o.menu}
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
          <AlertDialog
            open={confirmingDelete}
            onOpenChange={setConfirmingDelete}
            title={`Eliminar «${event.name}»`}
            description="Esta acción no se puede deshacer."
            confirmLabel="Eliminar"
            cancelLabel="Cancelar"
            confirmTone="danger"
            onConfirm={confirmDelete}
          />
          <Sheet open={editing} onClose={cerrarEdicion} label="Editar carrera" className={o.hoja}>
            <EventForm initial={event} onDone={cerrarEdicion} onSaved={() => anunciar("Cambios guardados.")} />
          </Sheet>
        </>
      ) : null}
    </li>
  );
}

/**
 * Lo de debajo del nombre, lo mismo en las dos formas: cuándo es (y dónde, en
 * la destacada), qué es (deporte, distancia…), el aviso de que falta la
 * distancia, de quién es, su web y sus notas.
 */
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
  const datos: ReactNode[] = [
    event.sport ? ETIQUETA_DEPORTE[event.sport] : null,
    event.distance ? etiquetaDistancia(event.distance) : null,
    // En la destacada el lugar va con la fecha; en las demás, con los datos de la carrera.
    destacada ? null : lugar,
    event.carrera?.distancia_oficial,
    event.carrera?.por_equipos ? "por equipos" : null,
  ].filter(Boolean);

  return (
    <>
      <span className={p.detalle}>{destacada ? [fecha, lugar].filter(Boolean).join(" · ") : fecha}</span>
      {datos.length > 0 ? (
        <span className={p.detalle}>
          {datos.map((d, i) => (
            // El punto va DETRÁS de cada dato: si la línea se parte, no empieza por «·».
            <span key={i}>
              {d}
              {i < datos.length - 1 && <span aria-hidden> · </span>}
            </span>
          ))}
        </span>
      ) : null}
      {/* Sin distancia, el plan se siembra con la plantilla de zonas genérica.
          Se dice AQUÍ porque es el único sitio donde el atleta puede arreglarlo. */}
      {event.distance ? null : <span className={p.falta}>Falta la distancia</span>}
      {event.origen === "grupo" ? (
        // La carrera es de su GRUPO: cuenta para su plan y no la edita aquí.
        <span className={cn(p.detalle, o.conIcono)}>
          <Users aria-hidden />
          <span>
            De tu grupo{event.grupo ? ` ${event.grupo}` : ""} · la gestiona tu entrenador
          </span>
        </span>
      ) : null}
      {event.carrera?.enlace ? (
        <span className={o.enlaceLinea}>
          <a href={event.carrera.enlace} target="_blank" rel="noopener noreferrer" className={cn(o.enlace, "pulsable")}>
            <ExternalLink aria-hidden />
            Web de la carrera
          </a>
        </span>
      ) : null}
      {event.notes ? <span className={o.nota}>{event.notes}</span> : null}
      {error ? (
        <span role="alert" className={o.errorDeFila}>
          No se ha podido eliminar. Vuelve a intentarlo. Detalle: {error}
        </span>
      ) : null}
    </>
  );
}
