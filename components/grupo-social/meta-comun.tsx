import type { FilaMeta } from "@/lib/grupo-social/contrato";
import { vistaDeMeta } from "@/lib/grupo-social/pantalla";

import styles from "./grupo.module.css";

/**
 * LA META COMÚN de la semana: una barra cooperativa (todos suman, nadie
 * compite), con la marca de la meta. En un grupo pequeño la base no manda
 * cifras (dejarían entrever lo de cada uno): entonces solo se dice si se
 * alcanzó (`vistaDeMeta`). La ve cualquier miembro, consienta o no.
 */
export function MetaComun({ meta }: { meta: FilaMeta }) {
  const v = vistaDeMeta(meta);
  return (
    <section className={styles.seccion} aria-labelledby="grupo-meta">
      <h2 id="grupo-meta" className={styles.rotulo}>
        Meta del grupo esta semana
      </h2>
      <div className={`${styles.tarjeta} ${styles.meta}`}>
        {v.tipo === "barra" ? (
          <>
            <p className={styles.metaTexto}>
              El grupo lleva el <span className={styles.metaCifra}>{v.pct} %</span> de lo planificado
              {v.alcanzada ? ". Meta conseguida." : <>, meta <span className={styles.metaCifra}>{v.meta} %</span>.</>}
            </p>
            <div
              className={styles.barra}
              role="meter"
              aria-label="Lo hecho por el grupo"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, v.pct)}
              aria-valuetext={v.texto}
            >
              <span
                className={styles.barraRelleno}
                data-alcanzada={v.alcanzada}
                style={{ width: `${Math.min(100, v.pct)}%` }}
              />
              <span className={styles.barraMarca} style={{ left: `${Math.min(100, v.meta)}%` }} aria-hidden />
            </div>
          </>
        ) : v.tipo === "sin_cifras" ? (
          <>
            <p className={styles.metaTexto}>{v.texto}</p>
            {v.alcanzada ? <span className={styles.sello}>Meta conseguida</span> : null}
          </>
        ) : (
          <p className={styles.metaTexto}>{v.texto}</p>
        )}
      </div>
    </section>
  );
}
