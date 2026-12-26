"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import { ChevronsUpDown } from "lucide-react";

import ajustes from "@/components/cuenta/ajustes.module.css";
import { CLASE_LISTA, CLASE_PIE, piezasDeFormulario as f } from "@/components/cuenta/lista-de-ajustes";
import { Button } from "@/components/ui/button";
import { SelectorSegmentado, type OpcionSegmentada } from "@/components/ui/selector-segmentado";
import { cn } from "@/lib/utils";
import type { GoalEvent, GoalPriority, GoalSport } from "@/lib/athlete/goal-events";
import { OPCIONES_DEPORTE, distanciasDe, type GoalDistance } from "@/lib/athlete/goal-distances";

import {
  createGoalEvent,
  updateGoalEvent,
  type GoalEventActionResult,
} from "./actions";
import o from "./objetivos.module.css";

interface EventFormProps {
  /** Si presente → modo edición. Si null → modo creación. */
  initial?: GoalEvent | null;
  /** Cierra la hoja: lo llama «Cancelar» y, tras guardar bien, el propio formulario. */
  onDone?: () => void;
  /** Se ha guardado (antes de cerrar): la página lo dice en su línea de estado. */
  onSaved?: () => void;
}

/**
 * Las tres prioridades, en el segmentado compartido. La letra no es un estado,
 * así que no lleva rojo, ámbar ni azul; lo que significa cada una lo dice el
 * pie del grupo.
 */
const PRIORITY_OPTIONS: ReadonlyArray<OpcionSegmentada<GoalPriority | "">> = [
  { id: "A", etiqueta: "A" },
  { id: "B", etiqueta: "B" },
  { id: "C", etiqueta: "C" },
];

/**
 * El alta y la edición de una carrera, con la base de iPhone (23-dic-2026):
 * filas de 44 con la etiqueta a la izquierda y el campo a la derecha, en
 * grupos con su pie, y la prioridad en el segmentado compartido. Va dentro de
 * una hoja (`nuevo-objetivo.tsx`, `event-row.tsx`) y pinta su cabecera:
 * «Cancelar», el título y «Guardar», pegada arriba, para que guardar siga a la
 * vista con el teclado abierto. Al pie, el botón principal y lo que haya
 * fallado.
 */
