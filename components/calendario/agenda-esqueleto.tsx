import { CabeceraGrande } from "@/components/layout/cabecera-grande";

import { INICIALES } from "./labels";
import { TarjetaDeFormaEsqueleto } from "@/components/forma/tarjeta-de-forma";
import styles from "./agenda.module.css";

/**
 * La agenda mientras llega: la MISMA forma que la de verdad —título, fila
 * L–D, cinco semanas de casillas con su número y sus puntos, el asa, la lista
 * del día y «Tu forma»—, para que al llegar los datos nada salte. El paso a lo
 * de verdad es un fundido (`<Revelado>`, `components/layout/transiciones.tsx`).
 *
 * Neutro a propósito: no dice ni «no tienes nada» ni «ha fallado algo». Lleva
 * su «Cargando el calendario…» para el lector: también cuando es el relevo de
 * un cambio de mes, no solo en `loading.tsx`. `filas` = las semanas del mes
 * que llega (4, 5 o 6; 1 en el modo semana), para que nada salte.
 */
export function AgendaEsqueleto({ filas = 5 }: { filas?: number }) {
  return (
    <>
    <span className="sr-only" role="status">
      Cargando el calendario…
    </span>
    <div className={styles.agenda} aria-hidden>
      <div className={styles.cabecera}>
        {/* La cabecera compartida, con huesos en el título y el subtítulo. */}
        <CabeceraGrande
          titulo={<span className={`esqueleto ${styles.esqTitulo}`} />}
          subtitulo={<span className={`esqueleto ${styles.esqSubtitulo}`} />}
          conBarra={false}
        >
          {/* La fila de la carrera está siempre (con carrera o con «Añade tu carrera objetivo»). */}
          <span className={`esqueleto ${styles.esqChip}`} />
          <div className={styles.centinela} />
        </CabeceraGrande>
      </div>
      <div className={styles.pegajosa}>
        <div className={styles.semhdr}>
          {INICIALES.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </div>
      <div className={styles.rejillaWrap}>
        {Array.from({ length: filas }, (_, fila) => (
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
        <div className={styles.asaFalsa}>
          <i />
        </div>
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
    </>
  );
}
