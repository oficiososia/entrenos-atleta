import { Medal } from "lucide-react";

import type { Vitrina as DatosVitrina } from "@/lib/grupo-social/vitrina";

import styles from "./grupo.module.css";

/**
 * MIS INSIGNIAS: las ganadas (con cuántas veces, si se repiten), las que ya
 * ha conseguido y el cron de la noche aún no le ha dado («en camino»), y lo
 * que le falta para las próximas. Es suya: se ve consienta o no compartirlas
 * con el grupo. El cálculo es `lib/grupo-social/vitrina.ts`.
 */
export function Vitrina({ vitrina, seriesFallo }: { vitrina: DatosVitrina; seriesFallo: boolean }) {
  const { ganadas, enCamino, proximas } = vitrina;
  return (
    <section className={styles.seccion} aria-labelledby="grupo-insignias">
      <h2 id="grupo-insignias" className={styles.rotulo}>
        Mis insignias
      </h2>

      {ganadas.length === 0 && enCamino.length === 0 ? (
        <p className={styles.textoSuave}>Aún no tienes ninguna. La primera llega al cumplir una semana de tu plan.</p>
      ) : (
        <ul className={styles.vitrina}>
          {enCamino.map((i) => (
            <li key={`c-${i.titulo}`} className={`${styles.tarjeta} ${styles.insignia}`} data-estado="en-camino">
              <span className={styles.medalla} aria-hidden>
                <Medal className="size-5" />
              </span>
              <p className={styles.insigniaTitulo}>{i.titulo}</p>
              <p className={styles.insigniaDetalle}>Conseguida. Se suma a tu vitrina esta noche.</p>
            </li>
          ))}
          {ganadas.map((i) => (
            <li key={`g-${i.titulo}`} className={`${styles.tarjeta} ${styles.insignia}`}>
              <span className={styles.medalla} aria-hidden>
                <Medal className="size-5" />
              </span>
              <p className={styles.insigniaTitulo}>{i.titulo}</p>
              <p className={styles.insigniaDetalle}>{i.descripcion}</p>
              {i.veces > 1 ? <span className={styles.veces}>×{i.veces}</span> : null}
            </li>
          ))}
        </ul>
      )}

      {seriesFallo ? (
        <p className={styles.textoSuave} role="status">
          No se pudo calcular lo que te falta para las próximas. Recarga la página.
        </p>
      ) : proximas.length > 0 ? (
        <>
          <h3 className={styles.rotulo}>Próximas</h3>
          <ul className={styles.vitrina}>
            {proximas.map((p) => (
              <li key={`p-${p.titulo}`} className={`${styles.tarjeta} ${styles.insignia}`}>
                <p className={styles.insigniaTitulo}>{p.titulo}</p>
                <p className={styles.insigniaDetalle}>{p.progreso}</p>
                <div
                  className={styles.progreso}
                  role="meter"
                  aria-label={p.titulo}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(p.fraccion * 100)}
                >
                  <div className={styles.progresoRelleno} style={{ width: `${Math.round(p.fraccion * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
