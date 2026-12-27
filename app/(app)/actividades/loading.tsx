import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";
import { Cielo } from "@/components/layout/cielo";

import s from "@/components/actividades/pantalla.module.css";

/**
 * Silueta de /actividades: el MISMO cielo, la misma medida (`<Page>`), los
 * mismos títulos y las mismas cajas que la página (`page.tsx`), con sus altos:
 * los dos botones de la cabecera, «Esta semana» (tres cifras y una fila por
 * deporte), los filtros y las fichas del primer día. La tarjeta de «Carga» se
 * fue a Analítica el 14-nov y su hueco se quedó aquí hasta el 27-dic-2026.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className="flex max-w-[calc(var(--layout-chart-max)+40px)] flex-col gap-6" aria-busy="true">
            <header className={`cabecera-marca ${s.cabecera}`}>
              <h1 className={s.titular}>Actividades</h1>
              {/* Sobre la tinta de la cabecera el hueso es un velo de su propia letra. */}
              <div className="flex gap-2" aria-hidden>
                <span className={`${s.huecoDeCabecera} w-[152px]`} />
                <span className={`${s.huecoDeCabecera} w-[118px]`} />
              </div>
            </header>

            <section className="vidrio relleno-tarjeta">
              <div className={s.rotuloFila}>
                <h2 className="rotulo">Esta semana</h2>
                <Skeleton className="h-3 w-20" />
              </div>
              <div className="flex flex-col gap-4" aria-hidden>
                <div className="grid h-[74px] grid-cols-3 pt-[11px]">
                  {[0, 1, 2].map((i) => (
                    <div key={i}>
                      <Skeleton className="mt-1 h-2.5 w-14" />
                      <Skeleton className="mt-3 h-6 w-16" />
                    </div>
                  ))}
                </div>
                <div className="flex flex-col divide-y divide-[color:var(--color-border-subtle)]">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex flex-col gap-1.5 py-2.5">
                      <div className="flex h-6 items-center justify-between">
                        <Skeleton className="ml-1 h-3 w-24" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                      <Skeleton className="h-1.5 w-full rounded-full" />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section>
              <h2 className="rotulo">Actividades recientes</h2>
              <div className="mb-5 flex h-11 items-center gap-2 overflow-hidden" aria-hidden>
                {["w-[94px]", "w-[119px]", "w-[131px]"].map((ancho) => (
                  <Skeleton key={ancho} className={`h-10 shrink-0 rounded-[var(--radio-chip)] ${ancho}`} />
                ))}
              </div>
              <div className="flex flex-col gap-6" aria-hidden>
                {[0, 1].map((i) => (
                  <div key={i}>
                    <Skeleton className="mt-1 mb-3 h-[13px] w-44" />
                    <div className={`vidrio ${s.ficha}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Skeleton className="mt-0.5 h-4 w-44" />
                          <Skeleton className="mt-2.5 h-3 w-16" />
                        </div>
                        <Skeleton className="h-10 w-20" />
                      </div>
                      <div className="grid grid-cols-3">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((j) => (
                          <div key={j} className="h-[58.5px] pt-2.5">
                            <Skeleton className="h-2.5 w-14" />
                            <Skeleton className="mt-2 h-5 w-16" />
                          </div>
                        ))}
                      </div>
                      <Skeleton className="h-3 w-28" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <span className="sr-only" role="status">
            Cargando tus actividades…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
