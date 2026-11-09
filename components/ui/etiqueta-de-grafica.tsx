import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Una etiqueta de eje EN HTML, colocada encima de una gráfica SVG (QA 9-nov,
 * X-02: el texto dentro de un `viewBox` escala con la caja y en el móvil salía
 * a ~7 px). Va dentro de una capa `absolute` del mismo tamaño que el SVG y se
 * coloca con `left`/`top` en las unidades que convengan (porcentaje del
 * viewBox en horizontal; px o porcentaje en vertical). Su letra es la de la
 * app (`--fs-1`, 12 px, en rem: sigue al texto grande del sistema).
 *
 * `ancla` dice qué punto de la etiqueta cae en (left, top): «inicio · centro ·
 * fin» en horizontal y «encima · centro · debajo» en vertical (encima = la
 * etiqueta queda POR ENCIMA del punto, apoyada en él).
 *
 * La usan `pmc-chart.tsx` (la carga) y `mmp-curve-chart.tsx` (Analítica).
 * Las gráficas de escala uniforme y cliente usan en su lugar
 * `use-letra-de-grafica.ts`.
 */
const H = { inicio: "0%", centro: "-50%", fin: "-100%" } as const;
const V = { encima: "-100%", centro: "-50%", debajo: "0%" } as const;

export function EtiquetaDeGrafica({
  left,
  top,
  horizontal = "centro",
  vertical = "centro",
  className,
  children,
}: {
  left: string;
  top: string;
  horizontal?: keyof typeof H;
  vertical?: keyof typeof V;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute leading-none whitespace-nowrap tabular-nums text-[length:var(--fs-1)] text-[color:var(--color-fg-muted)]",
        className,
      )}
      style={{ left, top, translate: `${H[horizontal]} ${V[vertical]}` }}
    >
      {children}
    </span>
  );
}

/** «12.5%»: la x de un viewBox como porcentaje de su ancho. */
export function pct(valor: number, total: number): string {
  return `${((valor / total) * 100).toFixed(3)}%`;
}
