import type { ReactNode } from "react";

import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";

import s from "./ajustes.module.css";

/**
 * La cabecera de Ajustes y de las pantallas que cuelgan de él (Disponibilidad,
 * Tus sitios para el tiempo, Borrar mi cuenta, Zonas, Integraciones), con
 * Amanecer (2-nov-2026): el título grande sobre el cielo corto, con la tinta
 * del cielo, y una línea debajo si la pantalla la necesita. UNA para todas.
 *
 * Desde el barrido de estilo (21-dic-2026) es la cabecera de marca
 * (`.cabecera-marca`): degradado de la marca y texto blanco, como Analítica.
 *
 * El cielo NO lo pinta ella: lo pone la página con `<Cielo alto="corto">`
 * (`components/layout/cielo.tsx`) alrededor de su `<Page>`.
 *
 * `volver`: el «‹ Ajustes» del móvil (`VolverAAjustes`), en las subpantallas.
 * `extra`: lo que va bajo la descripción (el «Descargar mis datos antes» de
 * Borrar mi cuenta).
 */
export function CabeceraDeAjustes({
  titulo,
  descripcion,
  volver = false,
  vuelta,
  extra,
}: {
  titulo: string;
  descripcion?: ReactNode;
  volver?: boolean;
  /** Otra vuelta en lugar de «‹ Ajustes» (la ayuda del reloj vuelve a su sesión). */
  vuelta?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <header className={`cabecera-marca ${s.cabecera}`}>
      {vuelta ?? (volver ? <VolverAAjustes /> : null)}
      <h1 className={s.titulo}>{titulo}</h1>
      {descripcion ? <p className={s.descripcion}>{descripcion}</p> : null}
      {extra}
    </header>
  );
}
