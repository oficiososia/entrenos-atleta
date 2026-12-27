/**
 * lupa.ts — LA CUENTA DE LA LUPA: qué crece bajo el dedo, cuánto y cuándo.
 * PURO y uno para toda la app (27-dic-2026). Nació en la rejilla del mes del
 * Calendario; lo comparten las gráficas, las barras y la barra de pestañas.
 * Si el gesto es lateral, vertical o del sistema lo dice `gesto-horizontal.ts`.
 * Los eventos y el DOM están en `components/ui/usar-lupa.ts`.
 */

/** Lo que hay que mantener el dedo quieto para que salga (ms). */
export const ESPERA_DE_LA_LUPA = 170;

/** Cuánto crece algo que está a `distancia` del dedo: 1 fuera del `radio`, `1 + maximo` debajo. */
export function aumento(distancia: number, { radio, maximo }: { radio: number; maximo: number }): number {
  return 1 + maximo * Math.max(0, 1 - Math.abs(distancia) / radio);
}

/** El índice del centro que tiene el dedo más cerca (-1 sin centros). */
export function masCercano(centros: readonly number[], x: number): number {
  let mejor = -1;
  for (let i = 0; i < centros.length; i++) {
    if (mejor < 0 || Math.abs(centros[i]! - x) < Math.abs(centros[mejor]! - x)) mejor = i;
  }
  return mejor;
}

/** El área de un triángulo de altura 1 y base de -1 a 1, desde la izquierda hasta `u`. */
function areaDelTriangulo(u: number): number {
  if (u <= -1) return 0;
  if (u >= 1) return 1;
  return u < 0 ? (1 + u) ** 2 / 2 : 1 - (1 - u) ** 2 / 2;
}

/**
 * EL DOCK de una fila de barras: a dónde va a parar cada `x` (0 a `ancho`) con
 * el dedo en `foco`. Cerca del dedo el sitio se ensancha y el resto lo cede
 * encogiendo un poco, así que los extremos no se mueven, ninguna barra pisa a
 * otra y el orden se conserva. `fuerza`: cuánto más ancho es el sitio justo
 * debajo del dedo, antes de repartir.
 */
export function dock(x: number, foco: number, { ancho, radio, fuerza }: { ancho: number; radio: number; fuerza: number }): number {
  if (ancho <= 0) return x;
  const hasta = (v: number) => v + fuerza * radio * (areaDelTriangulo((v - foco) / radio) - areaDelTriangulo(-foco / radio));
  return (hasta(x) / hasta(ancho)) * ancho;
}

export interface Tramo {
  inicio: number;
  fin: number;
}

/** Cada barra con el dedo en `foco`: cuánto se aparta (px) y cuánto se ensancha. */
export function dockDeTramos(tramos: readonly Tramo[], foco: number, medidas: { ancho: number; radio: number; fuerza: number }): { x: number; z: number }[] {
  return tramos.map(({ inicio, fin }) => {
    const a = dock(inicio, foco, medidas);
    const b = dock(fin, foco, medidas);
    return { x: (a + b - inicio - fin) / 2, z: fin > inicio ? (b - a) / (fin - inicio) : 1 };
  });
}

/** A qué lado del punto va su valor: a la izquierda (la mano entra por la derecha) si cabe. */
export function ladoDelValor(x: number): "izquierda" | "derecha" {
  return x < 0.45 ? "derecha" : "izquierda";
}
