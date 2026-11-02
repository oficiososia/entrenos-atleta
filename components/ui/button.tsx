"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Variantes, con los nombres de siempre (los usan ~30 pantallas) y la forma del
 * handoff de Nexo (`docs/marca/HANDOFF.md`, «Botones»):
 *  · `brand` — PRINCIPAL: Noche sobre Papel (en oscuro se invierte solo, por
 *    los tokens `-solid`/`-fg`). Uno por pantalla.
 *  · `outline` — SECUNDARIO: superficie, borde 1 px, texto en tinta; hover al
 *    fondo de la página.
 *  · `tertiary` — TERCIARIO: sin fondo, texto subrayado a 4 px; hover surface-2.
 *  · `danger` — DESTRUCTIVO: como el secundario con el texto en rojo; hover
 *    #FDF2F2. Hasta el 28-oct era un relleno rojo con tinta oscura.
 *  · `ghost` y `default` — los de antes, para iconos sueltos y acciones de
 *    barra que el handoff no nombra. `success` sigue siendo un relleno.
 *  · `oro` — EL gesto de Amanecer («Hecho», enviar, guardar cómo fue): el
 *    material es la pieza común `.boton-oro` de `app/globals.css`, que usan
 *    también los botones que no son `<Button>` (el enviar del chat). En `lg`
 *    es LA acción principal en oro: la píldora `grande` (ver los tamaños).
 * El DESACTIVADO es común: surface-2, texto fg-subtle y `not-allowed` (antes,
 * la variante a media opacidad). Un botón que está CARGANDO también está
 * desactivado, pero conserva su aspecto: solo cambia el giro del icono.
 */
type Variant = "default" | "brand" | "ghost" | "outline" | "tertiary" | "danger" | "success" | "oro";
type Size = "sm" | "md" | "lg" | "grande" | "icon";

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
  // Relleno `-solid` y tinta `-fg`: Noche/Papel en claro, invertido en oscuro.
  brand:
    "bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)] hover:bg-[color:var(--color-brand-solid-hover)]",
  ghost:
    "bg-transparent text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)]",
  outline:
    "border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] hover:bg-[color:var(--color-bg)]",
  tertiary:
    "bg-transparent text-[color:var(--color-fg)] underline underline-offset-4 hover:bg-[color:var(--color-surface-2)]",
  // El hover #FDF2F2 del handoff es un rosa de papel; en oscuro sería un
  // parche claro sobre Noche, así que allí va el rojo de texto al 12 %.
  danger:
    "border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-danger-text)] hover:bg-[light-dark(#fdf2f2,rgb(255_120_120/0.12))]",
  // La tinta sale del token `-fg`: el verde de relleno es CLARO y el blanco
  // encima falla AA (2.28:1); con la tinta oscura pasa (7.48:1).
  success:
    "bg-[color:var(--color-success)] text-[color:var(--color-success-fg)] hover:opacity-90",
  // Fondo, tinta, sombra y apagado: `.boton-oro` (globals.css). Aquí, el peso.
  oro: "boton-oro font-extrabold",
};

/**
 * Alturas por tamaño. Esta app se usa con el móvil en la mano, muchas veces
 * mojado y al borde de la piscina: ningún tamaño baja de 44px mientras haya
 * dedo (móvil y tablet, por debajo de `lg:`, 1024px — el razonamiento de por
 * qué el corte es `lg:` y no `sm:` es que la densidad la pide el RATÓN, no el
 * ancho, y el ratón aparece donde aparece la barra lateral).
 *
 *  · `lg` — el PRINCIPAL del handoff: 48 de alto, relleno 20, 16/600, en los
 *    tres anchos. Un `brand` en `md` se sube aquí solo (`tamanoEfectivo`).
 *  · `grande` — LA acción principal de Amanecer: píldora de 54 a todo el
 *    ancho, `--fs-5-5`. Su forma NO sale de aquí sino de `.boton-grande`
 *    (`app/globals.css`), UNA sola definición. Un `oro` en `lg` se pinta así
 *    solo (`tamanoEfectivo`); otra variante lo pide cuando acompaña a la
 *    principal y tiene que casar con ella (el «outline» de debajo).
 *  · `md` y `sm` — acciones de menos peso; 44 con dedo y la densidad de
 *    escritorio en `lg:`.
 *  · `icon` — el botón de icono del handoff: 44×44 en los tres anchos (antes
 *    bajaba a 36 en escritorio). El borde de 1 px lo pone la variante
 *    (`outline`); con `ghost` queda sin él, para iconos dentro de una tarjeta.
 */
