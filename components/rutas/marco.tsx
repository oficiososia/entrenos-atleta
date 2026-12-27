import type { ReactNode } from "react";

import s from "@/components/cuenta/ajustes.module.css";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { TituloDeAjustesEnEspera } from "@/components/cuenta/titulo-en-espera";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { Skeleton } from "@/components/ui/skeleton";

import { SeccionesDeMisRutas, type SeccionDeMisRutas } from "./secciones-de-mis-rutas";

/**
 * EL MARCO DE LAS PANTALLAS DE «MIS RUTAS», con la base de iPhone de Ajustes
 * (23-dic-2026): `Pantalla > Cielo > Page` y la cabecera de las subpantallas
 * de Ajustes (`components/cuenta/cabecera-de-ajustes.tsx`). UNO para la página
 * y para su `loading.tsx`: la cabecera no depende de los datos, así que al
 * llegar la pantalla no cambia de sitio.
 *
 *  · `MarcoDeMisRutas`: las tres pestañas (`/rutas`, `/rutas/mapa`,
 *    `/rutas/segmentos`), con «‹ Ajustes», «Mis rutas» y el selector de
 *    secciones debajo. La misma línea en las tres: el selector no se mueve al
 *    cambiar de una a otra.
 *  · `MarcoDeRuta`: las de segundo nivel (nueva, trazar, comparar, una ruta),
 *    con «‹ Mis rutas» y su título.
 */
export function MarcoDeMisRutas({
  seccion,
  dia,
  children,
}: {
  seccion: SeccionDeMisRutas;
  /** El día con el que se llegó a «Rutas» desde «Hoy» (se conserva en el selector). */
  dia?: string | null;
  children: ReactNode;
}) {
  return (
    <LienzoDeRutas>
      <CabeceraDeAjustes
        volver
        titulo="Mis rutas"
        descripcion="Tus rutas guardadas, el mapa de tus salidas y tus segmentos."
        extra={<SeccionesDeMisRutas actual={seccion} dia={dia} />}
      />
      {children}
    </LienzoDeRutas>
  );
}

/** «‹ Mis rutas»: la vuelta de las pantallas de segundo nivel. */
export const VUELTA_A_MIS_RUTAS = <VolverAAjustes href="/rutas">Mis rutas</VolverAAjustes>;

/** El lienzo común (`Pantalla > Cielo > Page`), para la página que pone su cabecera dentro de su `<Suspense>`. */
export function LienzoDeRutas({ children }: { children: ReactNode }) {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>{children}</Page>
      </Cielo>
    </Pantalla>
  );
}

/**
 * La cabecera de una pantalla de segundo nivel: «‹ Mis rutas» y su título.
 * Sin título (aún no se sabe el nombre de la ruta), su hueco en hueso.
 */
export function CabeceraDeRuta({
  titulo,
  descripcion,
  extra,
  viaja,
}: {
  titulo: string | null;
  descripcion?: ReactNode;
  extra?: ReactNode;
  /** El nombre compartido con su fila de la lista (`nombreCompartido.ruta`). */
  viaja?: string;
}) {
  if (titulo === null) return <CabeceraDeRutaEsqueleto />;
  return <CabeceraDeAjustes vuelta={VUELTA_A_MIS_RUTAS} titulo={titulo} descripcion={descripcion} extra={extra} viaja={viaja} />;
}

export function MarcoDeRuta({
  titulo,
  descripcion,
  extra,
  children,
}: {
  /** Sin título (aún no se sabe el nombre de la ruta): su hueco, en hueso. */
  titulo: string | null;
  descripcion?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <LienzoDeRutas>
      <CabeceraDeRuta titulo={titulo} descripcion={descripcion} extra={extra} />
      {children}
    </LienzoDeRutas>
  );
}

/**
 * La cabecera de una ruta mientras no se sabe su nombre: la MISMA caja que
 * `<CabeceraDeAjustes>` (la barra con su vuelta, el título de 41 de alto y la
 * línea de 20), con el nombre y las medidas en hueso.
 */
function CabeceraDeRutaEsqueleto() {
  return (
    <>
      <div className={s.barra}>
        <div className={s.barraIzq}>{VUELTA_A_MIS_RUTAS}</div>
        <span />
        <div className={s.barraDer} />
      </div>
      <div className={s.cabecera} aria-hidden>
        <TituloDeAjustesEnEspera de="ruta" />
        <div className={`${s.descripcion} flex h-5 items-center`}>
          <Skeleton className="h-[11px] w-44" />
        </div>
      </div>
    </>
  );
}
