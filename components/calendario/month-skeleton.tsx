import { WEEKDAYS } from "./labels";
import styles from "./calendario.module.css";

/**
 * Esqueleto de la rejilla mientras el mes viaja desde el servidor.
 *
 * Reproduce la MISMA rejilla (mismo número de columnas, mismo `--touch`,
 * mismo alto de fila) para que al llegar los datos no salte nada. El
 * esqueleto anterior dibujaba 8 columnas de 120px de alto: la pantalla daba
 * un brinco de más de 300px al resolverse.
 */
export function MonthSkeleton({ weeks = 5 }: { weeks?: number }) {
  return (
    <div className={styles.monthWrap}>
      <div className={styles.monthScroll}>
        <div className={styles.month} aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w} className={styles.wd}>
              {w}
            </span>
          ))}
          {Array.from({ length: weeks * 7 }).map((_, i) => (
            <span key={i} className={styles.skelCell} />
          ))}
        </div>
      </div>
    </div>
  );
}
