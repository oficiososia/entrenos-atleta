import type { ReactNode } from "react";

import { cssDeLasCapas, type ResumenesDeLasCapas } from "@/lib/preparacion-carrera/capas-del-informe";
import type { DatosClaveDelInforme } from "@/lib/preparacion-carrera/datos-clave-del-informe";

import { CapasDelInforme } from "./capas-del-informe";
import c from "./capas-del-informe.module.css";
import { IndiceDelInforme, ResumenALaVista } from "./indice-del-informe";
import { InfoDelPapel } from "./info-del-papel";
import { MapasVivosEnElPapel } from "./mapas-vivos-en-el-papel";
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
 *   · con `capas` (decisión del dueño, 3-dic): arriba lo del día D y lo demás plegado
 *     en una línea con su resumen; las cifras, «Tu día D» y la gráfica del ritmo se
 *     dibujan una vez al verlas (`CapasDelInforme`). El guion de arriba marca el marco
 *     ANTES de pintar (`data-capas`, y `data-capas-mov` si se puede mover) y la hoja de
 *     `cssDeLasCapas` pliega desde el primer momento: sin saltos. Sin JavaScript, nada
 *     se pliega ni se esconde.
 *   · (4-dic, «tiene que ser mucho más atractivo, como el PDF») con `portada` (`PortadaDelPlan`) e
 *     `indice` (`IndiceDelPlan`): arriba la portada con la foto del sitio y la cifra protagonista,
 *     debajo `encima` (una tira) y el índice visual; el papel después, sin su cabecera en pantalla
 *     (la portada la sustituye; al imprimir sale la de siempre). Las secciones, con el lenguaje de la
 *     guía (`informe-impreso.module.css`, «el lenguaje de la guía en pantalla»).
 *   · en el móvil, lo que es información extra del papel (fuentes, el pie y la leyenda de la
 *     gráfica) va detrás de una «i» (`InfoDelPapel`, con `InfoExtra`).
 * Al imprimir no sale nada de esto: el papel imprime igual que antes.
 */
const GUION_DE_LAS_CAPAS = `(function(){var m=document.currentScript&&document.currentScript.parentElement;if(!m)return;m.setAttribute("data-capas","");try{m.setAttribute("data-capas-t",String(Math.round(performance.now())));if("IntersectionObserver"in window&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)m.setAttribute("data-capas-mov","espera")}catch(e){}})()`;

export function InformeWeb({
  datos,
  encima,
  capas,
  portada,
  indice,
  mapasVivos,
  children,
}: {
  datos: DatosClaveDelInforme | null;
  encima?: ReactNode;
  capas?: ResumenesDeLasCapas;
  /** La portada de la web (`PortadaDelPlan`): sustituye en pantalla a la cabecera del papel. */
  portada?: ReactNode;
  /** El índice visual (`IndiceDelPlan`), bajo la portada. */
  indice?: ReactNode;
  /** Los mapas interactivos (`MapaVivoDelRecorrido`), uno por mapa del papel y en su orden: en pantalla, en su sitio. */
  mapasVivos?: readonly ReactNode[];
  children: ReactNode;
}) {
  const papel = "papel-del-informe";
  const columna = "columna-del-informe";
  return (
    <div className={capas ? `${s.marco} ${c.capas}` : s.marco} data-capas-web={capas ? "" : undefined} data-con-portada={portada ? "" : undefined} suppressHydrationWarning>
      {capas ? (
        <>
          <script dangerouslySetInnerHTML={{ __html: GUION_DE_LAS_CAPAS }} />
          <style dangerouslySetInnerHTML={{ __html: cssDeLasCapas(`.${c.capas}[data-capas]`) }} />
        </>
      ) : null}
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
        {portada ? null : encima ? <div className={s.encima}>{encima}</div> : null}
        <ResumenALaVista papel={papel} columna={columna} />
      </aside>
      <div className={s.principal}>
        {portada}
        {portada && encima ? <div className={s.tira}>{encima}</div> : null}
        {indice}
        <div id={papel} className={s.papel} tabIndex={-1}>
          {children}
        </div>
      </div>
      <TablasApiladas papel={papel} />
      <InfoDelPapel papel={papel} />
      {mapasVivos && mapasVivos.length > 0 ? <MapasVivosEnElPapel papel={papel} mapas={mapasVivos} /> : null}
      {capas ? <CapasDelInforme papel={papel} resumenes={capas} /> : null}
    </div>
  );
}
