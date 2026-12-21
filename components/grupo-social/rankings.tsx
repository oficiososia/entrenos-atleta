import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import type { FilaRanking } from "@/lib/grupo-social/contrato";
import { tarjetasDeRanking, type PuestoEnTarjeta } from "@/lib/grupo-social/rankings";

import styles from "./grupo.module.css";

/**
 * LOS RANKINGS de la semana en un carrusel de tarjetas de vidrio, con TU
 * fila resaltada en latón y el primero en oro (se reinician el
 * lunes): Constancia, Racha, Mejora, El que más anima y Horas —la única
 * absoluta, la última—. Cada tarjeta enseña el podio (3, con empates) y TU
 * puesto, nunca la cola: varios rankings = varios ganadores distintos, que es
 * lo que motiva al resto. El orden y los textos son `rankings.ts` (ESPEJO).
 *
 * El carrusel es la fila común `<DesplazableHorizontal>` (pulido 9-nov, B-01):
 * desvanece el borde y pone flecha por donde quedan rankings, también en el
 * iPad táctil. Con ratón en pantalla ancha, todas en rejilla (sin flechas:
 * no hay nada fuera).
 */

function Puesto({ p }: { p: PuestoEnTarjeta }) {
  return (
    <li className={styles.puesto} data-puesto={p.puesto} data-mio={p.esMio}>
      <span className={styles.puestoNumero} aria-label={`Puesto ${p.puesto}`}>
        {p.puesto}
      </span>
      <span className={styles.puestoNombre}>{p.esMio ? `${p.nombre} (tú)` : p.nombre}</span>
      <span className={styles.puestoValor}>{p.texto}</span>
    </li>
  );
}

export function Rankings({ filas }: { filas: FilaRanking[] }) {
  const tarjetas = tarjetasDeRanking(filas);
  // Nadie puntúa aún en ninguno (lunes, o un grupo sin entrenos): una línea en
  // vez de un carrusel de tarjetas que repiten «Aún nadie esta semana».
  if (tarjetas.every((t) => t.podio.length === 0)) {
    return (
      <section className="vidrio relleno-tarjeta" aria-labelledby="grupo-rankings">
        <h2 id="grupo-rankings" className="rotulo">
          Rankings de la semana
        </h2>
        <p className={styles.vacio}>Aún nadie puntúa esta semana.</p>
      </section>
    );
  }
  return (
    <section className={styles.seccion} aria-labelledby="grupo-rankings">
      <h2 id="grupo-rankings" className={`rotulo ${styles.rotuloSuelto}`}>
        Rankings de la semana
      </h2>
      <DesplazableHorizontal
        etiqueta="Rankings de la semana"
        anteriores="Ver rankings anteriores"
        siguientes="Ver más rankings"
        clasePista={styles.carrusel}
      >
        {tarjetas.map((t) => (
          <article key={t.clave} className={`vidrio relleno-tarjeta ${styles.ranking}`} aria-label={t.nombre}>
            <div>
              <h3 className={styles.rankingNombre}>{t.nombre}</h3>
              <p className={styles.rankingDesc}>{t.descripcion}</p>
            </div>
            {t.podio.length === 0 ? (
              <p className={styles.vacio}>Aún nadie esta semana.</p>
            ) : (
              <ol className={styles.podio}>
                {t.podio.map((p) => (
                  <Puesto key={p.athleteId} p={p} />
                ))}
              </ol>
            )}
            {t.tuPuesto ? (
              <ol className={`${styles.podio} ${styles.tuPuesto}`} aria-label="Tu puesto">
                <Puesto p={t.tuPuesto} />
              </ol>
            ) : !t.enElPodio && t.podio.length > 0 ? (
              <p className={`${styles.vacio} ${styles.tuPuesto}`}>Aún no puntúas en este.</p>
            ) : null}
          </article>
        ))}
      </DesplazableHorizontal>
    </section>
  );
}
