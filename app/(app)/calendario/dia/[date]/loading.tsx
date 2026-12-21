import type { CSSProperties } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { Cielo } from "@/components/layout/cielo";
import styles from "@/components/assignment-card.module.css";

/**
 * Estado de CARGA del detalle de un día.
 *
 * Sin este fichero heredaba el de `calendario/loading.tsx`: al entrar en un día
 * se veía un instante el esqueleto de la SEMANA (cabecera con flechas, selector
 * y lista de días) deslizándose como si fuera el detalle. Aquí, la forma de lo
 * que pinta `page.tsx`, sobre el mismo cielo: el «‹ Calendario», el título con
 * la fecha y la pila de la sesión (`.sesion` de `assignment-card.module.css`:
 * en el iPad en horizontal, el héroe y el «Hecho» a la izquierda y los pasos a
 * la derecha), con la silueta de las tarjetas de vidrio.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          {/* El mismo marco que la página (cabecera de marca, 21-dic): al
              resolverse no salta nada. */}
          <div className="cabecera-marca mb-5 px-[18px] pt-5 pb-[18px]" aria-hidden>
            <Skeleton className="-mt-3 mb-1 h-11 w-32 rounded-[var(--radius-md)] opacity-40" />
            <Skeleton className="h-9 w-64 opacity-40 sm:h-10" />
          </div>
          <div className={styles.sesion} style={{ "--filas": 2 } as CSSProperties}>
            <Skeleton className="h-[300px] rounded-[var(--radius-tarjeta)]" />
            <Skeleton className={`h-[240px] rounded-[var(--radius-tarjeta)] ${styles.pasos}`} />
            <Skeleton className="h-[54px] rounded-full" />
          </div>
          <span className="sr-only" role="status">
            Cargando el día…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
