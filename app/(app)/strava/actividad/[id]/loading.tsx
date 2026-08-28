import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";

import styles from "@/components/strava/strava.module.css";

/**
 * Esqueleto de carga del detalle de una actividad.
 *
 * Su trabajo es reservar el sitio que va a ocupar la pantalla de verdad, y eso
 * solo funciona si mide LO MISMO que ella. Cuando no coincide, el contenido
 * pega un salto al terminar de cargar — el mismo fallo que la auditoría midió
 * en `app/(app)/loading.tsx`, donde un `max-w-3xl` cubría cinco rutas que
 * renderizan a `max-w-2xl` y el contenido encogía 96px de golpe.
 *
 * De ahí que aquí no haya ni un `max-w-*` ni una rejilla escritas a mano: el
 * lienzo lo pone `<Page>` (el mismo que la página) y la rejilla de fichas sale
 * de `.rejillaFichas` (el mismo fichero que usa la página), así que las dos
 * cambian a la vez o no cambian.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ TAMBIÉN ENVUELVE EN `.documento`
 * ─────────────────────────────────────────────────────────────────────────
 * La página real no cuelga sus piezas sueltas de `<Page>`: las mete dentro de
 * `.documento` (`strava.module.css`), que en escritorio abre una PRIMERA FILA
 * de dos huecos — «Volver» a la izquierda y los botones «Ver en Strava» /
 * «Re-sincronizar» a la derecha — y deja el resto del documento a fila entera
 * debajo. Los botones de acción viven AL FINAL del DOM en los dos casos (el
 * pulgar los alcanza ahí en el teléfono) y es la propia rejilla de
 * `.documento` la que los sube arriba a la derecha a partir de 1024px sin
 * moverlos de sitio en el árbol. Sin `.documento` este esqueleto los pintaría
 * debajo de la gráfica también en escritorio, que es justo donde la pantalla
 * real ya NO los pone desde que se corrigió el defecto medido en
 * `HALLAZGOS.md` §3 (el detalle de actividad recibía menos estructura en
 * monitor que en teléfono).
 *
 * Las dos piezas llevan las mismas clases-gancho que usa la página
 * (`.volver`, `.acciones`) y en el mismo lugar del DOM —la de acciones,
 * última—, así que es la MISMA regla de rejilla la que las coloca en los dos
 * sitios; no hay una copia de la posición que pueda desincronizarse.
 *
 * Por debajo de 1024px `.documento` es un no-op (`display: block`): las dos
 * piezas quedan donde las deja el flujo normal —arriba y al final—, que es
 * donde ya estaban antes de que existiera este bloque.
 */
export default function Loading() {
  return (
    <Page>
      <div className={styles.documento}>
        <Skeleton className={`mb-4 h-4 w-24 ${styles.volver}`} />
        <Skeleton className="mb-6 h-32 w-full" />
        {/* El mapa: 460px de alto en escritorio, que es a lo que
            `activity-map.tsx` lo sube a partir de 1024px. En el teléfono se queda
            en los 200 de siempre. */}
        <Skeleton className="mb-6 h-[200px] w-full lg:h-[460px]" />
        {/* Las fichas-dato. `.rejillaFichas` pinta exactamente lo que pintaba el
            `grid grid-cols-2 gap-3 sm:grid-cols-4` que había aquí (dos columnas y
            12px de hueco en el teléfono, cuatro desde 640) y además se
            auto-regula sobre 220px a partir de 1024, que es como se reparte el
            muro de fichas de la página — literalmente la misma línea de rejilla,
            según el propio comentario de `.fichas` en `strava.module.css`: «tiene
            que ser la misma línea para que el esqueleto de carga […] reserve el
            mismo hueco que este muro va a ocupar». */}
        <div className={`mb-6 ${styles.rejillaFichas}`}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
        {/* La gráfica de series, con el mismo techo de 760px que tendrá cuando
            llegue: sin él, el hueco reservado sería casi el doble de ancho que el
            dibujo que viene detrás. No lleva pareja de intervalos al lado
            (`.parejaSerie`): cuántos detecta el algoritmo —o si detecta
            alguno— es un DATO y no una regla de maqueta, y prometer una
            columna que buena parte de las actividades no rellena es el mismo
            error de CLS que `/zonas` ya corrigió dejando sin esqueleto a sus
            dos avisos condicionales. El ancho de la gráfica no depende de si
            esa columna existe o no: `.grafica` la capa sola a 760px. */}
        <Skeleton className={`mb-6 h-[300px] w-full ${styles.grafica}`} />
        {/* Acciones de pantalla — «Ver en Strava» y «Re-sincronizar», las dos
            SIEMPRE presentes. Van últimas en el DOM, como en la página real, y
            con la clase-gancho `.acciones`: `.documento` las sube a la fila 1,
            arriba a la derecha, a partir de 1024px. Los dos botones reales
            miden 44px a los tres anchos —ninguno usa el `sm:h-9` de
            `button.tsx`, a propósito, porque son la acción principal de la
            pantalla y no un control de formulario—. */}
        <div
          className={`flex flex-wrap items-center gap-2 ${styles.acciones}`}
        >
          <Skeleton className="h-11 w-40 rounded-md" />
          <Skeleton className="h-11 w-44 rounded-md" />
        </div>
      </div>
    </Page>
  );
}
