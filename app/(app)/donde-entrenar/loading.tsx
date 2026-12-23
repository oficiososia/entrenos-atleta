import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import {
  CLASE_PIE,
  CLASE_ROTULO,
  FilaDeAjustesEsqueleto,
  GrupoDeAjustes,
  GruposDeAjustes,
} from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { Skeleton } from "@/components/ui/skeleton";

import { DESCRIPCION_DE_DONDE_ENTRENAR } from "./textos";

/**
 * Silueta de `/donde-entrenar` (23-dic-2026), con la MISMA forma que la
 * página: la cabecera de verdad (el título y su línea no dependen de los
 * datos), el hueco del segmentado (46: las opciones de 40 y el carril) y el
 * primer grupo, que en las dos pestañas es un rótulo, una tarjeta y un pie.
 * Qué pestaña toca lo decide el servidor (la sesión de hoy o `?en=`), así que
 * el rótulo y el pie van en hueso. Al llegar la página nada cambia de sitio.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes volver titulo="Dónde entrenar" descripcion={DESCRIPCION_DE_DONDE_ENTRENAR} />
          <GruposDeAjustes>
            <Skeleton className="mt-2 h-[46px] w-full rounded-[var(--radio-segmentado)]" />
            <div aria-hidden>
              <div className={CLASE_ROTULO}>
                <div className="flex h-[18px] items-center">
                  <Skeleton className="h-[11px] w-32" />
                </div>
              </div>
              <GrupoDeAjustes id="donde-entrenar-cargando" className="pt-0!">
                <FilaDeAjustesEsqueleto conCuadrado={false} ancho="34%" />
              </GrupoDeAjustes>
              <div className={CLASE_PIE}>
                <div className="flex h-[18px] items-center">
                  <Skeleton className="h-[11px] w-4/5" />
                </div>
              </div>
            </div>
            <span className="sr-only" role="status">
              Cargando Dónde entrenar…
            </span>
          </GruposDeAjustes>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
