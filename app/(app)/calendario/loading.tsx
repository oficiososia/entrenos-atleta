import { VistaSemanaSkeleton } from "@/components/calendario/vista-semana";
import { Skeleton } from "@/components/ui/skeleton";
import { Page } from "@/components/layout/layouts";
import styles from "@/components/calendario/calendario.module.css";
import { Pantalla } from "@/components/layout/transiciones";
import { Cielo } from "@/components/layout/cielo";

/**
 * Estado de CARGA del calendario.
 *
 * Dibuja el mismo esqueleto que la vista de POR DEFECTO, la Semana, sobre el
 * mismo cielo (`VistaSemanaSkeleton`: la tira, la lista de días y la tarjeta
 * de volumen; en escritorio, en dos columnas), para que al llegar los datos no
 * salte nada. La
 * vista Mes, que se pide a propósito, carga con este mismo esqueleto.
 *
 * Es un estado NEUTRO a propósito: no dice ni «no tienes nada» ni «ha fallado
 * algo». Esos dos son estados distintos y los pinta `page.tsx`.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ VA DENTRO DE `<Page>` DESDE EL REDISEÑO POR ANCHOS
 * ─────────────────────────────────────────────────────────────────────────
 * Este fichero quedó fuera de la pasada grande del rediseño (la que tocó
 * `objetivos/loading.tsx`, `zonas/loading.tsx` y las demás) porque en aquel
 * momento `calendario/page.tsx` todavía no envolvía en `<Page>`. Desde que lo
 * hace —`<Page className={styles.screen}>`, no un `<div>` a secas—, `.screen`
 * dejó de traer su propio relleno por encima de 640px: ese relleno ahora lo
 * pone `<Page>` (16 → 24 → 32px lateral, tope de 1440px centrado) y `.screen`
 * solo aporta la columna flex, tal como documenta su propio comentario en
 * `calendario.module.css`. Un `<div className={styles.screen}>` suelto, como
 * había aquí, se quedaba SIN relleno lateral y SIN tope de ancho en tablet y
 * escritorio — no es que se pareciera poco a la pantalla real, es que no
 * tenía ninguno de los dos frenos que la pantalla real sí tiene.
 *
 * `<Page className={styles.screen}>` es exactamente lo que pinta `page.tsx`,
 * clase por clase: las dos reglas conviven en el mismo elemento (`cn` las
 * concatena, no hay conflicto de especificidad porque son nombres distintos)
 * y así el esqueleto no puede desincronizarse de la pantalla que sustituye.
 *
 * A 390px no se mueve un píxel: el bloque `@media (max-width: 639.98px)` de
 * `calendario.module.css` CLAVA el `padding: 12px 16px 8px` sobre
 * `.screen.screen`, con la especificidad doblada a propósito para ganarle a
 * `.page` venga en el orden que venga el CSS de Turbopack. `<Page>` no pinta
 * nada nuevo por debajo de 640: sigue siendo un no-op ahí.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page className={styles.screen}>
          <div className={`cabecera-marca ${styles.head}`}>
            <div className={styles.headText}>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-2 h-9 w-44" />
            </div>
            <div className={styles.monthNav}>
              <Skeleton className="size-11 rounded-full" />
              <Skeleton className="size-11 rounded-full" />
            </div>
          </div>
          <Skeleton className={`h-[50px] rounded-full ${styles.selectorVista}`} />
          <VistaSemanaSkeleton />
          <span className="sr-only" role="status">
            Cargando el calendario…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
