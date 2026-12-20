import type { HTMLAttributes } from "react";

import { zoneTextColor, zoneTintColor } from "@/lib/design/tokens";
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
  /**
   * El punto de 6 px en el color sólido del estado (chip de estado del
   * handoff). Por defecto, SÍ en los tonos de estado (success, warning,
   * offrange, danger, info) y NO en los neutros, que son etiquetas de dato
   * («Circular», «8 calles»), no estados.
   */
  punto?: boolean;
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
 * en `app/globals.css`). Con Amanecer el chip pinta también sobre VIDRIO, que
 * deja pasar el cielo: éxito e info se recalibraron ahí, en el token, contra
 * el peor tramo del cielo (2-nov-2026).
 */
// Chip de ESTADO del handoff de Nexo (`docs/marca/HANDOFF.md`, «Chips»):
// píldora con el fondo al 12 % del color (el handoff dice 10–14 %), texto
// `--color-*-text`, punto de 6 px en el color sólido y 13/600. Hasta el 28-oct
// era un tinte rectangular de radio corto, a 11/500 y sin punto.
const toneClasses: Record<Tone, string> = {
  default:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]",
  // `--color-brand-text`, no `--color-brand`: el acento sobre su propio tinte
  // no pasaba AA en oscuro (4.33:1 / 3.64:1); con el token de texto, 5.73 y 4.82.
  brand: "bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand-text)]",
  success:
    "bg-[color:var(--color-success)]/12 text-[color:var(--color-success-text)]",
  warning:
    "bg-[color:var(--color-warning)]/12 text-[color:var(--color-warning-text)]",
  offrange:
    "bg-[color:var(--color-offrange)]/12 text-[color:var(--color-offrange-text)]",
  danger:
    "bg-[color:var(--color-danger)]/12 text-[color:var(--color-danger-text)]",
  info:
    "bg-[color:var(--color-info)]/12 text-[color:var(--color-info-text)]",
  neutral:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg)]",
};

/** El color sólido del punto, por tono de estado. */
const PUNTO: Partial<Record<Tone, string>> = {
  success: "bg-[color:var(--color-success)]",
  warning: "bg-[color:var(--color-warning)]",
  offrange: "bg-[color:var(--color-offrange)]",
  danger: "bg-[color:var(--color-danger)]",
  info: "bg-[color:var(--color-info)]",
};

export function Badge({ tone = "default", punto, className, children, ...rest }: BadgeProps) {
  const conPunto = (punto ?? tone in PUNTO) && PUNTO[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[length:var(--fs-3)] font-semibold leading-none",
        toneClasses[tone],
        className,
      )}
      {...rest}
    >
      {conPunto ? <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", conPunto)} /> : null}
      {children}
    </span>
  );
}

/**
 * Chip de ZONA: el tinte de la zona (su relleno al 16 %) con su TINTA encima
 * (estilo iPhone, 20-dic-2026: con relleno sólido, Z2 no pasaba AA con
 * ningún texto). Radio pequeño y 13/700. Ver `lib/design/tokens.ts`.
 */
export function ChipZona({
  zona,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & {
  /** «Z1»…«Z8». Desconocida cae a Z1, como `zoneColor`. */
  zona: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-w-8 items-center justify-center rounded-[var(--radio-pequeno)] px-1.5 py-0.5 text-[length:var(--fs-3)] font-bold leading-tight",
        className,
      )}
      style={{ backgroundColor: zoneTintColor(zona), color: zoneTextColor(zona) }}
      {...rest}
    >
      {children ?? zona.toUpperCase()}
    </span>
  );
}
