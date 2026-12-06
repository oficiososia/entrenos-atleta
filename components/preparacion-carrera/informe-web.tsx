import type { ReactNode } from "react";

import { cssDeLasCapas, type ResumenesDeLasCapas } from "@/lib/preparacion-carrera/capas-del-informe";
import type { DatosClaveDelInforme } from "@/lib/preparacion-carrera/datos-clave-del-informe";
import { estiloDelPapel } from "@/lib/preparacion-carrera/estilo-del-papel";

import { CapasDelInforme } from "./capas-del-informe";
import c from "./capas-del-informe.module.css";
import { IndiceDelInforme, ResumenALaVista } from "./indice-del-informe";
import { InfoDelPapel } from "./info-del-papel";
// El CSS del pintor único (espejo idéntico de entrenos-online): todo dentro de `@scope (.informe)`
// y lo estrecho con `@container informe`, así que no toca nada de la app fuera del informe.
import "./informe-carrera.css";
import { MapasVivosEnElPapel } from "./mapas-vivos-en-el-papel";
import s from "./informe-web.module.css";

/**
 * LA VISTA WEB DEL INFORME (Nexo: `/informe-carrera/<id>` y el enlace personal
 * ya listo, `/preparar/mis-datos/<ficha>`). Envuelve el informe — el pintor
 * único, `InformeCarrera` (`informe-carrera.tsx`, espejo idéntico del PDF del
 * entrenador, con su CSS `informe-carrera.css`) — con lo que solo tiene sentido
 * en pantalla:
 *   · en el móvil, `encima` (la tira del enlace, «¿Vienen a animarte?») sobre
 *     el informe; el informe se recoloca solo (sus container queries miden su
 *     columna, no la ventana);
 *   · desde 1024 px (escritorio y el iPad en las dos posturas), una columna
 *     fija a la izquierda con el índice de las secciones (leído del informe
 *     pintado) y, debajo, la tarjeta de los datos clave (`datosClaveDelInforme`),
 *     que no sale mientras la portada o las cifras grandes del resumen están a
 *     la vista (`ResumenALaVista`: dicen lo mismo);
 *   · `indice` (`IndiceDelPlan`, el enlace personal): el índice visual, sobre el informe;
 *   · con `capas` (decisión del dueño, 3-dic): arriba lo del día D y lo demás plegado
 *     en una línea con su resumen; las cifras y la gráfica del ritmo se dibujan una vez
 *     al verlas (`CapasDelInforme`). El guion de arriba marca el marco ANTES de pintar
 *     (`data-capas`, y `data-capas-mov` si se puede mover) y la hoja de `cssDeLasCapas`
 *     pliega desde el primer momento: sin saltos. Sin JavaScript, nada se pliega.
 *   · los mapas vivos en su sitio del informe (`MapasVivosEnElPapel`) y, en el móvil, la
 *     información extra detrás de una «i» (`InfoDelPapel`).
 * UNA portada: la del pintor (`hoja-portada`), la misma del PDF.
 *
 * AL IMPRIMIR («Guardar en PDF»): nada de esto (la columna, la tira, el índice, las filas de las
 * capas y los mapas vivos se esconden) y el informe sale como el PDF del entrenador: el CSS del
 * documento (`estiloDelPapel`, espejo: `@page` A4 con el descargo corto y «n / N», la portada a
 * sangre) va aquí DENTRO de `@media print`, para que en pantalla no toque la app.
 */
const GUION_DE_LAS_CAPAS = `(function(){var m=document.currentScript&&document.currentScript.parentElement;if(!m)return;m.setAttribute("data-capas","");try{m.setAttribute("data-capas-t",String(Math.round(performance.now())));if("IntersectionObserver"in window&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)m.setAttribute("data-capas-mov","espera")}catch(e){}})()`;

export function InformeWeb({
  datos,
  nombre,
  encima,
  capas,
  indice,
  mapasVivos,
  children,
}: {
  datos: DatosClaveDelInforme | null;
  /** El nombre de la carrera: va en el pie de cada página al imprimir (`estiloDelPapel`). */
  nombre: string;
  encima?: ReactNode;
  capas?: ResumenesDeLasCapas;
  /** El índice visual (`IndiceDelPlan`), sobre el informe. */
  indice?: ReactNode;
  /** Los mapas interactivos (`MapaVivoDelRecorrido`), uno por mapa del informe y en su orden: en pantalla, en su sitio. */
  mapasVivos?: readonly ReactNode[];
  children: ReactNode;
}) {
  const papel = "papel-del-informe";
  const columna = "columna-del-informe";
  return (
    <div className={capas ? `${s.marco} ${c.capas}` : s.marco} data-capas-web={capas ? "" : undefined} suppressHydrationWarning>
      {capas ? (
        <>
          <script dangerouslySetInnerHTML={{ __html: GUION_DE_LAS_CAPAS }} />
          <style dangerouslySetInnerHTML={{ __html: cssDeLasCapas(`.${c.capas}[data-capas]`) }} />
        </>
      ) : null}
      {/* El nombre de la carrera va en una cadena CSS: sin «<», no puede cerrar el `<style>`. */}
      <style dangerouslySetInnerHTML={{ __html: `@media print{${estiloDelPapel(nombre).replace(/</g, "\\3c ")}}` }} />
      <a href={`#${papel}`} className={s.saltar}>
        Ir al informe
      </a>
      {/* Al cargar, la portada está a la vista: sin JS se queda así. */}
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
      <div className={s.principal}>
        {indice}
        <div id={papel} className={s.papel} tabIndex={-1}>
          {children}
        </div>
      </div>
      <InfoDelPapel papel={papel} />
      {mapasVivos && mapasVivos.length > 0 ? <MapasVivosEnElPapel papel={papel} mapas={mapasVivos} /> : null}
      {capas ? <CapasDelInforme papel={papel} resumenes={capas} /> : null}
    </div>
  );
}
