import { Skeleton } from "@/components/ui/skeleton";
import { Page } from "@/components/layout/layouts";

import styles from "./hoy.module.css";

/**
 * Esqueleto de «Hoy». El diseño no dibuja este estado, pero es el PRIMERO que
 * ve un atleta en cada navegación.
 *
 * Su silueta es la de la pantalla, no una plantilla genérica: la cabecera de
 * Nexo (marca, fecha y saludo), la tira de SIETE días con la misma altura de
 * celda, la tarjeta de la sesión con su perfil, la rejilla de las 4 cifras de
 * la semana y tres filas de 60px. Las medidas están copiadas de `hoy.module.css`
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
        {/* Cabecera: marca + campana, fecha y saludo */}
        <div className={styles.cabecera}>
          <div className={styles.cabeceraFila}>
            <Skeleton className="h-[22px] w-16" />
            <Skeleton className="size-11 rounded-lg" />
          </div>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-1.5 h-8 w-44" />
        </div>

        {/* Tira de días */}
        <div className={styles.skelStrip}>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className={styles.skelDay}>
              <Skeleton className="h-3 w-6" />
              <Skeleton className="h-5 w-5" />
              <Skeleton className="size-1.5 rounded-full" />
            </div>
          ))}
        </div>

        {/* Tarjeta de la sesión */}
        <div className={styles.hero}>
          <div className={styles.heroInner}>
            <div className={styles.heroTop}>
              <Skeleton className="h-[18px] w-24" />
              <Skeleton className="ml-auto h-5 w-16" />
            </div>
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-12 w-full" />
            <div className={styles.heroActions}>
              <Skeleton className="h-12 flex-1 rounded-lg" />
              <Skeleton className="h-12 w-36 rounded-lg" />
            </div>
          </div>
        </div>

        {/* Esta semana: desde el 25-oct va tras el entreno, como en la pantalla */}
        <section>
          <div className={styles.sectionHead}>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-16" />
          </div>
          <div className={styles.stats}>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={styles.stat}>
                <Skeleton className="h-3 w-14" />
                <Skeleton className="mt-1 h-6 w-20" />
              </div>
            ))}
          </div>
        </section>

        {/* Resto de la semana */}
        <section>
          <div className={styles.sectionHead}>
            <Skeleton className="h-5 w-32" />
          </div>
          <div className={styles.list}>
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[60px] w-full rounded-none" />
            ))}
          </div>
        </section>
      </Page>
    </div>
  );
}
