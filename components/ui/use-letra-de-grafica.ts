"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * LA LETRA DE LAS GRÁFICAS SVG, en píxeles REALES (QA 9-nov, X-02: ejes y
 * leyendas de ~7 px). Un `viewBox` escala TODO lo que dibuja con el ancho real
 * de la caja, también el texto: 10 unidades en un viewBox de 720 pintado a
 * 326 px de móvil son 4,5 px. Este hook mide la caja (`ResizeObserver`) y
 * devuelve cuántas unidades de viewBox hacen falta para que el texto salga a
 * `px` reales (12 por defecto, el suelo de la rampa `--fs-1`).
 *
 * Lo usan las gráficas de Actividades y Analítica (`streams-chart.tsx`,
 * `mmp-curve-chart.tsx`, `power-duration-curve.tsx`). La de carga
 * (`pmc-chart.tsx`) lleva su texto en HTML encima del SVG, porque se estira
 * solo en horizontal (`preserveAspectRatio="none"`) y deformaría las letras.
 */
export function letraEnUnidades({
  px,
  anchoViewBox,
  anchoReal,
  min,
  max,
}: {
  px: number;
  anchoViewBox: number;
  anchoReal: number | null;
  min: number;
  max: number;
}): number {
  // Sin medida (primer render, servidor): el máximo, que es el que vale en el
  // móvil, donde el texto más sufre.
  if (!anchoReal || anchoReal <= 0) return max;
  return Math.min(max, Math.max(min, (px * anchoViewBox) / anchoReal));
}

/** El ancho real (px CSS) de la caja de `ref`, o `null` hasta medirla. */
export function useAnchoReal(ref: RefObject<Element | null>): number | null {
  const [ancho, setAncho] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setAncho(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return ancho;
}
