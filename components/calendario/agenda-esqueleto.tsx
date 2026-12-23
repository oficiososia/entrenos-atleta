import { INICIALES } from "./labels";
import { TarjetaDeFormaEsqueleto } from "./tarjeta-de-forma";
import styles from "./agenda.module.css";

/**
 * La agenda mientras llega: la MISMA forma que la de verdad —título, fila
 * L–D, cinco semanas de casillas con su número y sus puntos, el asa, la lista
 * del día y «Tu forma»—, para que al llegar los datos nada salte. El paso a lo
 * de verdad es un fundido (`<Revelado>`, `components/layout/transiciones.tsx`).
 *
 * Neutro a propósito: no dice ni «no tienes nada» ni «ha fallado algo».
 */
export function AgendaEsqueleto() {
  return (
    <div className={styles.agenda} aria-hidden>
      <div className={styles.cabecera}>
        <div className={styles.barra} />
        <span className={`esqueleto ${styles.esqTitulo}`} />
        <span className={`esqueleto ${styles.esqChip}`} />
        <div className={styles.centinela} />
      </div>
      <div className={styles.pegajosa}>
        <div className={styles.semhdr}>
          {INICIALES.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </div>
      <div className={styles.rejillaWrap}>
        {Array.from({ length: 5 }, (_, fila) => (
          <div key={fila} className={styles.fila}>
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className={styles.celda}>
                <span className={`esqueleto ${styles.esqNumero}`} />
                <span className={`esqueleto ${styles.esqPuntos}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className={styles.asa}>
        <button type="button" tabIndex={-1} disabled>
          <i />
        </button>
      </div>
      <div className={styles.cuerpo}>
        <div>
          <div className={styles.secCabecera}>
            <span className={`esqueleto ${styles.esqLinea}`} style={{ width: "45%", height: 20 }} />
          </div>
          <span className={`esqueleto ${styles.esqLista}`} />
        </div>
        <TarjetaDeFormaEsqueleto />
      </div>
    </div>
  );
}
