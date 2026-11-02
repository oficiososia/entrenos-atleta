import type { CumplidoDelDeporte } from "@/lib/athlete/semana-del-calendario";

import { COMPLIANCE_SWATCH } from "./compliance";
import { DISCIPLINE_LABEL, EstadoDeCumplido } from "./dias";
import styles from "./semanas.module.css";

/**
 * semana-pasada.tsx — «La semana pasada» en la vista Semana de la semana EN
 * CURSO (Amanecer, «Calendario»): por deporte, lo hecho y el porcentaje de lo
 * previsto, con el mismo estado que cada entreno (`EstadoDeCumplido`). Las
 * cifras salen de `cumplidoPorDeporte` (puro); aquí solo se pintan. La
 * semana anterior se abre con la flecha ‹, como cualquier otra.
 */
export function SemanaPasada({ deportes }: { deportes: CumplidoDelDeporte[] }) {
  if (deportes.length === 0) return null;
  return (
    <section className={`vidrio ${styles.pasada}`} aria-labelledby="semana-pasada-titulo">
      <h2 id="semana-pasada-titulo" className="rotulo m-0">
        La semana pasada
      </h2>
      <ul className={styles.pasadaLista}>
        {deportes.map((d) => (
          <li key={d.deporte} className={styles.pasadaItem} data-disciplina={d.deporte}>
            <span className={styles.fichaRaya} aria-hidden />
            <span className={styles.pasadaTexto}>
              <span className={styles.pasadaNombre}>
                {DISCIPLINE_LABEL[d.deporte]} · {d.hecho}
              </span>
              {d.pct != null ? <span className={styles.pasadaPct}>{d.pct} % de lo previsto</span> : null}
            </span>
            <EstadoDeCumplido swatch={COMPLIANCE_SWATCH[d.estado]} tipo={d.estado} />
          </li>
        ))}
      </ul>
    </section>
  );
}
