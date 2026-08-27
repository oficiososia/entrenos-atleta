"use client";

import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";

/**
 * Reajusta el mapa cuando su CAJA cambia de tamaño.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ HACE FALTA, Y POR QUÉ NO BASTA CON LO QUE LEAFLET TRAE
 * ─────────────────────────────────────────────────────────────────────────
 * Leaflet calcula el tamaño del mapa UNA vez, al crearlo, y a partir de ahí
 * sirve teselas para esa medida. Trae un `trackResize` que escucha el
 * `resize` de la VENTANA, y por eso el caso más obvio —arrastrar el borde del
 * navegador— parece funcionar. Pero eso deja fuera dos cosas que en escritorio
 * pasan a todas horas:
 *
 *  · La caja puede cambiar sin que cambie la ventana. Estas fichas viven
 *    dentro de un `<Deck>`, cuya rejilla se autorregula: pasar de dos columnas
 *    a tres cambia el ancho de cada mapa ~110px sin que la ventana se mueva un
 *    píxel. Lo mismo si aparece o desaparece la barra de scroll.
 *  · Aunque Leaflet reajuste el tamaño, NO vuelve a encuadrar. `invalidateSize`
 *    conserva el centro y el zoom, así que un bucle que cabía justo en 358px
 *    de ancho se queda cortado por los lados al estrecharse, o diminuto en
 *    medio de un mar de teselas vacías al ensancharse. El encuadre hay que
 *    rehacerlo a mano con `fitBounds`.
 *
 * Un `ResizeObserver` sobre el contenedor cubre los dos casos con la misma
 * llamada, y además dispara UNA vez nada más observar: eso vale de `whenReady`
 * gratis, porque corrige el encuadre inicial en el caso —real con
 * `next/dynamic`— de que el mapa se cree antes de que su caja tenga su medida
 * definitiva.
 *
 * Es un componente sin pintura: vive dentro de `<MapContainer>` solo para
 * poder pedir la instancia del mapa con `useMap()`. Y vive en SU PROPIO
 * fichero porque `react-leaflet` importa `leaflet`, que lee
 * `document.documentElement` al cargarse: importarlo desde `mapa-bucle.tsx`
 * —que es cliente pero también se prerenderiza en el servidor— reventaría el
 * render de servidor. Por eso allí se carga con `dynamic(..., { ssr: false })`.
 */
export function AjusteDeTamano({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();

  /**
   * Las coordenadas van por referencia y no por dependencia del efecto de
   * abajo. La ficha de tramo construye su array en el propio render
   * (`tramo.coords.map(...)`), así que es uno nuevo cada vez: ponerlo en las
   * dependencias reengancharía el observador y volvería a encuadrar el mapa en
   * cada render del padre —por ejemplo al cambiar el modo oscuro—, deshaciendo
   * cualquier desplazamiento que el atleta hubiera hecho con el dedo. Lo único
   * que hace falta es que el reencuadre use SIEMPRE las últimas coordenadas.
   *
   * La escritura va dentro de un efecto sin dependencias, no en el cuerpo del
   * render: escribir un ref mientras se renderiza rompe los renders
   * concurrentes (React puede descartar un render a medias y el ref se quedaría
   * con el valor del intento fallido), y `react-hooks/refs` lo marca.
   */
  const limites = useRef(bounds);
  useEffect(() => {
    limites.current = bounds;
  });

  useEffect(() => {
    const contenedor = map.getContainer();
    let pendiente = 0;

    const observador = new ResizeObserver(() => {
      // Agrupar en un frame: al arrastrar el borde de la ventana el observador
      // dispara decenas de veces por segundo, y `fitBounds` recalcula el zoom y
      // pide teselas nuevas en cada llamada.
      cancelAnimationFrame(pendiente);
      pendiente = requestAnimationFrame(() => {
        /**
         * EL GUARDA DE LAS CERO DIMENSIONES NO ES PARANOIA: SIN ÉL LA PANTALLA
         * SE CAE ENTERA. Está medido en esta app, en
         * `components/strava/activity-map.tsx`, y se copia de allí tal cual para
         * que haya UN solo patrón y no dos.
         *
         * Un contenedor puede estar montado y medir 0×0 —dentro de una pestaña
         * cerrada, de un acordeón plegado, de un `display: none`, o
         * sencillamente antes de que la maqueta se asiente—, y el
         * `ResizeObserver` dispara igual: lo hace siempre en su primer reparto.
         * Con la caja a cero, `invalidateSize()` llama por dentro a
         * `getCenter()`, que desproyecta el centro de una caja vacía y devuelve
         * `LatLng(NaN, NaN)`; Leaflet lanza «Invalid LatLng object», la capa de
         * la ruta se queda a medio quitar y el error termina en `_removePath`
         * con el árbol de React ya roto. En la ruta de la actividad eso se
         * traducía en la pantalla de «Algo ha fallado» a 390 y a 639px —y NO a
         * partir de 1024, donde el mapa siempre se ve: verificar solo en
         * escritorio no lo habría cazado nunca.
         *
         * `fitBounds` sobre una caja de cero es igual de malo: `getBoundsZoom`
         * divide por un tamaño nulo. Por eso el guarda va delante de las dos.
         *
         * No hace falta reintentar: cuando la caja recupere tamaño, el propio
         * observador volverá a disparar y entonces sí se remide y se reencuadra.
         *
         * (Nota honesta de la verificación: en ESTA pantalla no se ha logrado
         * reproducir la caída quitando el guarda —el `display:none` sobre la
         * ficha entera no llegó a hacer estallar a Leaflet aquí—. El guarda se
         * queda igual: cuesta dos líneas, la caja a cero sí se da, y el patrón
         * tiene que ser uno solo en toda la app.)
         */
        const caja = map.getContainer();
        if (caja.clientWidth === 0 || caja.clientHeight === 0) return;

        map.invalidateSize({ animate: false });
        map.fitBounds(limites.current, { padding: [16, 16], animate: false });
      });
    });

    observador.observe(contenedor);
    return () => {
      cancelAnimationFrame(pendiente);
      observador.disconnect();
    };
  }, [map]);

  return null;
}
