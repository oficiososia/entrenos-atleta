import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import {
  CLASE_LISTA,
  CLASE_ROTULO,
  FilaDeAjustesEsqueleto,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFormulario as pf,
} from "@/components/cuenta/lista-de-ajustes";
import v from "@/components/cuenta/subpantallas.module.css";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de `/ajustes/mejora`, con la MISMA forma que la pantalla
 * (`components/sugerencias/formulario-de-mejora.tsx`): la cabecera, «Qué es»
 * con el hueco del segmentado (44), la tarjeta con el bloque del texto (su
 * etiqueta, el área de 132 y el contador) y la fila de la pantalla, el botón
 * del pie (48) y «Las que has mandado» con el alto de su tarjeta vacía, que
 * es lo que casi siempre llega.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes volver titulo="Mandar una mejora" descripcion="¿Algo falla o se te ocurre algo? Cuéntalo." />
          <GruposDeAjustes>
            <section className="min-w-0">
              <h2 className={CLASE_ROTULO}>Qué es</h2>
              <Skeleton className="h-[46px] w-full rounded-[var(--radio-segmentado)]" />
            </section>
            <GrupoDeAjustes id="mejora-detalle-cargando">
              <div className={pf.bloque} aria-hidden>
                <span className="flex h-[22px] items-center">
                  <Skeleton className="h-[13px] w-32" />
                </span>
                <div className="h-[132px]" />
                <div className={v.bajoElArea} />
              </div>
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="38%" />
            </GrupoDeAjustes>
            <div className={pf.acciones} aria-hidden>
              <Skeleton className="h-12 w-full rounded-[var(--radio-boton)]" />
              <p className={pf.estado} />
            </div>
            <section className="min-w-0 pt-2">
              <h2 className={CLASE_ROTULO}>Las que has mandado</h2>
              <div className={CLASE_LISTA} aria-hidden>
                <div className={v.vacio}>
                  <span className="flex h-[22px] items-center">
                    <Skeleton className="h-[13px] w-52 max-w-full" />
                  </span>
                  <span className="flex h-5 items-center">
                    <Skeleton className="h-[11px] w-full" />
                  </span>
                  <span className="flex h-5 items-center">
                    <Skeleton className="h-[11px] w-2/5" />
                  </span>
                </div>
              </div>
            </section>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
