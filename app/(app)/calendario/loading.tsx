import { MonthSkeleton } from "@/components/calendario/month-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "@/components/calendario/calendario.module.css";

/**
 * Estado de CARGA del calendario.
 *
 * Dibuja el mismo esqueleto que la pantalla real (7 columnas, celdas de 56px,
 * cabecera LUN…DOM): el anterior pintaba 8 columnas de 120px de alto y, al
 * llegar los datos, la pantalla daba un brinco de más de 300px.
 *
 * Es un estado NEUTRO a propósito: no dice ni «no tienes nada» ni «ha fallado
 * algo». Esos dos son estados distintos y los pinta `page.tsx`.
 */
export default function Loading() {
  return (
    <div className={styles.screen}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-1.5 h-7 w-40" />
        </div>
        <div className={styles.monthNav}>
          <Skeleton className="size-11 rounded-lg" />
          <Skeleton className="size-11 rounded-lg" />
        </div>
      </div>
      <MonthSkeleton />
      <span className="sr-only" role="status">
        Cargando el calendario…
      </span>
    </div>
  );
}
