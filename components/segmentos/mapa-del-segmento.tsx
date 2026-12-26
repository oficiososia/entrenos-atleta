"use client";

import { useMemo } from "react";

import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa, type PuntoDelMapa } from "@/lib/mapa/geometria";
import type { DeporteDeSegmento } from "@/lib/segmentos/segmento";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";

import estilos from "@/components/rutas/mapa-de-rutas.module.css";

/**
 * EL MAPA DE UN SEGMENTO (su ficha, `/rutas/segmentos/[id]`): su línea en el
 * color del deporte, el punto claro donde empieza y el oscuro donde acaba,
 * sobre el mapa de la app (`MapaBase`, con su botón «3D»). Su caja es la del
 * mapa de una ruta (`components/rutas/mapa-de-rutas.module.css`): lisa, con el
 * radio de tarjeta (base de iPhone de Ajustes, 23-dic-2026).
 *
 * Va dentro de una página que se desplaza: el dedo mueve la página; el mapa,
 * dos dedos.
 */
/** El aire del encuadre: más arriba, para que el principio del segmento no quede debajo del chip «3D». */
const MARGEN_DEL_MAPA = { top: 64, right: 36, bottom: 36, left: 36 };

const COLOR_DEL_DEPORTE: Record<DeporteDeSegmento, string> = { bici: "var(--discipline-ciclismo)", carrera: "var(--discipline-carrera)" };

export function MapaDelSegmento({ puntos, deporte, nombre }: { puntos: readonly PuntoDelMapa[]; deporte: DeporteDeSegmento; nombre: string }) {
  const encuadre = useMemo(() => cajaDe(puntos), [puntos]);
  const capas = useMemo<CapaDelMapa[]>(() => {
    if (puntos.length < 2) return [];
    const color = COLOR_DEL_DEPORTE[deporte];
    return [
      { tipo: "linea", id: "segmento", datos: lineaDelMapa(puntos), color, ancho: 4, funda: "var(--color-surface)" },
      { tipo: "puntos", id: "fin", datos: coleccionDelMapa([puntoDelMapa(puntos[puntos.length - 1])]), color: "var(--color-fg)", borde: "var(--color-surface)", radio: 5 },
      { tipo: "puntos", id: "inicio", datos: coleccionDelMapa([puntoDelMapa(puntos[0])]), color: "var(--color-surface)", borde: color, radio: 6 },
    ];
  }, [puntos, deporte]);

  if (!encuadre || capas.length === 0) return null;
  return (
    <div className={estilos.lienzoDeRuta}>
      <MapaBase encuadre={encuadre} capas={capas} margen={MARGEN_DEL_MAPA} con3d etiqueta={`Mapa de ${nombre}`} className={estilos.mapa} controles={Boton3d} />
    </div>
  );
}
