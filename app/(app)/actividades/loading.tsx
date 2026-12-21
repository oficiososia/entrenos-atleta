import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";
import { Cielo } from "@/components/layout/cielo";

import s from "@/components/actividades/pantalla.module.css";

/**
 * Silueta de /actividades: el MISMO cielo, la misma medida (`<Page>`) y el
 * mismo título que la página (`page.tsx`), para que nada salte al llegar el
 * dato; debajo, en la misma columna (la de la PMC), los huecos de «Esta
 * semana» y «Carga», los filtros y tres fichas.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className="flex max-w-[calc(var(--layout-chart-max)+40px)] flex-col gap-6">
            <header className={`cabecera-marca ${s.cabecera}`}>
              <h1 className={s.titular}>Actividades</h1>
            </header>
            <Skeleton className="h-52 w-full rounded-[var(--radius-tarjeta)]" />
            <Skeleton className="h-72 w-full rounded-[var(--radius-tarjeta)]" />
            <div>
              <Skeleton className="mb-3 h-3 w-40" />
              <div className="mb-5 flex gap-2">
                <Skeleton className="h-11 w-20 rounded-full" />
                <Skeleton className="h-11 w-24 rounded-full" />
                <Skeleton className="h-11 w-24 rounded-full" />
                <Skeleton className="h-11 w-24 rounded-full" />
              </div>
              <div className="flex flex-col gap-3">
                <Skeleton className="h-36 w-full rounded-[var(--radius-tarjeta)]" />
                <Skeleton className="h-36 w-full rounded-[var(--radius-tarjeta)]" />
                <Skeleton className="h-36 w-full rounded-[var(--radius-tarjeta)]" />
              </div>
            </div>
          </div>
          <span className="sr-only" role="status">
            Cargando tus actividades…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
