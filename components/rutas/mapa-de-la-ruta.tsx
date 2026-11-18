"use client";

import { useMemo } from "react";

import type { SalidaPorLaRuta } from "@/lib/meteo/salida-en-ruta";
import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa, type PuntoDelMapa } from "@/lib/mapa/geometria";
import type { PuntoDeRuta } from "@/lib/rutas/gpx";
import type { DeporteDeRuta } from "@/lib/rutas/paso-por-la-ruta";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa } from "@/components/mapa/mapa-base";

import styles from "./mapa-de-rutas.module.css";

/**
 * EL MAPA DE UNA RUTA GUARDADA (`/rutas/[id]`, entre la cabecera y los
 * controles): la ruta EN EL SENTIDO elegido —el punto claro es la salida— y,
 * en mitad de cada tramo de la tabla, una flecha con el viento que hará
 * cuando pases por ahí: apunta hacia donde va el aire y lleva el color de la
 * tabla (de cara, a favor; el resto, apagado). Todo llega hecho de
 * `analizarSalida`; cambia solo al cambiar la hora, el sentido o la velocidad.
 *
 * Va dentro de una página que se desplaza: el dedo mueve la página; el mapa,
 * dos dedos. «3D» enciende el relieve.
 */

const COLOR_DEL_DEPORTE: Record<DeporteDeRuta, string> = { bici: "var(--discipline-ciclismo)", carrera: "var(--discipline-carrera)" };

/** Los tonos de las flechas: los de la columna «Viento» de la tabla. */
const TONOS = { "de-cara": "var(--color-danger-text)", "a-favor": "var(--color-success-text)", resto: "var(--color-fg-muted)" };

export function MapaDeLaRuta({
  puntos,
  deporte,
  salida,
}: {
  /** La ruta, ya en el sentido en que se va a hacer. */
  puntos: readonly PuntoDeRuta[];
  deporte: DeporteDeRuta;
  /** El análisis de la salida; `null` sin él (el mapa sale sin flechas). */
  salida: SalidaPorLaRuta | null;
}) {
  const linea = useMemo<PuntoDelMapa[]>(() => puntos.map((p) => [p.lat, p.lon]), [puntos]);
  const encuadre = useMemo(() => cajaDe(linea), [linea]);
  const flechas = useMemo(() => {
    if (!salida) return null;
    const puntas = salida.paso.tramos.flatMap((t, i) => {
      const viento = salida.filas[i]?.viento;
      if (!viento || viento.flechaRelativa == null || t.rumbo == null) return [];
      const tono = viento.tipo === "de-cara" || viento.tipo === "a-favor" ? viento.tipo : "resto";
      // Hacia dónde va el aire, en el mapa: tu rumbo más lo que el viento se aparta de él.
      return [puntoDelMapa([t.medio.lat, t.medio.lon], { rumbo: (t.rumbo + viento.flechaRelativa) % 360, tono })];
    });
    return puntas.length > 0 ? coleccionDelMapa(puntas) : null;
  }, [salida]);

  const capas = useMemo<CapaDelMapa[]>(() => {
    if (linea.length < 2) return [];
    const color = COLOR_DEL_DEPORTE[deporte];
    const capas: CapaDelMapa[] = [
      { tipo: "linea", id: "ruta", datos: lineaDelMapa(linea), color, ancho: 4, funda: "var(--color-surface)" },
      { tipo: "puntos", id: "llegada", datos: coleccionDelMapa([puntoDelMapa(linea[linea.length - 1])]), color: "var(--color-fg)", borde: "var(--color-surface)", radio: 5 },
      { tipo: "puntos", id: "salida", datos: coleccionDelMapa([puntoDelMapa(linea[0])]), color: "var(--color-surface)", borde: color, radio: 6 },
    ];
    if (flechas) capas.push({ tipo: "flechas", id: "viento", datos: flechas, tonos: TONOS });
    return capas;
  }, [linea, deporte, flechas]);

  if (!encuadre || capas.length === 0) return null;
  return (
    <div className={styles.lienzoDeRuta}>
      <MapaBase
        encuadre={encuadre}
        capas={capas}
        margen={32}
        con3d
        etiqueta="Mapa de la ruta, con el viento en cada tramo"
        className={styles.mapa}
        controles={Boton3d}
      />
    </div>
  );
}
