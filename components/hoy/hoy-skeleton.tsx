import { Skeleton } from "@/components/ui/skeleton";
import { TiraDeDiasEsqueleto } from "@/components/calendario/tira-de-dias";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";

import styles from "./hoy.module.css";

/**
 * Esqueleto de «Hoy». El diseño no dibuja este estado, pero es el PRIMERO que
 * ve un atleta en cada navegación.
 *
 * Su silueta es la de la pantalla, no una plantilla genérica: el cielo de
 * Amanecer con la cabecera (marca, fecha y saludo grande), la tira de SIETE
 * días con la misma altura de celda, la tarjeta de vidrio de la sesión con su
 * perfil y la rejilla de accesos de 56px. Las medidas están copiadas de `hoy.module.css`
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
        {/* El cielo y la cabecera: marca + campana, fecha y saludo grande. */}
        <Cielo alto="largo" />
        <div className={styles.cabecera}>
          <div className={styles.cabeceraFila}>
            <Skeleton className="h-[22px] w-16" />
            <Skeleton className="size-11 rounded-full" />
          </div>
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-2 h-10 w-56" />
        </div>

        {/* Tira de días: la misma silueta que en el Calendario. */}
        <TiraDeDiasEsqueleto />

        {/* Tarjeta de la sesión: disciplina, título, cifras, perfil y «Hecho». */}
        <div className={`vidrio ${styles.hero}`}>
          <div className={styles.heroTop}>
            <Skeleton className="h-[18px] w-24" />
            <Skeleton className="ml-auto h-5 w-16" />
          </div>
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-[54px] w-full" />
          <div className={styles.heroActions} data-principal>
            <Skeleton className="h-[52px] w-full rounded-full" />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>

        {/* Los accesos (el reloj, dónde entrenar) y el panel: «Esta semana»
            con su alto (`.panelEsperando`, el mismo hueco de su <Suspense>). */}
        <div className={styles.accesos}>
          {Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className={`h-14 w-full ${styles.skelAcceso}`} />
          ))}
        </div>
        <div className={`vidrio ${styles.panelEsperando}`} />
      </Page>
    </div>
  );
}
