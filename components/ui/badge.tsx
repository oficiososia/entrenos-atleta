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

/**
 * Fondo: tinte al 10% del token semántico de estado
 * (`--color-success/warning/offrange/danger/info`, definidos en
 * `app/globals.css`) — el mismo patrón que ya usa `badgeTint` en la leyenda
 * del calendario (`app/(app)/calendario/page.tsx`).
 *
 * Texto: NO puede llevar esos mismos tokens tal cual. Son colores de
 * RELLENO (claros, pensados para tinta oscura encima de un fondo SÓLIDO),
 * y aquí el fondo real bajo el texto sigue siendo la superficie de la app
 * (el tinte es solo al 10%). Antes esto tiraba de clases crudas de Tailwind
 * — un tono por color con variante aparte para tema oscuro — que en tema
 * claro fallaban AA sobre `--color-surface-2` (éxito 3.65:1 sobre blanco /
 * 3.32:1 sobre surface-2, peligro 4.77/4.34 — mínimo exigido 4.5:1) y solo
 * pasaban en oscuro de rebote. Los `--color-*-text` son la variante de
 * texto por estado — oscura en claro, clara en oscuro — calibrada contra
 * AMBAS superficies (medidas y comentario completo junto a su definición
 * en `app/globals.css`).
 */
// Sin anillo desde el rediseño premium: el chip es un tinte plano, rectangular
// y de radio corto (como las etiquetas de estado de Linear o TrainingPeaks).
// El anillo al 30 % sumaba un borde más a pantallas que ya iban sobradas.
const toneClasses: Record<Tone, string> = {
  default:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]",
  // `--color-brand-text`, no `--color-brand`. El acento sobre el propio tinte
  // de marca medía en OSCURO 4.33:1 sobre `--color-surface` y 3.64:1 sobre
  // `--color-surface-2`, los dos por debajo de AA. Con el token de texto:
  // 5.73 y 4.82. Es el mismo caso que la etiqueta de origen de agenda.module.css (ya borrado; está en `git show ba64871:components/agenda/agenda.module.css`).
  brand: "bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand-text)]",
  success:
    "bg-[color:var(--color-success)]/10 text-[color:var(--color-success-text)]",
  warning:
    "bg-[color:var(--color-warning)]/10 text-[color:var(--color-warning-text)]",
  offrange:
    "bg-[color:var(--color-offrange)]/10 text-[color:var(--color-offrange-text)]",
  danger:
    "bg-[color:var(--color-danger)]/10 text-[color:var(--color-danger-text)]",
  info:
    "bg-[color:var(--color-info)]/10 text-[color:var(--color-info-text)]",
  neutral:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)]",
};

export function Badge({ tone = "default", className, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[length:var(--fs-1)] font-medium leading-none tabular-nums",
        toneClasses[tone],
        className,
      )}
      {...rest}
    />
  );
}
