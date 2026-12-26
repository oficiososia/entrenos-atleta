import { CLASE_ROTULO, FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import estilosDelMapa from "@/components/rutas/mapa-de-rutas.module.css";
import r from "@/components/rutas/rutas-ajustes.module.css";
import { Skeleton } from "@/components/ui/skeleton";

import z from "./segmentos-ajustes.module.css";

/**
 * LAS SILUETAS DE LAS PANTALLAS DE UN SEGMENTO mientras llegan los datos: la
 * MISMA forma que lo que llega (los grupos y las filas del kit de Ajustes, en
 * hueso), como las de «Mis rutas» (`components/rutas/esqueletos.tsx`). Las
 * pintan el `loading.tsx` de cada ruta y el `<Suspense>` de su página, así que
 * entre el esqueleto de navegación y el de datos no cambia nada de sitio.
 *
 * Los rótulos, que no dependen de los datos, van de verdad.
 */

function Cargando({ children }: { children: string }) {
  return (
    <span className="sr-only" role="status">
      {children}
    </span>
  );
}

/** Un rótulo de verdad con una caja en hueso debajo (un perfil, una tabla). */
function SeccionEnHueso({ id, titulo, alto }: { id: string; titulo: string; alto: string }) {
  return (
    <section className={r.seccion} aria-labelledby={id}>
      <h2 id={id} className={CLASE_ROTULO}>
        {titulo}
      </h2>
      <Skeleton className={`${z.hueco} ${alto} w-full`} />
    </section>
  );
}

/** `/rutas/segmentos/nuevo` sin elegir: la lista de salidas con recorrido. */
export function ElegirSalidaEsqueleto() {
  return (
    <GruposDeAjustes>
      <GrupoDeAjustes id="segmento-salidas-cargando" titulo="Tus salidas con recorrido">
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="52%" conDetalle />
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="40%" conDetalle />
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="46%" conDetalle />
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="36%" conDetalle />
      </GrupoDeAjustes>
      <Cargando>Cargando tus salidas…</Cargando>
    </GruposDeAjustes>
  );
}

/**
 * `/rutas/segmentos/nuevo` con una salida o una ruta: el mapa, el perfil, los
 * extremos y el nombre. `deRuta`: una ruta lleva además la fila «La ruta entera».
 */
export function CrearSegmentoEsqueleto({ deRuta = false }: { deRuta?: boolean }) {
  return (
    <div className={z.crear}>
      <div className={r.seccion} data-sin-rotulo="" data-ancha="">
        <Skeleton className={z.lienzoCrear} />
      </div>
      <GruposDeAjustes>
        <SeccionEnHueso id="crear-segmento-perfil-cargando" titulo="Perfil" alto="h-[184px]" />
        <GrupoDeAjustes id="crear-segmento-extremos-cargando" titulo="Principio y final" pie="Cada toque mueve 10 m. Si mantienes, 100 m.">
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="22%" />
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="14%" />
          {deRuta && <FilaDeAjustesEsqueleto conCuadrado={false} ancho="38%" conValor={false} />}
        </GrupoDeAjustes>
        <GrupoDeAjustes id="crear-segmento-guardar-cargando" titulo="Tu segmento">
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="60%" conValor={false} />
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="26%" conValor={false} />
        </GrupoDeAjustes>
        <div className={pf.acciones}>
          <Skeleton className="h-12 w-full rounded-[var(--radio-boton)]" />
          <p className={pf.estado} />
        </div>
        <Cargando>Cargando el recorrido…</Cargando>
      </GruposDeAjustes>
    </div>
  );
}

/** `/rutas/segmentos/[id]`: el mapa, sus dos acciones, el perfil, el mejor y el último y la tabla. */
export function SegmentoEsqueleto() {
  return (
    <>
      <div className={r.seccion} data-sin-rotulo="" data-ancha="">
        <Skeleton className={estilosDelMapa.lienzoDeRuta} />
      </div>
      <GruposDeAjustes>
        <GrupoDeAjustes id="segmento-acciones-cargando">
          <FilaDeAjustesEsqueleto ancho="50%" conValor={false} />
          <FilaDeAjustesEsqueleto ancho="48%" conValor={false} />
        </GrupoDeAjustes>
        <SeccionEnHueso id="segmento-perfil-cargando" titulo="Perfil" alto="h-[154px]" />
        <GrupoDeAjustes id="segmento-cifras-cargando" titulo="Mejor y último">
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="20%" conDetalle />
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="22%" conDetalle />
        </GrupoDeAjustes>
        <SeccionEnHueso id="segmento-tiempos-cargando" titulo="Tiempos" alto="h-[220px]" />
        <Cargando>Cargando el segmento…</Cargando>
      </GruposDeAjustes>
    </>
  );
}

/** `/rutas/segmentos/[id]/comparar`: los dos pasos, sus tiempos y la tabla tramo a tramo. */
export function CompararPasosEsqueleto() {
  return (
    <GruposDeAjustes>
      <GrupoDeAjustes id="comparar-pasos-elegir-cargando" titulo="Pasos que se comparan">
        <div className="flex min-h-[52px] items-center gap-3 px-4" aria-hidden>
          <Skeleton className="size-[29px] flex-none rounded-[7px]" />
          <Skeleton className="h-9 flex-1 rounded-[var(--radio-control)]" />
        </div>
        <div className="flex min-h-[52px] items-center gap-3 px-4" aria-hidden>
          <Skeleton className="size-[29px] flex-none rounded-[7px]" />
          <Skeleton className="h-9 flex-1 rounded-[var(--radio-control)]" />
        </div>
      </GrupoDeAjustes>
      <GrupoDeAjustes id="comparar-pasos-tiempos-cargando" titulo="Tiempos">
        <FilaDeAjustesEsqueleto ancho="12%" />
        <FilaDeAjustesEsqueleto ancho="12%" />
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="34%" />
      </GrupoDeAjustes>
      <SeccionEnHueso id="comparar-pasos-tramos-cargando" titulo="Tramo a tramo" alto="h-[264px]" />
      <Cargando>Cargando la comparación…</Cargando>
    </GruposDeAjustes>
  );
}
