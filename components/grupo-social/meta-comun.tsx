import { vistaDeMeta, type MetaLeida } from "@/lib/grupo-social/pantalla";

import styles from "./grupo.module.css";

/**
 * LA META COMÚN de la semana, en vidrio: la cifra grande de lo que lleva el
 * grupo y una barra cooperativa en `--meta` que se llena (todos suman, nadie
 * compite), con la marca de la meta. En un grupo pequeño la base no manda
 * cifras (dejarían entrever lo de cada uno): entonces la cifra grande es la
 * meta y solo se dice si se alcanzó (`vistaDeMeta`). La ve cualquier miembro,
 * consienta o no, pero solo cuenta a quien comparte.
 *
 * Del boceto queda fuera «Tú llevas 38 km»: la meta es de sesiones hechas
 * sobre las planificadas, sin kilómetros, y la base no manda lo de cada uno.
 */
export function MetaComun({ meta }: { meta: MetaLeida }) {
  const v = vistaDeMeta(meta);
  return (
    <section className="vidrio relleno-tarjeta" aria-labelledby="grupo-meta">
      <h2 id="grupo-meta" className="rotulo">
        Meta común · esta semana
      </h2>
      {v.tipo === "barra" ? (
        <>
          <div className={styles.metaFila}>
            <span className={styles.metaCifra}>
              {v.pct} %<span className={styles.metaDe}>de lo planificado</span>
            </span>
            <span className={styles.metaObjetivo}>{v.alcanzada ? "Meta conseguida" : `Meta ${v.meta} %`}</span>
          </div>
          <div
            className={styles.barra}
            role="meter"
            aria-label="Lo hecho por el grupo"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, v.pct)}
            aria-valuetext={v.texto}
          >
            <span className={styles.barraRelleno} style={{ width: `${Math.min(100, v.pct)}%` }} />
            <span className={styles.barraMarca} style={{ left: `${Math.min(100, v.meta)}%` }} aria-hidden />
          </div>
        </>
      ) : v.tipo === "sin_cifras" ? (
        <>
          {/* Sin cifras del grupo, la grande es la meta; a la derecha, si se llegó. */}
          <p className="sr-only">{v.texto}</p>
          <div className={styles.metaFila} aria-hidden>
            <span className={styles.metaCifra}>
              {v.meta} %<span className={styles.metaDe}>de lo planificado</span>
            </span>
            {v.alcanzada ? <span className={styles.sello}>Meta conseguida</span> : <span className={styles.metaObjetivo}>Es la meta</span>}
          </div>
        </>
      ) : (
        <p className={styles.metaTexto}>{v.texto}</p>
      )}
    </section>
  );
}
