"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * EL CURSOR DE LA FICHA: un solo índice (el punto de las series bajo el dedo)
 * que comparten las gráficas y el marcador del mapa. Vive fuera de React
 * (`useSyncExternalStore`): al arrastrar solo se repintan quienes lo leen (el
 * cursor de las gráficas, su lectura y el punto del mapa), no la ficha.
 */
interface Almacen {
  /** Dónde arranca (y adónde vuelve con Escape); `null` = sin cursor. */
  inicial: number | null;
  leer: () => number | null;
  poner: (i: number | null) => void;
  suscribir: (avisar: () => void) => () => void;
}

function crearAlmacen(inicial: number | null): Almacen {
  let indice: number | null = inicial;
  const oyentes = new Set<() => void>();
  return {
    inicial,
    leer: () => indice,
    poner: (i) => {
      if (i === indice) return;
      indice = i;
      for (const o of oyentes) o();
    },
    suscribir: (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
  };
}

const Contexto = createContext<Almacen | null>(null);

/**
 * `inicial`: el punto en el que arranca el cursor. Va también en el HTML del
 * servidor, así que la lectura y el punto ya están puestos antes de hidratar.
 */
export function CursorDeLaFicha({ inicial = null, children }: { inicial?: number | null; children: ReactNode }) {
  const [almacen] = useState(() => crearAlmacen(inicial));
  return <Contexto.Provider value={almacen}>{children}</Contexto.Provider>;
}

const SIN_ALMACEN: Almacen = { inicial: null, leer: () => null, poner: () => {}, suscribir: () => () => {} };

/** El índice bajo el cursor (`null` = no hay cursor). */
export function useIndiceDelCursor(): number | null {
  const a = useContext(Contexto) ?? SIN_ALMACEN;
  return useSyncExternalStore(a.suscribir, a.leer, () => a.inicial);
}

/** El punto de partida del cursor: a él vuelve con Escape. */
export function useInicioDelCursor(): number | null {
  return (useContext(Contexto) ?? SIN_ALMACEN).inicial;
}

/** Para mover el cursor sin leerlo (no repinta a quien lo llama). */
export function usePonerCursor(): (i: number | null) => void {
  return (useContext(Contexto) ?? SIN_ALMACEN).poner;
}
