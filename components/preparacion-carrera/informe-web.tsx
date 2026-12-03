import type { ReactNode } from "react";

import type { DatosClaveDelInforme } from "@/lib/preparacion-carrera/datos-clave-del-informe";

import { IndiceDelInforme, ResumenALaVista } from "./indice-del-informe";
import s from "./informe-web.module.css";
import { TablasApiladas } from "./tablas-apiladas";

/**
 * LA VISTA WEB DEL INFORME (Nexo: `/informe-carrera/<id>` y el enlace personal
 * ya listo, `/preparar/mis-datos/<ficha>`). Envuelve el papel
 * (`InformeImpreso`, que no cambia: es espejo del entrenador) con lo que solo
 * tiene sentido en pantalla:
 *   · en el móvil, `encima` (la tira «¿Vienen a animarte?», el «Listo») sobre
 *     el papel, como siempre;
 *   · desde 1024 px (escritorio y el iPad en las dos posturas), una columna
 *     fija a la izquierda con los datos clave (salida y oleada, tiempo final,
 *     ritmo: `datosClaveDelInforme`), `encima` y el índice de las secciones; el
 *     papel, a la derecha, más ancho, con los mapas y el perfil del recorrido a
 *     todo el ancho. Arriba, el índice; debajo, la tarjeta de los datos clave, que
 *     no sale mientras la cabecera y las cifras grandes del resumen están a la vista
 *     (`ResumenALaVista`; dicen lo mismo): al bajar, aparece, sin mover el índice
 *     (rediseño 2-dic: nada dicho dos veces en la misma pantalla).
 *   · en el móvil, las tablas con texto largo del papel se leen apiladas, una
 *     fila por bloque (`TablasApiladas`, 3-dic).
 * Al imprimir no sale nada de esto: el papel imprime igual que antes.
 */
export function InformeWeb({ datos, encima, children }: { datos: DatosClaveDelInforme | null; encima?: ReactNode; children: ReactNode }) {
  const papel = "papel-del-informe";
  const columna = "columna-del-informe";
  return (
    <div className={s.marco}>
      <a href={`#${papel}`} className={s.saltar}>
        Ir al informe
      </a>
      {/* Al cargar, el resumen está a la vista (arriba del papel): sin JS se queda así y las cifras se leen en él. */}
      <aside id={columna} className={s.columna} aria-label="Tu carrera" data-resumen-a-la-vista="">
        {/* El índice, arriba y quieto: la tarjeta de los datos va debajo y aparece al bajar, sin mover el índice. */}
        <IndiceDelInforme papel={papel} />
        {datos && datos.datos.length > 0 ? (
          <section className={s.clave} aria-labelledby="datos-clave-titulo">
            <p id="datos-clave-titulo" className={s.claveCarrera}>
              {datos.carrera}
            </p>
            {datos.linea ? <p className={s.claveLinea}>{datos.linea}</p> : null}
            <dl className={s.claveDatos}>
              {datos.datos.map((d) => (
                <div key={d.k} className={s.claveDato}>
                  <dt>{d.k}</dt>
                  <dd>
                    {d.v}
                    {d.detalle ? <span>{d.detalle}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
        {encima ? <div className={s.encima}>{encima}</div> : null}
        <ResumenALaVista papel={papel} columna={columna} />
      </aside>
      <div id={papel} className={s.papel} tabIndex={-1}>
        {children}
      </div>
      <TablasApiladas papel={papel} />
    </div>
  );
}
