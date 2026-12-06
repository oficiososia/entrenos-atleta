import type { EntradaDelIndice } from "@/lib/preparacion-carrera/indice-del-plan";

import s from "./indice-del-plan.module.css";

/**
 * EL ÍNDICE VISUAL DEL PLAN, bajo la portada de la vista web (encargo del dueño, 4-dic; va en el hueco
 * `indice` del pintor, `InformeCarrera`, justo detrás de su portada): qué trae
 * el plan, de un vistazo, y un toque lleva a cada parte. Cada entrada, con el número de su sección
 * (el mismo que su título en pantalla) y su cifra (`indiceDelPlan`, `lib/preparacion-carrera/
 * indice-del-plan.ts`). En el móvil, tarjetas compactas en dos columnas que caben en una pantalla.
 * Un toque en una sección plegada la abre (`CapasDelInforme` escucha los enlaces `#sec-…`).
 * Solo pantalla: al imprimir no sale.
 */
export function IndiceDelPlan({ entradas }: { entradas: readonly EntradaDelIndice[] }) {
  if (entradas.length === 0) return null;
  return (
    <nav className={s.indice} aria-labelledby="indice-del-plan">
      <h2 id="indice-del-plan" className={s.titulo}>
        En tu plan
      </h2>
      <ol className={s.lista}>
        {entradas.map((e) => (
          <li key={e.clave}>
            <a href={`#sec-${e.clave}`} className={s.entrada}>
              <span className={s.numero} aria-hidden="true">
                {String(e.n).padStart(2, "0")}
              </span>
              <span className={s.nombre}>{e.titulo}</span>
              {e.dato ? <span className={s.dato}>{e.dato}</span> : null}
              {e.detalle ? <span className={e.dato ? s.detalle : s.detalleSolo}>{e.detalle}</span> : null}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
