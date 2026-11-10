"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { buttonClassName, type Size, type Variant } from "./button-clases";

/**
 * El `<button>` de la familia. Las variantes, tamaños y su porqué viven en
 * `button-clases.ts` (sin `"use client"`, para que el servidor también pueda
 * pedir las clases con `buttonClassName`).
 */
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Si true, refleja el `pending` del formulario padre via useFormStatus. */
  formAware?: boolean;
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
