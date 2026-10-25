"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

type Variant = "default" | "brand" | "ghost" | "outline" | "danger" | "success";
type Size = "sm" | "md" | "lg" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Si true, refleja el `pending` del formulario padre via useFormStatus. */
  formAware?: boolean;
}

const variantClasses: Record<Variant, string> = {
  default:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)] hover:bg-[color:var(--color-border)]",
  // Relleno `-solid`, no el acento: el violeta claro que usan enlaces e iconos
  // deja el texto blanco en 3.26:1 (falla AA). Ver globals.css.
  brand:
    "bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)] hover:bg-[color:var(--color-brand-solid-hover)]",
  ghost:
    "bg-transparent text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)]",
  outline:
    "border border-[color:var(--color-border)] bg-transparent text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-2)]",
  // La tinta sale del token `-fg` de cada color, no de `text-white`: los dos
  // rellenos son CLAROS y el blanco encima falla WCAG AA (rojo 3.76:1, verde
  // 2.28:1 — este último es prácticamente ilegible al sol, que es donde se usa
  // esta app). Con la tinta oscura pasan: 4.53:1 y 7.48:1, medidos.
  danger:
    "bg-[color:var(--color-danger)] text-[color:var(--color-danger-fg)] hover:opacity-90",
  success:
    "bg-[color:var(--color-success)] text-[color:var(--color-success-fg)] hover:opacity-90",
};

/**
 * Alturas por tamaño. Esta app se usa con el móvil en la mano, muchas veces
 * mojado y al borde de la piscina: TODOS los tamaños miden 44px de alto hasta
 * `lg:` (1024px), el mínimo táctil de Apple HIG y de WCAG 2.5.5 (Target Size).
 * A partir de ahí recuperan la densidad de escritorio, que es donde apretar sí
 * compensa (ratón = precisión de un píxel).
 *
 * EL CORTE ERA `sm:` (640px) Y SE MOVIÓ A `lg:` EN EL REDISEÑO POR ANCHOS.
 * El 640 se eligió cuando «≥640» significaba de hecho «escritorio». Al definir
 * los tres escalones —móvil <640, tablet 640-1023, escritorio ≥1024— ese
 * supuesto dejó de ser cierto: una tablet de 834px se toca con el DEDO, y allí
 * los controles bajaban a 36px. Se vio midiendo `/objetivos`, cuyos campos
 * pasaron de 42px a todos los anchos (mal, por debajo del suelo) a 44 en móvil
 * y 36 en tablet (peor todavía en tablet que antes del rediseño).
 *
 * La densidad no la pide el ancho de la pantalla: la pide el RATÓN. Y el ratón
 * aparece en el mismo sitio donde aparece la barra lateral.
 *
 * `lg` ya medía 44px: se queda igual en los tres escalones.
 */
const sizeClasses: Record<Size, string> = {
  sm: "h-11 px-3 text-xs lg:h-8",
  md: "h-11 px-4 text-sm lg:h-9",
  lg: "h-11 px-6 text-base",
  icon: "size-11 p-0 lg:size-9",
};

/**
 * Clases compartidas por todas las variantes. `max-lg:min-w-11` cierra el otro
 * eje del objetivo táctil: 44px de ANCHO mientras haya dedo —móvil y tablet—,
 * para que un botón con una etiqueta cortísima no acabe siendo una diana de
 * 30px. Va con `max-lg:` (y no mobile-first con un reset en `lg:`) a propósito:
 * `min-width` ganaría al `width` de `size-9` y deformaría el botón de icono en
 * escritorio. El corte era `max-sm:` y se movió con el resto; el porqué está
 * sobre `sizeClasses`.
 */
const baseClasses =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-medium transition-colors duration-150 max-lg:min-w-11 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-2";

/**
 * Las mismas clases del botón, para elementos que NO son `<button>` y no
 * pueden serlo: un `<Link>` de navegación, por ejemplo. Sin esto cada pantalla
 * se copia el string a mano y el suelo táctil de 44px se pierde en la copia.
 */
export function buttonClassName({
  variant = "default",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}): string {
  return cn(baseClasses, variantClasses[variant], sizeClasses[size], className);
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ formAware, ...props }, ref) {
    // `useFormStatus` no puede llamarse condicionalmente. En vez de eso,
    // elegimos QUÉ componente renderizar: el form-aware llama al hook siempre
    // (solo existe dentro de un <form>), el base nunca lo llama.
    if (formAware) {
      return <FormAwareButton ref={ref} {...props} />;
    }
    return <BaseButton ref={ref} {...props} />;
  },
);

/**
 * Variante que refleja el `pending` del <form> padre. Solo se renderiza cuando
 * `formAware` es true, así que `useFormStatus` se llama SIEMPRE e
 * incondicionalmente en el nivel superior del componente (reglas de hooks OK).
 * El `pending` del form se funde con el `loading` explícito.
 */
const FormAwareButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, "formAware">>(
  function FormAwareButton({ loading, ...props }, ref) {
    const { pending } = useFormStatus();
    return <BaseButton ref={ref} loading={loading || pending} {...props} />;
  },
);

const BaseButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, "formAware">>(
  function BaseButton(
    {
      variant = "default",
      size = "md",
      className,
      loading,
      disabled,
      children,
      ...rest
    },
    ref,
  ) {
    const isLoading = loading ?? false;
    const isDisabled = disabled || isLoading;
    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={buttonClassName({ variant, size, className })}
        {...rest}
      >
        {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
    );
  },
);
