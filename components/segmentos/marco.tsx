import type { ReactNode } from "react";

import s from "@/components/cuenta/ajustes.module.css";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { TituloDeAjustesEnEspera } from "@/components/cuenta/titulo-en-espera";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * LA CABECERA DE LAS PANTALLAS DE UN SEGMENTO («Crear segmento», la ficha y
 * «Comparar pasos»), con la base de iPhone de Ajustes (23-dic-2026): la de las
 * subpantallas (`components/cuenta/cabecera-de-ajustes.tsx`) con SU vuelta
 * («‹ Segmentos», «‹ El segmento», «‹ Ruta»…), como `CabeceraDeRuta` de
 * `components/rutas/marco.tsx` lleva «‹ Mis rutas». El lienzo es el mismo
 * (`LienzoDeRutas`).
 *
 * Sin hooks: vale en la página (servidor), en su `loading.tsx` y dentro de
 * `cabecera-del-segmento.tsx` (cliente).
 */

/** Adónde vuelve una pantalla de un segmento y cómo se llama ese sitio. */
export interface VueltaDeSegmentos {
  href: string;
  texto: string;
}

/** «‹ Segmentos»: la lista (`/rutas/segmentos`). */
export const A_SEGMENTOS: VueltaDeSegmentos = { href: "/rutas/segmentos", texto: "Segmentos" };

/** El hueco de la línea de debajo del título (20 de alto), en hueso. */
const LINEA_EN_HUESO = (
  <span className="flex h-5 items-center" aria-hidden>
    <Skeleton className="h-[11px] w-44" />
  </span>
);

/**
 * `titulo: null`: aún no se sabe (el nombre del segmento llega con los datos);
 * su hueco, en hueso. `descripcion: null`: lo mismo con la línea de debajo
 * (sin ella, `undefined`).
 */
export function CabeceraDeSegmentos({
  vuelta = A_SEGMENTOS,
  titulo,
  descripcion,
  extra,
  viaja,
}: {
  vuelta?: VueltaDeSegmentos;
  titulo: string | null;
  descripcion?: ReactNode | null;
  extra?: ReactNode;
  /** El nombre compartido con su fila de la lista (`nombreCompartido.segmento`). */
  viaja?: string;
}) {
  const volver = <VolverAAjustes href={vuelta.href}>{vuelta.texto}</VolverAAjustes>;
  if (titulo === null) {
    // La MISMA caja que `<CabeceraDeAjustes>`: la barra con su vuelta, el
    // título de 41 de alto y la línea de 20.
    return (
      <>
        <div className={s.barra}>
          <div className={s.barraIzq}>{volver}</div>
          <span />
          <div className={s.barraDer} />
        </div>
        <div className={s.cabecera} aria-hidden>
          <TituloDeAjustesEnEspera de="segmento" />
          <div className={s.descripcion}>{LINEA_EN_HUESO}</div>
        </div>
      </>
    );
  }
  return (
    <CabeceraDeAjustes
      vuelta={volver}
      titulo={titulo}
      descripcion={descripcion === null ? LINEA_EN_HUESO : descripcion}
      extra={extra}
      viaja={viaja}
    />
  );
}
