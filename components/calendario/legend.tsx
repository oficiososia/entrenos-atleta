import type { CSSProperties } from "react";

import { COMPLIANCE_LEGEND_ORDER, COMPLIANCE_SWATCH } from "./compliance";
import styles from "./calendario.module.css";

/**
 * Leyenda del calendario: una línea de puntos de color con su nombre, debajo
 * de las semanas. Sin píldoras ni fondos: el color lo lleva el punto, como en
 * las fichas.
 *
 * Se genera desde `COMPLIANCE_SWATCH`, la MISMA fuente que colorea el estado
 * de cada ficha: no hay una segunda lista que se pueda olvidar de actualizar.
 *
 * «Sin plan» (`unplanned`) marca las actividades sincronizadas que no casaron
 * con ningún entreno. Su punto va RAYADO, igual que en la ficha, para que se
 * lea como «esto no estaba prescrito» y no como un estado más de cumplimiento.
 */
export function Legend() {
  return (
    <ul className={styles.legend} aria-label="Leyenda de colores">
      {COMPLIANCE_LEGEND_ORDER.map((kind) => {
        const s = COMPLIANCE_SWATCH[kind];
        const loose = kind === "unplanned";
        return (
          <li key={kind} className={styles.pill}>
            <span
              className={`${styles.pillDot}${loose ? ` ${styles.pillDotLoose}` : ""}`}
              style={{ "--pill-color": s.color } as CSSProperties}
              aria-hidden
            />
            {s.label}
          </li>
        );
      })}
    </ul>
  );
}
