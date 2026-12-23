import { AgendaEsqueleto } from "@/components/calendario/agenda-esqueleto";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import styles from "@/components/calendario/agenda.module.css";

/**
 * Estado de CARGA del calendario: la agenda con su misma forma (título, fila
 * L–D, cinco semanas de casillas, el asa, el día y «Tu forma»), en la misma
 * `<Page className={styles.pagina}>` que pinta `page.tsx`, para que al llegar
 * los datos nada salte. Es NEUTRO a propósito: ni «no tienes nada» ni «ha
 * fallado algo»; esos dos los pinta `page.tsx`.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Page className={styles.pagina}>
        {/* Sin saber el mes (no hay `searchParams` aquí): las cinco semanas
            más comunes. El relevo de cada cambio de mes lleva las suyas. */}
        <AgendaEsqueleto />
      </Page>
    </Pantalla>
  );
}
