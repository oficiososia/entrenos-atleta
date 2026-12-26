"use client";

import { MapaDelRecorrido } from "@/components/actividades/mapa-del-recorrido";

import { useIndiceDelCursor } from "./cursor";

/**
 * El mapa de la ficha: la traza de siempre con el punto que sigue al cursor
 * de las gráficas. `lat`/`lng` son las posiciones de las series ya reducidas
 * (mismo índice que las gráficas); sin ellas el mapa no lleva marcador.
 */
export function MapaConCursor({
  traza,
  disciplina,
  lat,
  lng,
  etiquetas,
}: {
  traza: string;
  disciplina: string | null;
  lat: (number | null)[] | null;
  lng: (number | null)[] | null;
  etiquetas: readonly string[];
}) {
  const i = useIndiceDelCursor();
  const conPosicion = !!lat && !!lng;
  const la = conPosicion && i != null ? lat[i] : null;
  const lo = conPosicion && i != null ? lng[i] : null;
  const marcador = conPosicion ? (la != null && lo != null ? ([la, lo] as const) : null) : undefined;
  return <MapaDelRecorrido traza={traza} disciplina={disciplina} marcador={marcador} etiquetas={etiquetas} alto="ficha" />;
}
