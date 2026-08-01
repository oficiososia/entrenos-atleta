import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone =
  | "default"
  | "brand"
  | "success"
  | "warning"
  /** «Fuera de rango»: lo hiciste, pero no como estaba prescrito. Tono propio
   *  porque compartía `warning` con «parcial» y los dos badges salían
   *  idénticos. Va entre el ámbar de parcial y el rojo de no-realizado. */
  | "offrange"
  | "danger"
  | "info"
  | "neutral";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

const toneClasses: Record<Tone, string> = {
  default:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)] ring-[color:var(--color-border)]",
  brand: "bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)] ring-[color:var(--color-brand)]/30",
  success: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/30 dark:text-emerald-400",
  warning: "bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-400",
  offrange: "bg-orange-500/10 text-orange-700 ring-orange-500/30 dark:text-orange-400",
  danger: "bg-red-500/10 text-red-600 ring-red-500/30 dark:text-red-400",
  info: "bg-sky-500/10 text-sky-700 ring-sky-500/30 dark:text-sky-400",
  neutral:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)] ring-[color:var(--color-border)]",
};

export function Badge({ tone = "default", className, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        toneClasses[tone],
        className,
      )}
      {...rest}
    />
  );
}