export function EventForm({ initial, onDone, onSaved }: EventFormProps) {
  const mode: "create" | "edit" = initial ? "edit" : "create";
  const id = useId();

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
    if (result.ok) {
      onSaved?.();
      onDone?.();
    }
    return result;
  };

  const [state, formAction, guardando] = useActionState<GoalEventActionResult | null, FormData>(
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
  const faltaAlgo = Object.values(faltan).some(Boolean);
  // Al tocar el campo que faltaba, su aviso se va (el resumen del pie, con el último).
  const yaNoFalta = (campo: keyof typeof faltan) => {
    if (faltan[campo]) setFaltan((x) => ({ ...x, [campo]: undefined }));
  };

  const titulo = mode === "create" ? "Nuevo objetivo" : "Editar carrera";

  return (
    <>
      <div className={o.hojaCabecera} data-hoja-cabecera>
        {onDone ? (
          <button type="button" onClick={onDone} className={cn(o.hojaAccion, "pulsable")}>
            Cancelar
          </button>
        ) : (
          <span />
        )}
        <h2 id={mode === "create" ? "nuevo-objetivo" : undefined} className={o.hojaTitulo}>
          {titulo}
        </h2>
        <button
          type="submit"
          form={id}
          disabled={guardando}
          aria-busy={guardando || undefined}
          data-fuerte=""
          className={cn(o.hojaAccion, "pulsable")}
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </div>

      <form
        id={id}
        action={formAction}
        noValidate
        onSubmit={(e) => {
          const form = e.currentTarget;
          const datos = new FormData(form);
          const falta: typeof faltan = {};
          if (!String(datos.get("name") ?? "").trim()) falta.nombre = "Escribe el nombre de la carrera.";
          if (!String(datos.get("event_date") ?? "")) falta.fecha = "Elige la fecha.";
          if (!datos.get("priority")) falta.prioridad = "Elige la prioridad.";
          setFaltan(falta);
          if (Object.keys(falta).length > 0) {
            e.preventDefault();
            // El foco, al primer campo que falta (la prioridad no tiene campo
            // donde escribir: lo dice su pie).
            const culpable = falta.nombre ? "name" : falta.fecha ? "event_date" : null;
            if (culpable) form.querySelector<HTMLElement>(`[name="${culpable}"]`)?.focus();
          }
        }}
      >
        <Grupo
          pie={
            <>
              {faltan.nombre ? <Pie id={`${id}-falta-nombre`} error>{faltan.nombre}</Pie> : null}
              {faltan.fecha ? <Pie id={`${id}-falta-fecha`} error>{faltan.fecha}</Pie> : null}
              {fechaPasada ? <Pie>Esa fecha ya ha pasado: la carrera irá a «Pasadas».</Pie> : null}
            </>
          }
        >
          <div className={ajustes.fila}>
            <label htmlFor={`${id}-nombre`} className={cn(f.etiqueta, o.etiquetaDeFila)}>
              Nombre
            </label>
            <input
              id={`${id}-nombre`}
              type="text"
              name="name"
              required
              maxLength={200}
              defaultValue={initial?.name ?? ""}
              placeholder="Maratón de Sevilla"
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="next"
              onChange={() => yaNoFalta("nombre")}
              className={cn(f.campo, o.nombreDeCarrera)}
              aria-invalid={faltan.nombre ? true : undefined}
              aria-describedby={faltan.nombre ? `${id}-falta-nombre` : undefined}
            />
          </div>

          <div className={ajustes.fila}>
            <label htmlFor={`${id}-fecha`} className={cn(f.etiqueta, o.etiquetaDeFila)}>
              Fecha
            </label>
            {/* Vacío, el campo de fecha del móvil es una caja en blanco: se le
                pone la pista encima mientras no tenga fecha ni foco. */}
            <span className={o.cajaDeCampo}>
              <input
                id={`${id}-fecha`}
                type="date"
                name="event_date"
                required
                value={fecha}
                onChange={(e) => {
                  setFecha(e.target.value);
                  yaNoFalta("fecha");
                }}
                onFocus={() => setFechaConFoco(true)}
                onBlur={() => setFechaConFoco(false)}
                className={cn(f.campo, o.fecha)}
                data-sin-fecha={pistaFecha ? "" : undefined}
                aria-invalid={faltan.fecha ? true : undefined}
                aria-describedby={faltan.fecha ? `${id}-falta-fecha` : undefined}
              />
              {pistaFecha ? (
                <span aria-hidden className={o.pista}>
                  dd/mm/aaaa
                </span>
              ) : null}
            </span>
          </div>
        </Grupo>

        {/* La distancia decide la plantilla de zonas de cada fase del plan. Sin
            ella se siembra la genérica y el pico de un olímpico pierde el Z5,
            sin que nadie se entere. Por eso se pide, y se explica. */}
        <Grupo pie={<Pie id={`${id}-ayuda-distancia`}>La distancia decide el trabajo de cada fase del plan.</Pie>}>
          <div className={ajustes.fila}>
            <label htmlFor={`${id}-deporte`} className={cn(f.etiqueta, o.etiquetaDeFila)}>
              Deporte
            </label>
            <span className={o.cajaDeCampo}>
              <select
                id={`${id}-deporte`}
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
                className={cn(f.campo, o.selector)}
                data-sin-elegir={sport === "" ? "" : undefined}
              >
                <option value="">Sin especificar</option>
                {OPCIONES_DEPORTE.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronsUpDown className={o.selectorChevron} strokeWidth={2.4} aria-hidden />
            </span>
          </div>

          <div className={ajustes.fila}>
            <label htmlFor={`${id}-distancia`} className={cn(f.etiqueta, o.etiquetaDeFila)}>
              Distancia
            </label>
            <span className={o.cajaDeCampo}>
              <select
                id={`${id}-distancia`}
                name="distance"
                value={distancia}
                onChange={(e) => setDistancia(e.target.value as GoalDistance | "")}
                className={cn(f.campo, o.selector)}
                data-sin-elegir={distancia === "" ? "" : undefined}
                aria-describedby={`${id}-ayuda-distancia`}
              >
                <option value="">Sin especificar</option>
                {distanciasDe(sport).map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
              <ChevronsUpDown className={o.selectorChevron} strokeWidth={2.4} aria-hidden />
            </span>
          </div>
        </Grupo>

        <Grupo
          pie={
            <>
              {faltan.prioridad ? <Pie error>{faltan.prioridad}</Pie> : null}
              <Pie>A, carrera objetivo: el plan se ordena hacia ella. B, importante. C, test o preparación.</Pie>
            </>
          }
        >
          <div className={f.bloque}>
            <span className={f.etiqueta}>Prioridad</span>
            <SelectorSegmentado
              etiqueta="Prioridad"
              opciones={PRIORITY_OPTIONS}
              valor={priority ?? ""}
              onCambio={(p) => {
                if (p === "") return;
                setPriority(p);
                yaNoFalta("prioridad");
              }}
            />
            {/* El segmentado son botones: lo que viaja en el formulario es
                este campo, con el `name` de siempre. Sin elegir, no viaja. */}
            {priority ? <input type="hidden" name="priority" value={priority} /> : null}
          </div>
        </Grupo>

        <Grupo>
          <div className={f.bloque}>
            <label htmlFor={`${id}-notas`} className={f.etiqueta}>
              Notas
            </label>
            <textarea
              id={`${id}-notas`}
              name="notes"
              rows={3}
              defaultValue={initial?.notes ?? ""}
              placeholder="Distancia objetivo, tiempo, observaciones…"
              className={cn(f.area, o.notas)}
            />
          </div>
        </Grupo>

        <div className={f.acciones}>
          {/* Guardar es el gesto principal de la hoja. */}
          <Button type="submit" variant="oro" size="lg" formAware>
            {mode === "create" ? "Guardar objetivo" : "Guardar cambios"}
          </Button>
          {state?.ok === false ? (
            <p className={f.estado} data-tono="error" role="alert">
              No se ha guardado. {state.error}
            </p>
          ) : faltaAlgo ? (
            <p className={f.estado} data-tono="error" role="alert">
              No se ha guardado: faltan datos. Revisa lo marcado en rojo.
            </p>
          ) : state?.ok === true && mode === "edit" ? (
            <p className={f.estado} data-tono="hecho" role="status">
              Cambios guardados.
            </p>
          ) : (
            <p className={f.estado} />
          )}
        </div>
      </form>
    </>
  );
}

/** Un grupo de filas del formulario: la tarjeta del kit y, debajo, sus pies. */
function Grupo({ pie, children }: { pie?: ReactNode; children: ReactNode }) {
  return (
    <div className={o.grupoDeHoja}>
      <div className={cn(CLASE_LISTA, o.tarjeta)}>{children}</div>
      {pie}
    </div>
  );
}

/** Una frase bajo el grupo: la explicación en gris o, con `error`, lo que falta. */
function Pie({ id, error = false, children }: { id?: string; error?: boolean; children: ReactNode }) {
  return (
    <p id={id} role={error ? "alert" : undefined} className={cn(CLASE_PIE, error && o.pieError)}>
      {children}
    </p>
  );
}
