import { CLASE_ROTULO, FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Skeleton } from "@/components/ui/skeleton";

import estilosDelMapa from "./mapa-de-rutas.module.css";
import r from "./rutas-ajustes.module.css";
import estilosDeTrazar from "./trazar-recorrido.module.css";

/**
 * LAS SILUETAS DE «MIS RUTAS» mientras llegan los datos: la MISMA forma que lo
 * que llega (los grupos y las filas del kit de Ajustes, en hueso). Las pintan
 * los `loading.tsx` de cada ruta y el `<Suspense>` de su página, así que entre
 * el esqueleto de navegación y el de datos no cambia nada de sitio.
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

/** `/rutas`: las dos acciones y la lista de rutas guardadas. */
export function ListaDeRutasEsqueleto() {
  return (
    <GruposDeAjustes>
      <GrupoDeAjustes id="rutas-acciones-cargando">
        <FilaDeAjustesEsqueleto ancho="44%" conValor={false} />
      </GrupoDeAjustes>
      <GrupoDeAjustes id="rutas-guardadas-cargando" titulo="Guardadas">
        <FilaDeAjustesEsqueleto ancho="52%" conValor={false} conDetalle />
        <FilaDeAjustesEsqueleto ancho="38%" conValor={false} conDetalle />
        <FilaDeAjustesEsqueleto ancho="46%" conValor={false} conDetalle />
      </GrupoDeAjustes>
      <Cargando>Cargando tus rutas…</Cargando>
    </GruposDeAjustes>
  );
}

/** `/rutas/segmentos`: «Crear» y la lista de segmentos (sin cuadrado; el mejor tiempo a la derecha). */
export function ListaDeSegmentosEsqueleto() {
  return (
    <GruposDeAjustes>
      <GrupoDeAjustes id="segmentos-acciones-cargando">
        <FilaDeAjustesEsqueleto ancho="40%" conValor={false} />
      </GrupoDeAjustes>
      <GrupoDeAjustes id="segmentos-guardados-cargando" titulo="Tus segmentos">
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="50%" conDetalle />
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="36%" conDetalle />
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="44%" conDetalle />
      </GrupoDeAjustes>
      <Cargando>Cargando tus segmentos…</Cargando>
    </GruposDeAjustes>
  );
}

/** Un mapa que llena la pantalla (`/rutas/mapa`, `/rutas/trazar`): su caja, vacía. */
export function MapaGrandeEsqueleto({ etiqueta }: { etiqueta: string }) {
  return (
    <div className={r.seccion} data-sin-rotulo="" data-ancha="">
      <Skeleton className={estilosDelMapa.esqueleto} />
      <Cargando>{etiqueta}</Cargando>
    </div>
  );
}

/** El rótulo «Deporte» y su selector, en hueso (36 de alto, como el de verdad). */
function DeporteEsqueleto({ id }: { id: string }) {
  return (
    <section className={r.seccion} aria-labelledby={id}>
      <h2 id={id} className={CLASE_ROTULO}>
        Deporte
      </h2>
      <Skeleton className="h-9 w-full rounded-[var(--radio-control)]" />
    </section>
  );
}

/** `/rutas/nueva`: el deporte y el grupo del fichero (o de los pueblos). */
export function NuevaRutaEsqueleto() {
  return (
    <GruposDeAjustes>
      <DeporteEsqueleto id="nueva-ruta-deporte-cargando" />
      <GrupoDeAjustes id="nueva-ruta-cargando" titulo="Fichero">
        <FilaDeAjustesEsqueleto ancho="40%" />
      </GrupoDeAjustes>
      <Cargando>Cargando…</Cargando>
    </GruposDeAjustes>
  );
}

/** `/rutas/trazar`: el deporte y la caja del mapa. */
export function TrazarEsqueleto() {
  return (
    <>
      <DeporteEsqueleto id="trazar-deporte-cargando" />
      <div className={r.seccion} data-sin-rotulo="" data-ancha="">
        <Skeleton className={`${estilosDelMapa.lienzoGrande} ${estilosDeTrazar.lienzo}`} />
      </div>
      <Cargando>Cargando el mapa…</Cargando>
    </>
  );
}

/** El rótulo «Día» y sus chips, en hueso (40 de alto, como los de verdad). */
function DiasEsqueleto({ id }: { id: string }) {
  return (
    <section className={r.seccion} aria-labelledby={id}>
      <h2 id={id} className={CLASE_ROTULO}>
        Día
      </h2>
      <div className="flex gap-1.5 overflow-hidden py-0.5" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-[60px] flex-none rounded-[var(--radio-chip)]" />
        ))}
      </div>
    </section>
  );
}

/** `/rutas/comparar`: los días, la salida y la tabla. */
export function CompararRutasEsqueleto() {
  return (
    <GruposDeAjustes>
      <DiasEsqueleto id="comparar-dia-cargando" />
      <GrupoDeAjustes id="comparar-salida-cargando">
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="30%" />
      </GrupoDeAjustes>
      <div className={r.seccion} data-sin-rotulo="">
        <Skeleton className="h-56 w-full rounded-[var(--radio-tarjeta)]" />
      </div>
      <Cargando>Cargando la comparativa…</Cargando>
    </GruposDeAjustes>
  );
}

/** `/rutas/[id]`: el mapa, las acciones, los días y los controles de la salida. */
export function RutaEsqueleto() {
  return (
    <>
      <div className={r.seccion} data-sin-rotulo="" data-ancha="">
        <Skeleton className={estilosDelMapa.lienzoDeRuta} />
      </div>
      <GruposDeAjustes>
        <GrupoDeAjustes id="ruta-acciones-cargando">
          <FilaDeAjustesEsqueleto ancho="48%" conValor={false} />
          <FilaDeAjustesEsqueleto ancho="40%" conValor={false} />
          <FilaDeAjustesEsqueleto ancho="42%" conValor={false} />
        </GrupoDeAjustes>
        <DiasEsqueleto id="ruta-dia-cargando" />
        <GrupoDeAjustes id="ruta-salida-cargando" titulo="Tu salida">
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="24%" />
          <FilaDeAjustesEsqueleto conCuadrado={false} ancho="52%" />
        </GrupoDeAjustes>
      </GruposDeAjustes>
      <Cargando>Cargando la ruta…</Cargando>
    </>
  );
}
