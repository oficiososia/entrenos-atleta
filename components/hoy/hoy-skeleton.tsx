import { Skeleton } from "@/components/ui/skeleton";

import styles from "./hoy.module.css";

/**
 * Esqueleto de «Hoy». El diseño no dibuja este estado, pero es el PRIMERO que
 * ve un atleta en cada navegación.
 *
 * Su silueta es la de la pantalla, no una plantilla genérica: tarjeta de
 * semana con sus 4 KPIs, tira de SIETE días con la misma altura de celda,
 * hero y tres filas de 60px. Las medidas están copiadas de `hoy.module.css`
 * (misma altura de celda, mismo `gap`, mismos radios) para que al llegar el
 * dato no se mueva nada de sitio.
 *
 * Sustituye a `AgendaSkeleton` en esta pantalla: aquel reproducía la silueta
 * de la agenda vieja (timeline con raíl vertical), que ya no existe aquí.
 */
export function HoySkeleton() {
  return (
    <div className={styles.body} aria-hidden>
      <div className={styles.pageHead}>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-1 h-7 w-44" />
      </div>

      {/* Esta semana */}
      <section className={styles.weekCard}>
        <div className={styles.weekTop}>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className={styles.kpis}>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-20" />
          ))}
        </div>
        <div className={styles.tssBox}>
          <Skeleton className="h-4 w-48" />
          <div className={styles.tssTrack} />
        </div>
        <div className={styles.segments}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-2 flex-1 rounded-full" />
          ))}
        </div>
      </section>

      {/* Tira de días */}
      <div className={styles.skelStrip}>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className={styles.skelDay}>
            <Skeleton className="h-3 w-6" />
            <Skeleton className="size-[26px] rounded-full" />
            <Skeleton className="h-6 w-2" />
            <Skeleton className="h-3 w-7" />
          </div>
        ))}
      </div>

      {/* Hero */}
      <div>
        <Skeleton className="mb-[9px] h-3 w-28" />
        <div className={styles.hero}>
          <div className={styles.heroTop}>
            <Skeleton className="size-7 rounded-[9px]" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="mt-3 h-7 w-3/4" />
          <Skeleton className="mt-2 h-4 w-full" />
          <div className={styles.targets}>
            <div className={styles.target}>
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-1 h-5 w-16" />
            </div>
            <div className={styles.target}>
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-1 h-5 w-16" />
            </div>
          </div>
          <Skeleton className="mt-[14px] h-24 w-full" />
          <div className={styles.heroActions}>
            <Skeleton className="h-12 flex-1 rounded-xl" />
            <Skeleton className="h-12 w-20 rounded-xl" />
          </div>
        </div>
      </div>

      {/* Resto de la semana */}
      <div>
        <Skeleton className="mb-[11px] h-3 w-28" />
        <div className={styles.list}>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[60px] w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
