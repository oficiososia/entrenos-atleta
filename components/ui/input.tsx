import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Clases del campo de texto. Dos reglas duras, las dos por el móvil:
 *
 * 1. `h-11` (44px) por debajo de `lg:`. Es el mínimo táctil de Apple HIG y de
 *    WCAG 2.5.5: esta app se rellena con el móvil en la mano, muchas veces con
 *    los dedos mojados justo después de nadar.
 * 2. `text-base` (16px) por debajo de `lg:`. NO es cosmético: iOS Safari hace
 *    zoom automático al enfocar cualquier campo con font-size < 16px, y el
 *    salto de layout te saca de la pantalla. Los 14px se recuperan en `lg:`,
 *    donde no hay tal zoom.
 *
 * LAS DOS REGLAS CORTABAN EN `sm:` (640px) HASTA EL REDISEÑO POR ANCHOS. Se
 * movieron a `lg:` (1024px) porque el 640 daba por hecho que «≥640» era
 * escritorio, y con los tres escalones eso dejó de ser verdad: 640-1023 es
 * TABLET, que se toca con el dedo y donde iPad Safari hace el mismo zoom al
 * enfocar. Las dos razones de arriba —el dedo y el zoom— valen igual en una
 * tablet que en un teléfono; ninguna de las dos tiene que ver con el ancho,
 * sino con si hay ratón. El razonamiento largo está en `button.tsx`.
 *
 * Se exporta el string además del componente porque hay campos que no pueden
 * usar `<Input>` tal cual (los que llevan icono dentro o un sufijo pegado):
 * esos pueden componer sobre esta base sin volver a copiar las reglas.
 */
export const inputClassName = cn(
  "h-11 w-full rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3",
  "text-base text-[color:var(--color-fg)] placeholder:text-[color:var(--color-fg-subtle)]",
  "outline-none transition-colors duration-150",
  "focus:border-[color:var(--color-fg)] focus:ring-[3px] focus:ring-[color:var(--color-focus)]/35",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "lg:h-9 lg:text-sm",
);

/**
 * Campo de texto de la app. React 19 pasa `ref` como una prop normal, así que
 * no hace falta `forwardRef`.
 */
export function Input({ className, ...rest }: ComponentPropsWithRef<"input">) {
  return <input className={cn(inputClassName, className)} {...rest} />;
}
