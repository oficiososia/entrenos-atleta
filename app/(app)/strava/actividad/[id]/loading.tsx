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
 */
export default function Loading() {
  return (
    <Page>
      <Skeleton className="mb-4 h-4 w-24" />
      <Skeleton className="mb-6 h-32 w-full" />
      {/* El mapa: 460px de alto en escritorio, que es a lo que
          `activity-map.tsx` lo sube a partir de 1024px. En el teléfono se queda
          en los 200 de siempre. */}
      <Skeleton className="mb-6 h-[200px] w-full lg:h-[460px]" />
      {/* Las fichas-dato. `.rejillaFichas` pinta exactamente lo que pintaba el
          `grid grid-cols-2 gap-3 sm:grid-cols-4` que había aquí (dos columnas y
          12px de hueco en el teléfono, cuatro desde 640) y además se
          auto-regula sobre 220px a partir de 1024, que es como se reparte el
          muro de fichas de la página. */}
      <div className={`mb-6 ${styles.rejillaFichas}`}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      {/* La gráfica de series, con el mismo techo de 760px que tendrá cuando
          llegue: sin él, el hueco reservado sería casi el doble de ancho que el
          dibujo que viene detrás. */}
      <Skeleton className={`h-[300px] w-full ${styles.grafica}`} />
    </Page>
  );
}
