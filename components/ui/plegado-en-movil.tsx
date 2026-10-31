"use client";

/**
 * LAS LISTAS LARGAS, PLEGADAS EN EL MÓVIL (fase 6, 31-oct-2026): parciales,
 * vueltas, largos e intervalos del detalle de una actividad.
 *
 * Una tirada de 30 km son 30 parciales; una sesión de series, 40 vueltas; una
 * de piscina, 80 largos. En el móvil eso es una tabla de varias pantallas que
 * hay que bajar entera para llegar a lo que viene detrás. Por debajo de 640 px
 * se enseñan las primeras `TOPE_PLEGADO` filas y un botón con cuántas hay
 * («Ver 40 vueltas»); al abrirla, «Ver menos». Desde 640 no se pliega nada:
 * ni el botón existe a la vista ni se esconde una fila.
 *
 * El plegado lo hace CSS, no React: las filas llegan todas en el HTML (las
 * pinta un componente de servidor, este solo las envuelve) y una regla en
 * `max-sm:` esconde de la novena en adelante mientras esté plegada. Así el
 * escritorio no depende de ningún estado, y nada salta al hidratar.
 *
 * Sirve para lo que tenga filas de tabla (`tbody > tr`) o de lista
 * (`ul > li`). Con `TOPE_PLEGADO` filas o menos, no envuelve nada.
 *
 * El patrón de «enseñar unas cuantas y decir cuántas faltan» es el de
 * `Lista` en `app/(app)/donde-entrenar/buscador-instalaciones.tsx` (mismo tope
 * de 8, mismo botón); aquí además se vuelve a plegar, porque detrás de la
 * tabla hay más detalle y no una lista que se acaba.
 */
import { useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

/** Filas a la vista con la lista plegada. */
export const TOPE_PLEGADO = 8;

/**
 * Esconde de la fila `TOPE_PLEGADO + 1` (la 9.ª) en adelante, solo por debajo
 * de 640 px. Escrito a mano porque Tailwind necesita la clase literal: si
 * cambia el tope, cambia el `n+9`.
 */
const CLASE_PLEGADA =
  "max-sm:[&_tbody>tr:nth-child(n+9)]:hidden max-sm:[&_ul>li:nth-child(n+9)]:hidden";

export function PlegadoEnMovil({
  filas,
  cuantas,
  children,
}: {
  /** Cuántas filas tiene lo de dentro (decide si se pliega). */
  filas: number;
  /** Lo que dice el botón detrás de «Ver»: «40 vueltas», «12 parciales». */
  cuantas: string;
  children?: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);

  if (filas <= TOPE_PLEGADO) return <>{children}</>;

  return (
    <div className="flex flex-col gap-2">
      <div id={id} className={abierta ? undefined : CLASE_PLEGADA}>
        {children}
      </div>
      <Button
        ref={boton}
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={abierta}
        aria-controls={id}
        className="sm:hidden"
        onClick={() => {
          setAbierta(!abierta);
          // Al plegar, la tabla encoge por encima del botón y el dedo se
          // quedaría muy por debajo de él: se trae el botón a la vista.
          if (abierta) requestAnimationFrame(() => boton.current?.scrollIntoView({ block: "nearest" }));
        }}
      >
        {abierta ? "Ver menos" : `Ver ${cuantas}`}
      </Button>
    </div>
  );
}
