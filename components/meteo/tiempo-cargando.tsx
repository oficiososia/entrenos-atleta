import { CieloDeFondo } from "./cielo";
import styles from "./vista-del-tiempo.module.css";

/**
 * LA CARGA de «El tiempo» y de «Comparar» (sus `loading.tsx` y el `Suspense`
 * de `/tiempo/[fecha]`): el mismo cielo y la forma de lo que va a salir —la
 * cabecera grande, una tira y dos bloques—, para que la pantalla no salte de un
 * esqueleto gris de Nexo a un cielo azul. Sin hooks.
 */
export function TiempoCargando({ comparar = false }: { comparar?: boolean }) {
  return (
    <CieloDeFondo cielo={null}>
      <div className={styles.esperando} aria-hidden>
        <div className={styles.esperandoCabecera}>
          <span className={styles.esperandoPieza} style={{ width: 160, height: 34 }} />
          {!comparar && <span className={styles.esperandoPieza} style={{ width: 130, height: 110 }} />}
          {!comparar && <span className={styles.esperandoPieza} style={{ width: 180, height: 22 }} />}
        </div>
        <span className={styles.esperandoPieza} style={{ height: comparar ? 48 : 150 }} />
        <span className={styles.esperandoPieza} style={{ height: comparar ? 420 : 380 }} />
      </div>
      <span className="sr-only" role="status">
        Cargando el tiempo…
      </span>
    </CieloDeFondo>
  );
}
