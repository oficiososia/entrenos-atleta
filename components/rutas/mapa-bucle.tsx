"use client";

import { useMemo } from "react";

import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa, type PuntoDelMapa } from "@/lib/mapa/geometria";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";

/**
 * Dibuja un bucle generado, un puerto o un tramo de «Dónde entrenar» sobre el
 * mapa de la app (`MapaBase`): recibe las coordenadas ya decodificadas,
 * `[lat, lon]`.
 *
 * Una ruta sin mapa no sirve de nada: el atleta no puede seguir una lista de
 * kilómetros.
 *
 * Varias fichas a la vez no son varios mapas a la vez: `MapaBase` solo crea el
 * suyo cuando la ficha se acerca a la pantalla y lo suelta al alejarse. Y va
 * dentro de una lista que se desplaza: el dedo y la rueda mueven la lista; el
 * mapa se mueve con dos dedos y se acerca con Ctrl + rueda (lo dice él).
 * Reencuadra solo cuando la ficha cambia de ancho (la rejilla pasa de 2 a 3
 * columnas, se gira el iPad).
 */

/**
 * El ALTO del mapa, en un solo sitio.
 *
 * Se exporta porque los esqueletos de carga de «Dónde entrenar» lo necesitan y
 * antes se lo inventaban (reservaban 260-280px para un mapa de 220: un salto
 * de maqueta al terminar de cargar). El esqueleto no copia la cifra: importa
 * esta constante.
 *
 * POR QUÉ ES UNA PROPORCIÓN de 640 para arriba: el mapa encuadra contra la
 * dimensión LIMITANTE de la caja. Con 220px clavados de alto y un contenedor
 * que se ensancha manda siempre la altura: el bucle se queda pequeño en el
 * centro y los lados se llenan de mapa vacío. Con la proporción, la caja crece
 * con la columna y el bucle sigue ocupándola entera. Los 16/10 son la
 * proporción que la ficha YA tiene en el móvil (358 ÷ 220 = 1,627): de 640
 * para arriba no cambia de forma, solo de tamaño.
 */
export const ALTO_MAPA = "h-[220px] sm:h-auto sm:aspect-[16/10]";

export function MapaBucle({
  coords,
  cima,
  className,
}: {
  coords: Array<[number, number]>;
  /** La cima de un puerto, [lat, lon]: un segundo punto, sin relleno, para que no se confunda con la salida. */
  cima?: [number, number];
  className?: string;
}) {
  const encuadre = useMemo(() => cajaDe(coords), [coords]);
  const [cimaLat, cimaLon] = cima ?? [null, null];
  const capas = useMemo<CapaDelMapa[]>(() => {
    if (coords.length < 2) return [];
    const capas: CapaDelMapa[] = [
      { tipo: "linea", id: "bucle", datos: lineaDelMapa(coords), color: "var(--color-brand)", ancho: 4, opacidad: 0.9, funda: "var(--color-surface)" },
    ];
    if (cimaLat != null && cimaLon != null) {
      const punto: PuntoDelMapa = [cimaLat, cimaLon];
      capas.push({ tipo: "puntos", id: "cima", datos: coleccionDelMapa([puntoDelMapa(punto)]), color: "var(--color-surface)", borde: "var(--color-fg)", radio: 5 });
    }
    // Un solo punto: en un bucle la salida y la meta son el mismo sitio.
    capas.push({ tipo: "puntos", id: "salida", datos: coleccionDelMapa([puntoDelMapa(coords[0])]), color: "var(--color-success)", borde: "var(--color-fg)", radio: 6 });
    return capas;
  }, [coords, cimaLat, cimaLon]);

  if (!encuadre || capas.length === 0) return null;
  return (
    <MapaBase
      encuadre={encuadre}
      capas={capas}
      margen={16}
      etiqueta="Mapa de la ruta"
      className={`${ALTO_MAPA} relative isolate w-full overflow-hidden rounded-[var(--radio-tarjeta)] bg-[color:var(--color-surface-2)] ${className ?? ""}`}
    />
  );
}
