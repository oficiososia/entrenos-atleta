import type { CSSProperties } from "react";

import styles from "./hoy.module.css";

/**
 * EL ANILLO DE LA SEMANA (Amanecer, 2-nov-2026): lo hecho de lo previsto, que
 * se llena al llegar con el degradado de las metas (`--meta`) sobre un carril
 * apagado. Dentro, el tanto por ciento redondeado. Lo pinta «Esta semana»
 * (`panel-semana.tsx`) con la medida que haya elegido (tiempo, distancia o
 * TSS).
 *
 * `proporcion` va de 0 a 1 (se recorta: pasarse del plan llena el anillo, y el
 * número de dentro dice cuánto). `null` = sin dato de lo hecho: el carril
 * vacío y una raya, no un «0 %» que afirmaría algo.
 *
 * Decorativo para el lector de pantalla: la cifra de al lado («2:50 de 6:10
 * h») ya lo dice entero.
 */
export function AnilloDeLaSemana({ proporcion }: { proporcion: number | null }) {
  const lleno = proporcion == null ? 0 : Math.min(1, Math.max(0, proporcion));
  return (
    <span className={styles.anillo} style={{ "--valor": lleno } as CSSProperties} aria-hidden>
      <span className={styles.anilloLleno} />
      <span className={styles.anilloPorcentaje}>
        {proporcion == null ? "—" : `${Math.round(proporcion * 100)} %`}
      </span>
    </span>
  );
}
