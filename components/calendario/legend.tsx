import type { CSSProperties } from "react";

import { COMPLIANCE_LEGEND_ORDER, COMPLIANCE_SWATCH } from "./compliance";
import styles from "./calendario.module.css";

/**
 * Leyenda del calendario, en píldoras con su punto de color — el bloque que el
 * diseño pone justo debajo de la rejilla.
 *
 * Se genera desde `COMPLIANCE_SWATCH`, la MISMA fuente que colorea las barras
 * de las celdas: no hay una segunda lista que se pueda olvidar de actualizar.
 *
 * El diseño lista cinco estados; aquí van seis. El sexto es «Solo Strava»
 * (`unplanned`), que marca las actividades sincronizadas que no casaron con
 * ningún entreno. Su punto va RAYADO, igual que su barra en la celda, para que
 * se lea como «esto no estaba prescrito» y no como un estado más de
 * cumplimiento.
 */
export function Legend() {
  return (
    <div className={styles.legend}>
      {COMPLIANCE_LEGEND_ORDER.map((kind) => {
        const s = COMPLIANCE_SWATCH[kind];
        const loose = kind === "unplanned";
        return (
          <span
            key={kind}
            className={styles.pill}
            style={
              {
                "--pill-bg": s.tint,
                "--pill-ring": s.ring,
              } as CSSProperties
            }
          >
            <span
              className={`${styles.pillDot}${loose ? ` ${styles.pillDotLoose}` : ""}`}
              style={{ "--pill-color": s.color } as CSSProperties}
              aria-hidden
            />
            {s.label}
          </span>
        );
      })}
    </div>
  );
}
