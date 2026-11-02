import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";
import { Cielo } from "@/components/layout/cielo";

import styles from "@/components/actividades/actividades.module.css";
import s from "@/components/actividades/pantalla.module.css";

/**
 * Esqueleto del detalle de una actividad: el MISMO cielo y la misma medida
 * (`<Page>`) que la página, y sus mismas piezas en el mismo sitio —el
 * «‹ Actividades», el día en grande, la cabeza (`.cabeza`: el héroe y, en el
 * iPad, lo que lo acompaña a su lado) y la gráfica con el techo de 760px—,
 * para que nada salte al resolverse la carga.
 *
 * Va dentro de `.documento` (`actividades.module.css`) con las mismas
 * clases-gancho (`.volver`, `.acciones`, la de acciones última en el DOM): es
 * la MISMA regla de rejilla la que coloca el botón de intervals.icu arriba a
 * la derecha en escritorio en los dos sitios.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={styles.documento}>
            <Skeleton className={`-mt-3 mb-1 h-11 w-36 rounded-[var(--radius-md)] ${styles.volver}`} />
            <Skeleton className="mb-5 h-10 w-64 sm:h-11 sm:w-80" />
            <div className="flex flex-col gap-4">
              <div className={s.cabeza}>
                <Skeleton className="h-[300px] w-full rounded-[var(--radius-tarjeta)] sm:h-[250px]" />
                <div className={s.lado}>
                  <Skeleton className="h-[120px] w-full rounded-[var(--radius-tarjeta)]" />
                </div>
              </div>
              <Skeleton className={`h-[300px] w-full rounded-[var(--radius-tarjeta)] ${styles.grafica}`} />
            </div>
            <div className={`mt-4 flex flex-wrap items-center gap-2 lg:mt-0 ${styles.acciones}`}>
              <Skeleton className="h-11 w-48 rounded-full" />
            </div>
          </div>
          <span className="sr-only" role="status">
            Cargando la actividad…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
