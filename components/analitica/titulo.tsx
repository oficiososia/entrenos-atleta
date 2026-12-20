import type { ReactNode } from "react";

import s from "@/components/analitica/analitica.module.css";

/**
 * La cabecera de Analítica, «Tu progreso». Lo pintan la página y su
 * `loading.tsx`, para que la carga y la pantalla tengan el MISMO arriba y
 * nada salte al resolverse.
 *
 * ESTILO iPHONE (20-dic-2026, canvas «Analítica · 1440»): es la cabecera de
 * marca (`.cabecera-marca`, el degradado con solo texto blanco) y lleva
 * dentro las cifras de la carga de hoy (`children`: `CifrasDeCarga`, que la
 * página pasa en su Suspense; la carga, sin ellas).
 */
export function TituloDeAnalitica({ children }: { children?: ReactNode }) {
  return (
    <header className={`cabecera-marca ${s.cabecera}`}>
      <div>
        <h1 className={s.titulo}>Tu progreso</h1>
        <p className={s.lema}>Tu carga, tus totales y tu tiempo en zonas</p>
      </div>
      {children}
    </header>
  );
}
