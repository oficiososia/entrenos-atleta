import { CuerpoDeFicha, HuecoDeFicha, LienzoDeFicha } from "@/components/detalle/piezas";
import { Compartido, nombreCompartido } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";

import s from "./ficha.module.css";

/**
 * EL ESQUELETO DE LA FICHA: las mismas cajas que la ficha, en el mismo sitio
 * y con el mismo alto: la barra de 44, el cuadro del icono de 56, el título,
 * la fecha, la tarjeta de cifras, el mapa de 200 y las primeras secciones. Al
 * llegar los datos solo se funde. Los altos salen de `components/detalle`
 * (`.nav`, `.cabecera`, `.titular`, `.linea`, `.cifras`) y de esta ficha.
 *
 * El titular lleva el MISMO nombre compartido que la tarjeta de la lista y
 * que el titular de la ficha (`actividad-<id>`): la tarjeta tocada viaja a su
 * sitio aunque los datos tarden.
 *
 * `cifras`: 6 (dos filas, la ficha con todo) o 3 (la sesión que no se hizo).
 */
export function EsqueletoDeLaFicha({ id, cifras = 6 }: { id?: string; cifras?: 3 | 6 }) {
  const titular = (
    <div className={s.esqTitular}>
      <HuecoDeFicha className={s.esqIcono} />
      <span className={s.esqTitulo}>
        <HuecoDeFicha style={{ width: "62%", height: "78%" }} />
      </span>
    </div>
  );
  return (
    <LienzoDeFicha className={s.ficha}>
      <div role="status" aria-busy="true" data-esqueleto-de-ficha>
        <span className="sr-only">Cargando la actividad…</span>
        <div className={s.esqNav}>
          <HuecoDeFicha style={{ width: 104, height: 20 }} />
        </div>
        <div className={s.esqCabecera}>
          {id ? <Compartido nombre={nombreCompartido.actividad(id)}>{titular}</Compartido> : titular}
          <div className={s.esqLinea}>
            <HuecoDeFicha style={{ width: 208, height: 16 }} />
          </div>
        </div>
        <CuerpoDeFicha>
          <HuecoDeFicha className={cn(s.huesoDeTarjeta, s.esqCifras)} style={{ height: cifras === 6 ? "var(--alto-seis)" : "var(--alto-tres)" }} />
          <HuecoDeFicha className={cn(s.huesoDeTarjeta, s.esqMapa)} />
          <div className={s.esqSeccion}>
            <HuecoDeFicha style={{ width: 150, height: 22 }} />
          </div>
          <HuecoDeFicha className={s.huesoDeTarjeta} style={{ height: 180 }} />
          <div className={s.esqSeccion}>
            <HuecoDeFicha style={{ width: 110, height: 22 }} />
          </div>
          <HuecoDeFicha className={s.huesoDeTarjeta} style={{ height: 330 }} />
        </CuerpoDeFicha>
      </div>
    </LienzoDeFicha>
  );
}
