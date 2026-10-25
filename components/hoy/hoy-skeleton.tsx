import { Skeleton } from "@/components/ui/skeleton";
import { Page } from "@/components/layout/layouts";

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
 *
 * Va en `<Page>` por la misma razón que la página: si el esqueleto y la
 * pantalla no comparten lienzo, al llegar el dato el contenido salta de sitio.
 * Eso ya pasó en esta app —`app/(app)/loading.tsx` usaba `max-w-3xl` para
 * cubrir cinco rutas que renderizan a `max-w-2xl`, y el salto medía 96px— y no
 * hace falta repetirlo aquí. El esqueleto NO reproduce el `<MainAside>` de
 * escritorio a propósito: dibujar dos columnas de siluetas para 200ms de
 * espera cuesta más de lo que ahorra, y el reflow que queda es de composición,
 * no de anchura.
 */
export function HoySkeleton() {
  return (
    // `aria-hidden` va en un envoltorio y no en `<Page>`: la primitiva solo
    // acepta `children` y `className`, y colarle atributos sueltos sería
    // empezar a ensancharle la API por la puerta de atrás. Un `<div>` de más
    // sin estilos no pinta un solo píxel.
    <div aria-hidden>
      <Page className={styles.body}>
        <div className={styles.pageHead}>
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-1 h-7 w-44" />
        </div>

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
        {/* Sin el rótulo «En foco»: con el día de hoy en foco ya no se pinta. */}
        <div>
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

        {/* Esta semana: desde el 25-oct va tras el entreno, como en la pantalla */}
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

        {/* Resto de la semana */}
        <div>
          <Skeleton className="mb-[11px] h-3 w-28" />
          <div className={styles.list}>
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[60px] w-full rounded-xl" />
            ))}
          </div>
        </div>
      </Page>
    </div>
  );
}
