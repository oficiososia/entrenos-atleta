import type { CalendarComplianceKind } from "@/lib/athlete/calendar";

/**
 * Fuente ÚNICA de color y etiqueta por estado de cumplimiento en el
 * calendario. De aquí salen el punto y el texto del estado de cada ficha y el
 * punto de la leyenda — antes eran dos listas independientes que había que
 * sincronizar a mano, y cuando `--color-brand` pasó de naranja a violeta la
 * leyenda se desincronizó de la rejilla sin que fallara ningún test.
 *
 * Los cinco estados y sus nombres son los del prototipo
 * (`COMP_LABEL`/`COMP_COLOR` en `diseno/AtletaAppFull.dc.html`), y coinciden
 * uno a uno con lo que ya calcula `computeCompliance` en
 * `lib/athlete/calendar.ts`. No se inventa ningún estado nuevo.
 *
 * El sexto —`unplanned`, «Sin plan»— también está en el modelo del
 * prototipo (con tono `info`), aunque su array de leyenda solo pinte cinco.
 * Aquí sí se pinta: es lo que marca una actividad que no casó con
 * ningún entreno, y omitirla sería tirar datos reales en silencio.
 *
 * LOS VALORES SON CUSTOM PROPERTIES, NO CLASES DE TAILWIND. Tailwind v4
 * escanea el código FUENTE en busca de nombres de clase: una clase compuesta
 * en tiempo de ejecución (`text-[color:${x}]`) nunca llega a generarse y el
 * fallo es silencioso. Estas cadenas viajan por `style={{ "--bar-color": … }}`
 * y las resuelve el navegador, no el compilador.
 */
export interface ComplianceSwatch {
  label: string;
  /** El tono del chip de estado (`components/ui/badge.tsx`) que le toca. */
  tone: "success" | "warning" | "offrange" | "danger" | "info" | "default";
  /**
   * Barra de la celda y punto de la leyenda. Es lo ÚNICO que transmite el
   * estado en la rejilla, así que WCAG 1.4.11 le exige 3:1 contra el fondo y
   * el token que toca es la familia `--color-*-text`, no la `--color-*`.
   *
   * Medido con aritmética sRGB (no con el canvas, que devuelve 21:1 falso
   * cuando Chromium rechaza el color): en CLARO, `--color-success` da 2.28:1
   * sobre `--color-surface`, `--color-warning` 2.15:1 y `--color-offrange`
   * 2.80:1 — los tres FALLAN. Son colores pensados para RELLENAR con tinta
   * oscura encima, no para pintar una barra de 4px sobre blanco. La familia
   * `-text` está calibrada justo para eso: 5.63 / 5.52 / 5.52 / 6.32 / 5.57
   * sobre `--color-surface` en claro y 7.78 / 8.25 / 6.32 / 6.02 / 6.17 en
   * oscuro (donde varias ramas valen literalmente el mismo hex que la base,
   * porque ahí sí pasaban).
   */
  color: string;
}

export const COMPLIANCE_SWATCH: Record<
  CalendarComplianceKind,
  ComplianceSwatch
> = {
  ok: {
    tone: "success",
    label: "Cumplido",
    color: "var(--color-success-text)",
  },
  partial: {
    tone: "warning",
    label: "Parcial",
    color: "var(--color-warning-text)",
  },
  off: {
    tone: "offrange",
    label: "Fuera de rango",
    color: "var(--color-offrange-text)",
  },
  missed: {
    tone: "danger",
    label: "No realizado",
    color: "var(--color-danger-text)",
  },
  /**
   * Pasó y no nos ha llegado NADA suyo de ese día (ninguna fuente): no se sabe
   * si lo hizo. Gris como lo pendiente, con su rótulo (`lib/actividades/hecho-del-dia.ts`).
   */
  "sin-dato": {
    tone: "default",
    label: "Sin datos",
    color: "var(--color-fg-subtle)",
  },
  /**
   * El prototipo pinta «pendiente» con `var(--border)`. Como barra de estado
   * eso es un elemento gráfico que transmite información y WCAG 1.4.11 le pide
   * 3:1 contra el fondo: `--color-border` da 1.15:1 en claro y 1.70:1 en
   * oscuro. `--color-fg-subtle` está medido en globals.css contra las TRES
   * superficies (5.28 / 4.81 / 5.06 en claro; 5.89 / 4.95 / 6.61 en oscuro) y
   * sigue siendo el gris más apagado de la paleta, que es lo que el estado
   * pide comunicar.
   */
  pending: {
    tone: "default",
    label: "Pendiente",
    color: "var(--color-fg-subtle)",
  },
  unplanned: {
    tone: "info",
    label: "Sin plan",
    color: "var(--color-info-text)",
  },
};

/** Orden de la leyenda: los cinco del diseño y, al final, «Sin plan». */
export const COMPLIANCE_LEGEND_ORDER: CalendarComplianceKind[] = [
  "ok",
  "partial",
  "off",
  "missed",
  "sin-dato",
  "pending",
  "unplanned",
];

/**
 * Rango de prioridad para el estado «dominante» de una celda: es el que tiñe
 * el borde lateral cuando el día tiene varias sesiones. Gana lo que más
 * necesita la atención del atleta, no lo primero de la lista.
 */
export const COMPLIANCE_PRIORITY: Record<CalendarComplianceKind, number> = {
  off: 5,
  missed: 4,
  "sin-dato": 1,
  partial: 3,
  unplanned: 2,
  ok: 1,
  pending: 0,
};
