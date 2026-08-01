import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Clases del campo de texto. Dos reglas duras, las dos por el móvil:
 *
 * 1. `h-11` (44px) por debajo de `sm:`. Es el mínimo táctil de Apple HIG y de
 *    WCAG 2.5.5: esta app se rellena con el móvil en la mano, muchas veces con
 *    los dedos mojados justo después de nadar.
 * 2. `text-base` (16px) por debajo de `sm:`. NO es cosmético: iOS Safari hace
 *    zoom automático al enfocar cualquier campo con font-size < 16px, y el
 *    salto de layout te saca de la pantalla. Los 14px se recuperan en `sm:`,
 *    donde no hay tal zoom.
 *
 * Se exporta el string además del componente porque hay campos que no pueden
 * usar `<Input>` tal cual (los que llevan icono dentro o un sufijo pegado):
 * esos pueden componer sobre esta base sin volver a copiar las reglas.
 */
export const inputClassName = cn(
  "h-11 w-full rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3",
  "text-base text-[color:var(--color-fg)] placeholder:text-[color:var(--color-fg-subtle)]",
  "outline-none transition-colors duration-150",
  "focus:border-[color:var(--color-brand)] focus:ring-2 focus:ring-[color:var(--color-brand)]/30",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "sm:h-9 sm:text-sm",
);

/**
 * Campo de texto de la app. React 19 pasa `ref` como una prop normal, así que
 * no hace falta `forwardRef`.
 */
export function Input({ className, ...rest }: ComponentPropsWithRef<"input">) {
  return <input className={cn(inputClassName, className)} {...rest} />;
}
