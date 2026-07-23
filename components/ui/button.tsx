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
  brand:
    "bg-[color:var(--color-brand)] text-white hover:bg-[color:var(--color-brand-hover)]",
  ghost:
    "bg-transparent text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)]",
  outline:
    "border border-[color:var(--color-border)] bg-transparent text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-2)]",
  danger:
    "bg-[color:var(--color-danger)] text-white hover:opacity-90",
  success:
    "bg-[color:var(--color-success)] text-white hover:opacity-90",
};

const sizeClasses: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  lg: "h-11 px-6 text-base",
  icon: "size-9 p-0",
};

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
        className={cn(
          "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-medium transition-colors duration-150",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-2",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...rest}
      >
        {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
    );
  },
);
