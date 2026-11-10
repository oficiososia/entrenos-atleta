import { cloneElement, type ComponentPropsWithRef, type ReactElement } from "react";

import { cn } from "@/lib/utils";

/**
 * Clases del campo de texto — el «Campo» del handoff de Nexo
 * (`docs/marca/HANDOFF.md`, «Campos y selección»): alto 48 (`--control-alto`),
 * relleno lateral 14, radio de CONTROL (`--radio-control`, 10), borde 1 px,
 * texto a 16 px.
 *
 *  · Radio 10 desde el 9-nov (fase 2 del pulido, decisión del dueño): el 6 del
 *    handoff no estaba en la escala de la guía y, dentro de una tarjeta de 26
 *    con relleno 16, la regla concéntrica da 9. El botón de al lado es píldora.
 *
 *  · 48 px de alto en TODOS los anchos. Hasta el 28-oct medía 44 por debajo de
 *    `lg:` y 36 en escritorio; el handoff fija 48 y no distingue anchos.
 *  · 16 px de texto en TODOS los anchos (el handoff: «campos de formulario
 *    siempre a 16 px»). Por debajo de 16, iOS Safari hace zoom al enfocar y el
 *    salto de maqueta te saca de la pantalla; iPad Safari hace lo mismo.
 *  · Foco: borde en tinta + halo latón al 35 % (`0 0 0 3px`). El anillo global
 *    de `*:focus-visible` (app/globals.css) se apaga en el campo con la clase
 *    `campo`: el halo ES su foco, y sumar los dos dejaba un doble marco.
 *  · Error: `aria-invalid` pinta el borde en rojo (#c30000 del handoff, que es
 *    `--color-danger-text` en claro). El mensaje lo pone `<Campo>`.
 *
 * Se exporta el string además del componente porque hay campos que no pueden
 * usar `<Input>` tal cual (los que llevan icono dentro, un `<select>`, un
 * `<textarea>`): esos componen sobre esta base sin copiar las reglas.
 */
export const inputClassName = cn(
  "campo h-[var(--control-alto)] w-full rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3.5",
  "text-base text-[color:var(--color-fg)] placeholder:text-[color:var(--color-fg-subtle)]",
  "transition-[border-color,box-shadow] duration-fast",
  "focus:border-[color:var(--color-fg)] focus:shadow-[0_0_0_3px_rgb(176_138_74/0.35)]",
  "aria-invalid:border-[color:var(--color-danger-text)]",
  "disabled:cursor-not-allowed disabled:bg-[color:var(--color-surface-2)] disabled:text-[color:var(--color-fg-subtle)]",
);

/** La etiqueta encima del campo: 14/600, separada 6 px del control (lo pone `<Campo>`). */
export const etiquetaClassName =
  "text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]";

/**
 * Campo de texto de la app. React 19 pasa `ref` como una prop normal, así que
 * no hace falta `forwardRef`.
 */
export function Input({ className, ...rest }: ComponentPropsWithRef<"input">) {
  return <input className={cn(inputClassName, className)} {...rest} />;
}

/**
 * El campo de varias líneas: el mismo campo (radio, borde, foco, 16 px) sin el
 * alto fijo, con 128 de mínimo y estirable en vertical. Para no repetir en cada
 * pantalla el `cn(inputClassName, "h-auto …")`.
 */
export const textareaClassName = cn(inputClassName, "h-auto min-h-32 resize-y py-3 leading-snug");

export function Textarea({ className, ...rest }: ComponentPropsWithRef<"textarea">) {
  return <textarea className={cn(textareaClassName, className)} {...rest} />;
}

/**
 * Etiqueta + control + error: el campo completo del handoff.
 *
 * El control (un solo hijo) recibe `aria-invalid` y `aria-describedby`
 * apuntando al mensaje cuando hay error; el mensaje va debajo en 14 px y
 * `--color-danger-text`. Vivía dentro del cuestionario de alta
 * (`components/altas/cuestionario-de-alta.tsx`) y subió aquí el 28-oct para
 * que sea UNO en toda la app.
 */
export function Campo({
  etiqueta,
  error,
  children,
  id,
  className,
}: {
  etiqueta: string;
  error?: string;
  children: ReactElement<Record<string, unknown>>;
  /** Id del bloque; el del mensaje de error es `${id}-error`. */
  id?: string;
  className?: string;
}) {
  const idError = id ? `${id}-error` : undefined;
  return (
    <label className={cn("flex flex-col gap-1.5", className)} id={id}>
      <span className={etiquetaClassName}>{etiqueta}</span>
      {error ? cloneElement(children, { "aria-invalid": true, "aria-describedby": idError }) : children}
      {error ? (
        <span id={idError} className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </span>
      ) : null}
    </label>
  );
}
