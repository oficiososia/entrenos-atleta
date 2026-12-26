import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import {
  CLASE_LISTA,
  CLASE_ROTULO,
  COMPARTIDO_DE_AJUSTES,
  FilaDeAjustesEsqueleto,
  GrupoDeAjustes,
  GruposDeAjustes,
} from "@/components/cuenta/lista-de-ajustes";
import ajustes from "@/components/cuenta/ajustes.module.css";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";

import z from "./zonas.module.css";

/**
 * Silueta de /zonas: la pantalla de verdad sin sus cifras (base de iPhone,
 * 23-dic-2026). La cabecera con su cuadrado rojo (el que viaja desde la fila
 * de Ajustes) y su título ya puestos, los dos grupos de umbrales con sus
 * filas de dos líneas (3 y 2), y «Tus zonas» con el segmentado, la barra y las
 * ocho filas. Al llegar los datos el hueso se funde con el texto y nada cambia
 * de sitio. El aviso de pulso máximo no se reserva: sale solo a veces, y la
 * pantalla lo espera (ver `page.tsx`).
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Zonas y umbrales"
            descripcion="Con ellos se calculan tus zonas y la carga de cada entreno."
            icono={<Icon name="pulso" size={34} aria-hidden />}
            color="rojo"
            compartido={COMPARTIDO_DE_AJUSTES.zonas}
          />

          <GruposDeAjustes>
            <GrupoDeAjustes
              id="umbrales-entrenador-cargando"
              titulo="Los fija tu entrenador"
              pie={<Skeleton className="inline-block h-[11px] w-72 max-w-full align-middle" />}
            >
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="22%" conDetalle />
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="44%" conDetalle />
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="20%" conDetalle />
            </GrupoDeAjustes>
            <GrupoDeAjustes id="umbrales-pulso-cargando" titulo="Tu pulso">
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="36%" conDetalle />
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="38%" conDetalle />
            </GrupoDeAjustes>

            <section className={ajustes.grupo} aria-hidden>
              <h2 className={CLASE_ROTULO}>Tus zonas</h2>
              <Skeleton className="mb-[14px] h-[34px] w-full rounded-[9px] lg:hidden" />
              <Skeleton className="mb-3 h-[10px] w-full rounded-[3px]" />
              <div className={CLASE_LISTA}>
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className={z.zona}>
                    <Skeleton className="h-6 w-[34px] rounded-[6px]" />
                    <Skeleton className="h-[13px] w-3/5" />
                    <Skeleton className="h-[13px] w-20" />
                  </div>
                ))}
              </div>
            </section>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando tus zonas…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
