import { Deck, Page } from "@/components/layout/layouts";
import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de /strava.
 *
 * NO ES PARTE DE LOS 5 FALLOS DEL ENCARGO — es una inconsistencia que salta a
 * la vista al arreglarlos: este esqueleto seguía en el `mx-auto w-full
 * max-w-3xl px-4 py-6` de ANTES del rediseño, mientras que `strava/page.tsx`
 * ya pinta con `<Page>` (tope de 1440px). Es EXACTAMENTE el fallo que la
 * propia auditoría documentó en `HALLAZGOS.md` §6 para el esqueleto global
 * (`app/(app)/loading.tsx`) y que `analitica/loading.tsx` ya corrigió: si el
 * esqueleto y la página no comparten la MISMA medida, el contenido da un
 * salto al llegar el dato — allí medían 96px de brinco; aquí, a 1440px de
 * ventana, el salto habría sido de 768px a 1376px de golpe.
 *
 * La silueta reproduce la forma REAL de la página (ver `strava/page.tsx`):
 * tarjeta de conexión, «Tus totales» + «Esta semana» en `<Deck>`, la tarjeta
 * de la curva PMC (con el mismo tope de 760px que la real — ver el `Card`
 * con `max-w-[...]` en `strava/page.tsx` — para que tampoco AHÍ salte nada al
 * cargar) y la lista de actividades.
 */
export default function Loading() {
  return (
    <Page>
      <Skeleton className="mb-6 h-8 w-32" />

      {/* Tarjeta de conexión */}
      <Skeleton className="mb-6 h-20 w-full rounded-xl" />

      {/* «Tus totales» + «Esta semana», en la misma rejilla de dos que usa
          la página real — así el esqueleto tampoco se equivoca de ancho de
          columna cuando SÍ hay `<Deck>`. */}
      <Deck className="mb-6">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </Deck>

      {/* Curva PMC — mismo tope que la tarjeta real (`--layout-chart-max` +
          el relleno de `CardContent`), para que el esqueleto no prometa una
          tarjeta más ancha de la que va a llegar. */}
      <Skeleton className="mb-3 h-4 w-48" />
      <Skeleton className="mb-6 h-56 w-full max-w-[calc(var(--layout-chart-max)+40px)] rounded-xl" />

      {/* Filtro por deporte + lista de actividades */}
      <Skeleton className="mb-3 h-4 w-40" />
      <div className="mb-4 flex gap-2">
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <div className="flex flex-col gap-3">
        <CardSkeleton rows={2} />
        <CardSkeleton rows={2} />
        <CardSkeleton rows={2} />
      </div>
    </Page>
  );
}
