"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * El selector de pastillas que cambia lo que se ve debajo sin cambiar de
 * pantalla (Natación · Ciclismo · Carrera en Zonas; 4 semanas · Este año ·
 * Siempre en Analítica). UNO para toda la app: antes cada pantalla dibujaba el
 * suyo. Las opciones se reparten el ancho a partes iguales; la elegida, en
 * superficie con una sombra corta, sobre el fondo hundido de la pista.
 *
 * Es un `tablist`: cada opción es un `tab` con `aria-selected`, y quien lo usa
 * pone `role="tabpanel"` en lo que cambia (con `idPanel` las une).
 *
 * Dos sabores con la MISMA forma: `SelectorSegmentado` cambia un estado en el
 * navegador, y `SelectorSegmentadoDeEnlaces` cambia la dirección (cuando lo
 * que se ve lo calcula el servidor, como los filtros de Analítica).
 */

/*
 * La forma es la del «Control segmentado» del handoff de Nexo
 * (`docs/marca/HANDOFF.md`): pista surface-2 con 3 px de relleno y radio 8;
 * segmentos de 40 de alto y radio 6; el activo, en superficie con la sombra
 * `0 1px 2px rgb(18 26 38 / .12)` y texto en tinta; el inactivo, fg-subtle.
 * Texto 15/600. Hasta el 28-oct era una píldora (radio 999) con el activo
 * perfilado por un filete; el handoff la cambia por esta.
 *
 * 40 de alto en los tres anchos y no 32 en escritorio como antes: el handoff
 * no distingue, y la pista con su relleno da 46, por encima del suelo táctil.
 */
const carril = "grid gap-0.5 rounded-lg bg-[color:var(--color-surface-2)] p-[3px]";
const columnas = (n: number) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` });
const opcion = (activa: boolean) =>
  cn(
    "inline-flex h-10 items-center justify-center truncate rounded-md px-2 text-[length:var(--fs-4-5)] font-semibold transition-[background-color,color,box-shadow] duration-200",
    activa
      ? "bg-[color:var(--color-surface)] text-[color:var(--color-fg)] shadow-[0_1px_2px_rgb(18_26_38/0.12)]"
      : "text-[color:var(--color-fg-subtle)] hover:text-[color:var(--color-fg)]",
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
