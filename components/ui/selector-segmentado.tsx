"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * El selector de pastillas que cambia lo que se ve debajo sin cambiar de
 * pantalla (Natación · Ciclismo · Carrera en Zonas; 4 semanas · Este año ·
 * Siempre en Analítica). UNO para toda la app: antes cada pantalla dibujaba el
 * suyo. Las opciones se reparten el ancho a partes iguales; la elegida, en
 * superficie con su filete, sobre el fondo hundido del carril.
 *
 * Es un `tablist`: cada opción es un `tab` con `aria-selected`, y quien lo usa
 * pone `role="tabpanel"` en lo que cambia (con `idPanel` las une).
 *
 * Dos sabores con la MISMA forma: `SelectorSegmentado` cambia un estado en el
 * navegador, y `SelectorSegmentadoDeEnlaces` cambia la dirección (cuando lo
 * que se ve lo calcula el servidor, como los filtros de Analítica).
 */

const carril = "grid gap-1 rounded-full bg-[color:var(--color-surface-2)] p-1";
const columnas = (n: number) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` });
const opcion = (activa: boolean) =>
  cn(
    "inline-flex min-h-10 items-center justify-center truncate rounded-full px-2 text-[length:var(--fs-3)] font-medium transition-[background-color,color] duration-200 lg:min-h-8",
    activa
      ? "bg-[color:var(--color-surface)] text-[color:var(--color-fg)] outline outline-1 outline-[color:var(--color-border)]"
      : "text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
  );
export interface OpcionSegmentada<T extends string> {
  id: T;
  etiqueta: string;
}

export function SelectorSegmentado<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
  idPanel,
  className,
}: {
  opciones: readonly OpcionSegmentada<T>[];
  valor: T;
  onCambio: (id: T) => void;
  /** Nombre accesible del grupo («Deporte», «Periodo»). */
  etiqueta: string;
  /** Prefijo de los ids de los paneles que controla (`${idPanel}-${id}`). */
  idPanel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      className={cn(carril, className)}
      style={columnas(opciones.length)}
    >
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          id={idPanel ? `${idPanel}-tab-${o.id}` : undefined}
          aria-selected={valor === o.id}
          aria-controls={idPanel ? `${idPanel}-${o.id}` : undefined}
          onClick={() => onCambio(o.id)}
          className={opcion(valor === o.id)}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

/**
 * El mismo selector, con enlaces: cada opción lleva a su dirección. Las
 * direcciones llegan YA calculadas (`href`) y no como función: lo pinta a menudo
 * un componente de servidor, y una función no puede cruzar a uno de cliente.
 */
export function SelectorSegmentadoDeEnlaces<T extends string | number>({
  opciones,
  valor,
  etiqueta,
  className,
}: {
  opciones: readonly { id: T; etiqueta: string; href: string }[];
  valor: T;
  etiqueta: string;
  className?: string;
}) {
  return (
    <nav aria-label={etiqueta} className={cn(carril, className)} style={columnas(opciones.length)}>
      {opciones.map((o) => (
        <Link
          key={String(o.id)}
          href={o.href}
          scroll={false}
          aria-current={valor === o.id ? "true" : undefined}
          className={opcion(valor === o.id)}
        >
          {o.etiqueta}
        </Link>
      ))}
    </nav>
  );
}