const sizeClasses: Record<Size, string> = {
  sm: "h-11 px-3 text-[length:var(--fs-4)] lg:h-8",
  md: "h-11 px-4 text-[length:var(--fs-4)] lg:h-9",
  lg: "h-12 px-5 text-base",
  // La forma la pone `.boton-grande` (globals.css, `@layer components`): una
  // utilidad aquí le ganaría (ver `formaDe`).
  grande: "boton-grande",
  icon: "size-11 p-0",
};

/**
 * Clases compartidas por todas las variantes: radio 8 del handoff (`rounded-lg`
 * = `--radius-lg`), peso 600 y el desactivado común. El foco no está aquí: es
 * el anillo latón GLOBAL de `app/globals.css`.
 *
 * `max-lg:min-w-11` cierra el otro eje del objetivo táctil: 44px de ANCHO
 * mientras haya dedo, para que un botón con una etiqueta cortísima no acabe
 * siendo una diana de 30px. Va con `max-lg:` a propósito: `min-width` ganaría
 * al `width` de un botón más estrecho en escritorio.
 *
 * El desactivado va con `[&:disabled:not([aria-busy=true])]`: un botón que
 * está cargando también lleva `disabled` (para que no se pulse dos veces), y
 * sin la excepción el principal se volvía gris justo al enviar.
 */
const baseClasses =
  "inline-flex cursor-pointer items-center justify-center gap-2 font-semibold pulsable max-lg:min-w-11 disabled:cursor-not-allowed [&:disabled:not([aria-busy=true])]:border-transparent [&:disabled:not([aria-busy=true])]:bg-[color:var(--color-surface-2)] [&:disabled:not([aria-busy=true])]:text-[color:var(--color-fg-subtle)] [&:disabled:not([aria-busy=true])]:no-underline";

/**
 * La forma: tamaño y radio. `grande` no lleva `rounded-lg`: su píldora está en
 * `@layer components` y la utilidad le ganaría. Quien la quiera más estrecha
 * que el ancho entero, `sm:w-auto`.
 */
function formaDe(size: Size): string {
  return size === "grande" ? sizeClasses.grande : cn("rounded-lg", sizeClasses[size]);
}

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
  return cn(baseClasses, variantClasses[variant], formaDe(tamanoEfectivo(variant, size)), className);
}

/**
 * El PRINCIPAL mide 48 (handoff, «Botones»), así que un `brand` en `md` —el
 * tamaño por defecto, el que llevaban Objetivos, Zonas, los avisos, el error o
 * sin-vincular— se pinta como `lg`. Se decide aquí y no en cada pantalla para
 * que un principal nuevo no pueda volver a salir a 44/36 por olvido. `sm` se
 * respeta: es el «Guardar» dentro de una tarjeta, que no es el principal de la
 * pantalla. Y un `oro` en `lg` es la píldora `grande`: así ningún principal en
 * oro sale con la forma de 48 del handoff.
 */
function tamanoEfectivo(variant: Variant, size: Size): Size {
  if (variant === "oro" && size === "lg") return "grande";
  return variant === "brand" && size === "md" ? "lg" : size;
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
        aria-busy={isLoading || undefined}
        className={buttonClassName({ variant, size, className })}
        {...rest}
      >
        {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
    );
  },
);
