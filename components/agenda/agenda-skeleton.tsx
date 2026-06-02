import { Skeleton } from "@/components/ui/skeleton";

import styles from "@/components/agenda/agenda.module.css";

/**
 * Skeleton mostrado mientras la query de `fetchMyAssignments` resuelve.
 * Reproduce de forma plausible la silueta del WeekStrip + HeroCard + 2-3 nodos
 * de timeline para minimizar CLS al hidratar el contenido real.
 */
export function AgendaSkeleton() {
  return (
    <>
      <section className={styles.panel} aria-hidden>
        <div className="flex items-baseline justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <Skeleton className="h-3 w-6" />
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-12 w-2.5" />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.focus} aria-hidden>
        <div className={styles.focusHead}>
          <Skeleton className="h-3 w-24" />
        </div>
        <div className={styles.hero}>
          <Skeleton className="mb-3 h-3 w-24" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="mt-3 h-3 w-full max-w-lg" />
          <div className="mt-5 flex gap-6">
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-5 w-16" />
            </div>
          </div>
        </div>
      </section>

      <div className={styles.timelineLabel}>
        <Skeleton className="h-3 w-32" />
      </div>
      <div className={styles.timeline} aria-hidden>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={styles.node}>
            <div className={styles.rail}>
              <span className={styles.railDot} />
              <span className={styles.railLine} />
            </div>
            <div className={styles.nodeBody}>
              <div className={styles.nodeHead}>
                <Skeleton className="h-4 w-20" />
              </div>
              <div className={styles.nodeItems}>
                <Skeleton className="h-14 w-full rounded-lg" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** Skeleton para el mini-PMC de home (Carga 28 días). */
export function MiniPmcSkeleton() {
  return (
    <section className={styles.panel} aria-hidden>
      <div className="mb-2 flex items-baseline justify-between">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-24 w-full" />
    </section>
  );
}
