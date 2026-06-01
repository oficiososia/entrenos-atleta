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
  function Button(
    {
      variant = "default",
      size = "md",
      className,
      loading,
      formAware,
      disabled,
      children,
      ...rest
    },
    ref,
  ) {
    return (
      <ButtonInner
        ref={ref}
        variant={variant}
        size={size}
        className={className}
        loading={loading}
        formAware={formAware}
        disabled={disabled}
        {...rest}
      >
        {children}
      </ButtonInner>
    );
  },
);

const ButtonInner = forwardRef<HTMLButtonElement, ButtonProps>(
  function ButtonInner(
    {
      variant = "default",
      size = "md",
      className,
      loading,
      formAware,
      disabled,
      children,
      ...rest
    },
    ref,
  ) {
    const formStatus = formAware ? useFormStatusSafe() : null;
    const isLoading = loading || (formStatus?.pending ?? false);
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

function useFormStatusSafe() {
  try {
    return useFormStatus();
  } catch {
    return null;
  }
}
