import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/utils";

/**
 * La casilla que se marca y se desmarca: los días L M X J V S D, el material,
 * el vaso de la piscina, la prioridad A/B/C de un objetivo. Es el «Selector
 * RPE 1–10» del handoff de Nexo (`docs/marca/HANDOFF.md`, «Campos y
 * selección») llevado a toda selección por fichas: 44 px de alto, radio 8;
 * la marcada, fondo Noche y texto Papel (`--color-brand-solid` /
 * `--color-brand-fg`, que en oscuro se invierten solos); la libre, solo borde.
 *
 * Sin color de disciplina ni de estado: marcar un día de piscina no es un dato
 * de natación, es una elección. Lo usan `app/(app)/ajustes/disponibilidad/
 * formulario.tsx` y `app/(app)/objetivos/event-form.tsx`.
 *
 * Se exporta la clase además del botón porque la prioridad es un `<label>` con
 * su radio dentro, no un botón.
 */
export function casillaClassName(activa: boolean, forma: "ficha" | "cuadrada" = "ficha") {
  return cn(
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-[length:var(--fs-4)] transition-colors duration-150",
    forma === "cuadrada" ? "h-11 w-full" : "px-3.5",
    activa
      ? "border-[color:var(--color-brand-solid)] bg-[color:var(--color-brand-solid)] font-semibold text-[color:var(--color-brand-fg)]"
      : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] hover:border-[color:var(--color-fg-subtle)]",
  );
}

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
