import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/utils";

/**
 * EL CHIP de elección de la app: la casilla que se marca y se desmarca (los
 * días L M X J V S D, el material, el vaso de la piscina, la prioridad A/B/C
 * de un objetivo) y la píldora de un filtro o de una opción. UNA familia
 * (pulido 9-nov, fase 2; `docs/marca/GUIA-ESTILO-UI.md`, «Chips»): píldora
 * (`--radio-pildora`) de 40 (`--control-chip`) con su diana de 44 (`.diana`).
 * La marcada, fondo Noche y texto Papel (`--color-brand-solid` /
 * `--color-brand-fg`, que en oscuro se invierten solos); la libre, solo borde.
 * Las dos con el mismo peso: si solo la marcada iba en negrita, la etiqueta
 * cambiaba de ancho al marcarla.
 *
 * Hasta el 9-nov era un rectángulo de radio 8 y 44 de alto, y convivía con
 * las píldoras de las pestañas y los filtros: dos familias para lo mismo.
 *
 * Sin color de disciplina ni de estado: marcar un día de piscina no es un dato
 * de natación, es una elección. `forma="cuadrada"` es la casilla que llena su
 * columna de una rejilla (los días); `"ficha"`, la que mide lo que su texto.
 *
 * Se exporta la clase además del botón porque la prioridad es un `<label>` con
 * su radio dentro, y un filtro puede ser un enlace: quien pinte una píldora de
 * elección que no es `<Casilla>` usa `casillaClassName`, no se copia la forma.
 * Una etiqueta larga (la prioridad «C · Test / preparación» a 320) parte en
 * dos líneas dentro de la píldora antes que salirse de ella.
 *
 * LA SEGUNDA LÍNEA (6-dic, el dueño en su móvil: «más de 60 gramos…» en gris
 * oscuro sobre el chip negro, ilegible): el chip fija su color secundario en
 * `--casilla-detalle` (en la libre, el gris de siempre; en la marcada, el Papel
 * al 80 % sobre la Noche, ~10:1, y al revés en oscuro) y quien pinte un detalle
 * dentro usa `CASILLA_DETALLE`, nunca `--color-fg-muted` a mano: ese gris es
 * para el fondo claro y sobre el oscuro no llega a AA.
 */
export function casillaClassName(activa: boolean, forma: "ficha" | "cuadrada" = "ficha") {
  return cn(
    "diana inline-flex min-h-[var(--control-chip)] min-w-[var(--control-chip)] cursor-pointer items-center justify-center gap-2 rounded-[var(--radio-pildora)] border py-1 text-center text-[length:var(--fs-4)] leading-tight font-semibold pulsable",
    forma === "cuadrada" ? "h-[var(--control-chip)] w-full px-1" : "px-4",
    activa
      ? "border-[color:var(--color-brand-solid)] bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)] [--casilla-detalle:color-mix(in_srgb,var(--color-brand-fg)_80%,var(--color-brand-solid))]"
      : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] hover:border-[color:var(--color-fg-subtle)] [--casilla-detalle:var(--color-fg-muted)]",
  );
}

/** La segunda línea (el detalle) DENTRO de un chip: legible en la libre y en la marcada (`--casilla-detalle`). */
export const CASILLA_DETALLE = "text-[length:var(--fs-3)] font-normal text-[color:var(--casilla-detalle)]";

export function Casilla({
  activa,
  forma = "ficha",
  className,
  ...rest
}: Omit<ComponentPropsWithRef<"button">, "type"> & {
  activa: boolean;
  forma?: "ficha" | "cuadrada";
}) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      className={cn(casillaClassName(activa, forma), className)}
      {...rest}
    />
  );
}
